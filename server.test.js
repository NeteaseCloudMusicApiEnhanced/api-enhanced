const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { before, after } = require('node:test')

const tmpPath = os.tmpdir()
/** @type {import("express").Express & serverMod.ExpressExtension} */
let app
if (!fs.existsSync(path.resolve(tmpPath, 'anonymous_token'))) {
  fs.writeFileSync(path.resolve(tmpPath, 'anonymous_token'), '', 'utf-8')
}
const serverMod = require('./server')
const apicache = require('./util/apicache')

before(async () => {
  const generateConfig = require('./generateConfig')
  await generateConfig()
  app = await serverMod.serveNcmApi({})

  if (app.server && app.server.address) {
    const addr = app.server.address()
    if (addr && typeof addr === 'object' && 'port' in addr) {
      global.host = `http://localhost:${addr.port}`
      return
    }
  }

  throw new Error('failed to set up host')
})

after(async () => {
  apicache.clear()
  if (app && app.server) {
    app.server.closeAllConnections?.()
    await new Promise((resolve, reject) => {
      app.server.close((err) => (err ? reject(err) : resolve()))
    })
    return
  }

  throw new Error('failed to set up server')
})

fs.readdirSync(path.join(__dirname, 'test')).forEach((file) => {
  require(path.join(__dirname, 'test', file))
})
