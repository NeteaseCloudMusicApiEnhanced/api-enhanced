const assert = require('assert')
const fs = require('fs')
const http = require('http')
const net = require('net')
const os = require('os')
const path = require('path')
const main = require('./main')
const packageJSON = require('./package.json')
const {
  serveNcmApi,
  checkVersion,
  compareSemver,
  resolveNpmRegistry,
  parseRegistryFromNpmrc,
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

  it('compares SemVer 2.0.0 prerelease identifiers numerically and by precedence rules', () => {
    assert.strictEqual(compareSemver('4.41.1-alpha.10', '4.41.1-alpha.2'), 1)
    assert.strictEqual(compareSemver('4.41.1-alpha.2', '4.41.1-alpha.10'), -1)
    assert.strictEqual(compareSemver('4.41.1-beta.11', '4.41.1-beta.2'), 1)
    assert.strictEqual(compareSemver('4.41.1-beta.2', '4.41.1-beta.11'), -1)

    // Numeric identifiers always have lower precedence than non-numeric identifiers
    assert.strictEqual(compareSemver('1.0.0-1', '1.0.0-alpha'), -1)
    assert.strictEqual(compareSemver('1.0.0-alpha', '1.0.0-1'), 1)
    assert.strictEqual(compareSemver('1.0.0-alpha.1', '1.0.0-alpha.beta'), -1)

    // Longer prerelease with matching prefix has higher precedence
    assert.strictEqual(compareSemver('1.0.0-alpha', '1.0.0-alpha.1'), -1)
    assert.strictEqual(compareSemver('1.0.0-alpha.1', '1.0.0-alpha'), 1)

    // Build metadata is ignored for precedence
    assert.strictEqual(compareSemver('4.41.1+build.1', '4.41.1+build.2'), 0)
    assert.strictEqual(
      compareSemver('4.41.1-alpha.1+001', '4.41.1-alpha.1+exp.sha'),
      0,
    )

    // Official SemVer 2.0.0 precedence chain
    const chain = [
      '1.0.0-alpha',
      '1.0.0-alpha.1',
      '1.0.0-alpha.beta',
      '1.0.0-beta',
      '1.0.0-beta.2',
      '1.0.0-beta.11',
      '1.0.0-rc.1',
      '1.0.0',
    ]
    for (let i = 0; i < chain.length - 1; i += 1) {
      assert.strictEqual(compareSemver(chain[i], chain[i + 1]), -1)
      assert.strictEqual(compareSemver(chain[i + 1], chain[i]), 1)
      assert.strictEqual(compareSemver(chain[i], chain[i]), 0)
    }
  })
})

describe('parseRegistryFromNpmrc & resolveNpmRegistry', () => {
  it('parses valid registry lines and ignores comments, scopes, and invalid URLs', () => {
    assert.strictEqual(
      parseRegistryFromNpmrc(
        [
          '\uFEFF# registry=https://comment-hash.example.test/',
          '; registry=https://comment-semi.example.test/',
          '@foo:registry=https://scoped.example.test/',
          '@neteasecloudmusicapienhanced:registry=https://scoped2.example.test/',
          'my_registry=https://other.example.test/',
          '//registry.npmjs.org/:_authToken=secret-token',
          'registry = "https://registry.npmmirror.com///" # mirror',
        ].join('\n'),
      ),
      'https://registry.npmmirror.com',
    )

    assert.strictEqual(
      parseRegistryFromNpmrc(
        [
          "registry='http://127.0.0.1:4873/' ; local",
          'registry=ftp://invalid-protocol.example.test/',
          'registry=not-a-valid-url',
          'registry=${UNEXPANDED_VAR}',
        ].join('\r\n'),
      ),
      'http://127.0.0.1:4873',
    )

    assert.strictEqual(
      parseRegistryFromNpmrc(
        [
          'registry=https://first.example.test/',
          'registry=https://second.example.test/',
        ].join('\n'),
      ),
      'https://second.example.test',
    )

    assert.strictEqual(
      parseRegistryFromNpmrc('@foo:registry=https://only-scoped.example.test/'),
      null,
    )
    assert.strictEqual(
      parseRegistryFromNpmrc('registry=javascript:alert(1)'),
      null,
    )
  })

  it('follows env > project .npmrc > user .npmrc > global npmrc > default precedence', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ncm-npmrc-test-'))
    const projectDir = path.join(tmpRoot, 'project')
    const homeDir = path.join(tmpRoot, 'home')
    const globalDir = path.join(tmpRoot, 'global')
    fs.mkdirSync(projectDir, { recursive: true })
    fs.mkdirSync(homeDir, { recursive: true })
    fs.mkdirSync(globalDir, { recursive: true })

    const projectNpmrc = path.join(projectDir, '.npmrc')
    const userNpmrc = path.join(homeDir, '.npmrc')
    const globalNpmrc = path.join(globalDir, 'npmrc')

    try {
      fs.writeFileSync(globalNpmrc, 'registry=https://global.example.test/\n')
      fs.writeFileSync(userNpmrc, 'registry=https://user.example.test/\n')
      fs.writeFileSync(projectNpmrc, 'registry=https://project.example.test/\n')

      // Env overrides all .npmrc files
      assert.strictEqual(
        resolveNpmRegistry({
          env: {
            NPM_CONFIG_REGISTRY: 'https://env-upper.example.test/',
            npm_config_registry: 'https://env-lower.example.test/',
          },
          cwd: projectDir,
          homeDir,
          globalNpmrcPaths: [globalNpmrc],
        }),
        'https://env-upper.example.test',
      )

      assert.strictEqual(
        resolveNpmRegistry({
          env: { npm_config_registry: 'https://env-lower.example.test/' },
          cwd: projectDir,
          homeDir,
          globalNpmrcPaths: [globalNpmrc],
        }),
        'https://env-lower.example.test',
      )

      // Project .npmrc overrides user and global
      assert.strictEqual(
        resolveNpmRegistry({
          env: {},
          cwd: projectDir,
          homeDir,
          globalNpmrcPaths: [globalNpmrc],
        }),
        'https://project.example.test',
      )

      // When project .npmrc only has scoped/invalid registry, fall through to user .npmrc
      fs.writeFileSync(
        projectNpmrc,
        '@foo:registry=https://scoped.example.test/\nregistry=ftp://bad.test/\n',
      )
      assert.strictEqual(
        resolveNpmRegistry({
          env: { NPM_CONFIG_REGISTRY: 'not-a-url' },
          cwd: projectDir,
          homeDir,
          globalNpmrcPaths: [globalNpmrc],
        }),
        'https://user.example.test',
      )

      // When user .npmrc is missing, fall through to global npmrc
      fs.unlinkSync(userNpmrc)
      assert.strictEqual(
        resolveNpmRegistry({
          env: {},
          cwd: projectDir,
          homeDir,
          globalNpmrcPaths: [globalNpmrc],
        }),
        'https://global.example.test',
      )

      // Missing files and directory paths do not throw and fall back to npmjs
      fs.unlinkSync(globalNpmrc)
      assert.strictEqual(
        resolveNpmRegistry({
          env: {},
          npmrcPaths: [
            path.join(tmpRoot, 'does-not-exist.npmrc'),
            projectDir, // directory path triggers EISDIR internally
          ],
        }),
        'https://registry.npmjs.org',
      )
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    }
  })

  it('uses .npmrc registry in checkVersion when env vars are not set', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ncm-checkver-'))
    const userNpmrc = path.join(tmpRoot, 'custom-user.npmrc')
    fs.writeFileSync(userNpmrc, 'registry=https://npmrc-mirror.example.test/\n')
    let seenUrl = ''
    try {
      const res = await checkVersion({
        registryOptions: {
          env: { NPM_CONFIG_USERCONFIG: userNpmrc },
          cwd: tmpRoot,
          globalNpmrcPaths: [],
        },
        httpGet: async (url) => {
          seenUrl = url
          return { data: { version: '1.0.0' } }
        },
      })
      assert.strictEqual(
        seenUrl,
        `https://npmrc-mirror.example.test/${encodeURIComponent(packageJSON.name)}/latest`,
      )
      assert.strictEqual(res.status, VERSION_CHECK_RESULT.LATEST)
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    }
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
