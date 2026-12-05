const assert = require('assert')
const net = require('net')
const main = require('./main')
const logger = require('./util/logger')
const { serveNcmApi } = require('./server')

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

describe('serveNcmApi Express 5 listen error handling', () => {
  it('invokes onListenError and logs error without startup banner on EADDRINUSE', async () => {
    const blocker = net.createServer()
    await new Promise((resolve, reject) => {
      blocker.once('error', reject)
      blocker.listen(0, '127.0.0.1', resolve)
    })
    const addr = blocker.address()
    const port = typeof addr === 'object' && addr ? addr.port : 0

    const origError = logger.error
    const origInfo = logger.info
    const errors = []
    const infos = []
    logger.error = (msg) => errors.push(String(msg))
    logger.info = (msg) => infos.push(String(msg))

    try {
      let listenErr = null
      await new Promise((resolve, reject) => {
        serveNcmApi({
          port,
          host: '127.0.0.1',
          moduleDefs: [],
          onListenError: (err) => {
            listenErr = err
            resolve()
          },
        }).catch(reject)
      })

      assert.ok(listenErr)
      assert.strictEqual(listenErr.code, 'EADDRINUSE')
      assert.ok(errors.some((m) => m.includes('EADDRINUSE')))
      assert.ok(errors.some((m) => m.includes('already in use')))
      assert.strictEqual(
        infos.some((m) => m.includes('Server started successfully')),
        false,
      )
    } finally {
      logger.error = origError
      logger.info = origInfo
      await new Promise((resolve) => blocker.close(resolve))
    }
  })

  it('exits with code 1 by default on EADDRINUSE when no onListenError handler is given', async () => {
    const blocker = net.createServer()
    await new Promise((resolve, reject) => {
      blocker.once('error', reject)
      blocker.listen(0, '127.0.0.1', resolve)
    })
    const addr = blocker.address()
    const port = typeof addr === 'object' && addr ? addr.port : 0

    const origExit = process.exit
    const origError = logger.error
    const origInfo = logger.info
    let exitCode = null
    const infos = []
    logger.error = () => {}
    logger.info = (msg) => infos.push(String(msg))

    try {
      await new Promise((resolve, reject) => {
        process.exit = (code) => {
          exitCode = code
          resolve()
        }
        serveNcmApi({
          port,
          host: '127.0.0.1',
          moduleDefs: [],
        }).catch(reject)
      })

      assert.strictEqual(exitCode, 1)
      assert.strictEqual(
        infos.some((m) => m.includes('Server started successfully')),
        false,
      )
    } finally {
      process.exit = origExit
      logger.error = origError
      logger.info = origInfo
      await new Promise((resolve) => blocker.close(resolve))
    }
  })
})
