const assert = require('node:assert/strict')
const { describe, it } = require('node:test')
const express = require('express')
const apicache = require('../util/apicache')

async function withTestServer(duration, setupRoutes) {
  const instance = apicache.newInstance()
  const app = express()
  app.use((req, _res, next) => {
    req.cookies = {}
    const cookieHeader = req.headers.cookie || ''
    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=')
      if (idx > 0) {
        req.cookies[part.slice(0, idx).trim()] = part.slice(idx + 1).trim()
      }
    }
    next()
  })
  app.use(instance.middleware(duration, (_req, res) => res.statusCode === 200))
  setupRoutes(app, instance)

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const cleanup = async () => {
    instance.clear()
    server.closeAllConnections?.()
    await new Promise((resolve) => server.close(resolve))
  }

  return { baseUrl, instance, cleanup }
}

describe('apicache middleware', () => {
  it('caches 200 responses, skips non-200 responses, and isolates by query/cookie', async () => {
    let okHits = 0
    let errHits = 0
    const { baseUrl, cleanup } = await withTestServer('2 minutes', (app) => {
      app.get('/ok', (req, res) => {
        okHits += 1
        res.status(200).json({ hits: okHits, user: req.cookies.user || '' })
      })
      app.get('/err', (_req, res) => {
        errHits += 1
        res.status(500).json({ hits: errHits })
      })
    })

    try {
      const r1 = await fetch(`${baseUrl}/ok?timestamp=1`)
      assert.strictEqual(r1.status, 200)
      assert.strictEqual(r1.headers.get('cache-control'), 'max-age=120')
      assert.deepStrictEqual(await r1.json(), { hits: 1, user: '' })

      // Same URL + same cookie hits cache
      const r2 = await fetch(`${baseUrl}/ok?timestamp=1`)
      assert.strictEqual(r2.status, 200)
      assert.match(r2.headers.get('cache-control'), /^max-age=\d+$/)
      assert.deepStrictEqual(await r2.json(), { hits: 1, user: '' })
      assert.strictEqual(okHits, 1)

      // Different timestamp query bypasses previous entry
      const r3 = await fetch(`${baseUrl}/ok?timestamp=2`)
      assert.deepStrictEqual(await r3.json(), { hits: 2, user: '' })

      // Different cookie isolates cache entry
      const r4 = await fetch(`${baseUrl}/ok?timestamp=1`, {
        headers: { Cookie: 'user=alice' },
      })
      assert.deepStrictEqual(await r4.json(), { hits: 3, user: 'alice' })

      // Non-200 responses are not cached
      const e1 = await fetch(`${baseUrl}/err`)
      assert.strictEqual(e1.status, 500)
      assert.strictEqual(
        e1.headers.get('cache-control'),
        'no-cache, no-store, must-revalidate',
      )
      assert.deepStrictEqual(await e1.json(), { hits: 1 })

      const e2 = await fetch(`${baseUrl}/err`)
      assert.deepStrictEqual(await e2.json(), { hits: 2 })
      assert.strictEqual(errHits, 2)
    } finally {
      await cleanup()
    }
  })

  it('supports bypass headers, ETag 304, Buffer chunks, TTL expiry, and clear()', async () => {
    let jsonHits = 0
    let streamHits = 0
    const { baseUrl, instance, cleanup } = await withTestServer(
      '120 ms',
      (app) => {
        app.get('/etag', (_req, res) => {
          jsonHits += 1
          res.status(200).json({ count: jsonHits })
        })
        app.get('/stream', (_req, res) => {
          streamHits += 1
          res.status(200)
          res.setHeader('Content-Type', 'application/octet-stream')
          res.write(Buffer.from('part1-'))
          res.end(Buffer.from(`part2-${streamHits}`))
        })
      },
    )

    try {
      // Prime ETag entry
      const first = await fetch(`${baseUrl}/etag`)
      const etag = first.headers.get('etag')
      assert.ok(etag)
      assert.deepStrictEqual(await first.json(), { count: 1 })

      // Conditional GET returns 304
      const notModified = await fetch(`${baseUrl}/etag`, {
        headers: { 'If-None-Match': etag },
      })
      assert.strictEqual(notModified.status, 304)
      assert.strictEqual(jsonHits, 1)

      // Bypass headers skip cache
      const bypassed = await fetch(`${baseUrl}/etag`, {
        headers: { 'x-apicache-bypass': 'true' },
      })
      assert.deepStrictEqual(await bypassed.json(), { count: 2 })

      const forced = await fetch(`${baseUrl}/etag`, {
        headers: { 'x-apicache-force-fetch': 'true' },
      })
      assert.deepStrictEqual(await forced.json(), { count: 3 })

      // Streamed Buffer chunks are accumulated and cached properly
      const s1 = await fetch(`${baseUrl}/stream`)
      assert.strictEqual(await s1.text(), 'part1-part2-1')
      const s2 = await fetch(`${baseUrl}/stream`)
      assert.strictEqual(await s2.text(), 'part1-part2-1')
      assert.strictEqual(streamHits, 1)

      // clear() invalidates cached entries immediately
      assert.ok(instance.getIndex().all.length >= 2)
      instance.clear()
      assert.strictEqual(instance.getIndex().all.length, 0)

      const afterClear = await fetch(`${baseUrl}/stream`)
      assert.strictEqual(await afterClear.text(), 'part1-part2-2')
      assert.strictEqual(streamHits, 2)

      // Wait for TTL expiry (120ms)
      await new Promise((resolve) => setTimeout(resolve, 160))
      const afterExpire = await fetch(`${baseUrl}/stream`)
      assert.strictEqual(await afterExpire.text(), 'part1-part2-3')
      assert.strictEqual(streamHits, 3)
    } finally {
      await cleanup()
    }
  })

  it('parses duration strings safely including invalid inputs', () => {
    assert.strictEqual(apicache.getDuration('2 minutes'), 120000)
    assert.strictEqual(apicache.getDuration('30 seconds'), 30000)
    assert.strictEqual(apicache.getDuration('500 ms'), 500)
    assert.strictEqual(apicache.getDuration(1500), 1500)
    assert.strictEqual(
      apicache.getDuration('invalid-duration'),
      apicache.options().defaultDuration,
    )
  })
})
