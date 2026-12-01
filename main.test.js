const assert = require('assert')
const http = require('http')
const net = require('net')
const main = require('./main')
const packageJSON = require('./package.json')
const {
  serveNcmApi,
  checkVersion,
  compareSemver,
  VERSION_CHECK_RESULT,
} = require('./server')

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      srv.close((err) => (err ? reject(err) : resolve(port)))
    })
  })
}

function httpGetStatus(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      res.resume()
      resolve(res.statusCode)
    })
    req.on('error', reject)
  })
}

describe('methods in server.js', () => {
  it('has serveNcmApi', () => {
    assert.strictEqual(typeof main.serveNcmApi, 'function')
  })

  it('has getModulesDefinitions', () => {
    assert.strictEqual(typeof main.getModulesDefinitions, 'function')
  })
})

describe('methods in module', () => {
  it('has activate_init_profile', () => {
    assert.strictEqual(typeof main.activate_init_profile, 'function')
  })
})

describe('compareSemver', () => {
  it('compares numeric segments rather than lexicographic strings', () => {
    assert.strictEqual(compareSemver('4.9.0', '4.10.0'), -1)
    assert.strictEqual(compareSemver('4.10.0', '4.9.0'), 1)
    assert.strictEqual(compareSemver('v4.41.1', '4.41.1'), 0)
    assert.strictEqual(compareSemver('4.41.1-beta.1', '4.41.1'), -1)
    assert.strictEqual(compareSemver('4.41.1', '4.41.1-beta.1'), 1)
    assert.strictEqual(compareSemver('4.41.1', 'invalid'), 0)
  })
})

describe('checkVersion', () => {
  it('queries packageJSON.name with bounded timeout and detects newer release', async () => {
    let seenUrl = ''
    let seenTimeout = 0
    const res = await checkVersion({
      registry: 'https://registry.example.test/',
      httpGet: async (url, cfg) => {
        seenUrl = url
        seenTimeout = cfg.timeout
        return { data: { version: '99.0.0' } }
      },
    })

    assert.strictEqual(
      seenUrl,
      `https://registry.example.test/${encodeURIComponent(packageJSON.name)}/latest`,
    )
    assert.strictEqual(seenTimeout, 5000)
    assert.strictEqual(res.status, VERSION_CHECK_RESULT.NOT_LATEST)
    assert.strictEqual(res.ourVersion, packageJSON.version)
    assert.strictEqual(res.npmVersion, '99.0.0')
  })

  it('treats older remote version as LATEST and respects NPM_CONFIG_REGISTRY', async () => {
    const prev = process.env.NPM_CONFIG_REGISTRY
    process.env.NPM_CONFIG_REGISTRY = 'https://mirror.example.test/'
    let seenUrl = ''
    try {
      const res = await checkVersion({
        httpGet: async (url) => {
          seenUrl = url
          return { data: { version: '1.0.0' } }
        },
      })
      assert.strictEqual(
        seenUrl,
        `https://mirror.example.test/${encodeURIComponent(packageJSON.name)}/latest`,
      )
      assert.strictEqual(res.status, VERSION_CHECK_RESULT.LATEST)
    } finally {
      if (prev === undefined) delete process.env.NPM_CONFIG_REGISTRY
      else process.env.NPM_CONFIG_REGISTRY = prev
    }
  })

  it('returns FAILED cleanly on network error or missing version field', async () => {
    const failedErr = await checkVersion({
      httpGet: async () => {
        throw new Error('ETIMEDOUT')
      },
    })
    assert.strictEqual(failedErr.status, VERSION_CHECK_RESULT.FAILED)

    const failedEmpty = await checkVersion({
      httpGet: async () => ({ data: {} }),
    })
    assert.strictEqual(failedEmpty.status, VERSION_CHECK_RESULT.FAILED)
  })
})

describe('serveNcmApi non-blocking version check', () => {
  it('binds and answers HTTP requests immediately even if checkVersion hangs', async () => {
    const port = await getFreePort()
    let called = 0
    const app = await serveNcmApi({
      port,
      host: '127.0.0.1',
      checkVersion: true,
      checkVersionFn: () => {
        called += 1
        return new Promise(() => {})
      },
      moduleDefs: [],
    })

    try {
      await new Promise((resolve, reject) => {
        if (app.server.listening) return resolve()
        app.server.once('listening', resolve)
        app.server.once('error', reject)
      })
      const status = await httpGetStatus(`http://127.0.0.1:${port}/`)
      assert.strictEqual(status, 200)
      assert.strictEqual(called, 1)
    } finally {
      await new Promise((resolve) => app.server.close(resolve))
    }
  })

  it('skips checkVersion when DISABLE_VERSION_CHECK=true', async () => {
    const prev = process.env.DISABLE_VERSION_CHECK
    process.env.DISABLE_VERSION_CHECK = 'true'
    const port = await getFreePort()
    let called = 0
    let app
    try {
      app = await serveNcmApi({
        port,
        host: '127.0.0.1',
        checkVersion: true,
        checkVersionFn: async () => {
          called += 1
          return { status: VERSION_CHECK_RESULT.LATEST }
        },
        moduleDefs: [],
      })
      await new Promise((resolve, reject) => {
        if (app.server.listening) return resolve()
        app.server.once('listening', resolve)
        app.server.once('error', reject)
      })
      assert.strictEqual(called, 0)
    } finally {
      if (app && app.server) {
        await new Promise((resolve) => app.server.close(resolve))
      }
      if (prev === undefined) delete process.env.DISABLE_VERSION_CHECK
      else process.env.DISABLE_VERSION_CHECK = prev
    }
  })
})
