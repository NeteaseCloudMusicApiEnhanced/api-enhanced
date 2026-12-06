require('dotenv').config()
const fs = require('fs')
const os = require('os')
const path = require('path')
const express = require('express')
const request = require('./util/request')
const axios = require('axios')
const packageJSON = require('./package.json')
const cache = require('./util/apicache').middleware
const { cookieToJson, getCookieHeader, hasCookie } = require('./util/index')
const fileUpload = require('express-fileupload')
const decode = require('safe-decode-uri-component')
const logger = require('./util/logger.js')
const { APP_CONF } = require('./util/config.json')

/**
 * The version check result.
 * @readonly
 * @enum {number}
 */
const VERSION_CHECK_RESULT = {
  FAILED: -1,
  NOT_LATEST: 0,
  LATEST: 1,
}

/**
 * @typedef {{
 *   identifier?: string,
 *   route: string,
 *   module: any
 * }} ModuleDefinition
 */

/**
 * @typedef {{
 *   port?: number,
 *   host?: string,
 *   checkVersion?: boolean,
 *   checkVersionFn?: () => Promise<VersionCheckResult>,
 *   moduleDefs?: ModuleDefinition[]
 * }} NcmApiOptions
 */

/**
 * @typedef {{
 *   status: VERSION_CHECK_RESULT,
 *   ourVersion?: string,
 *   npmVersion?: string,
 * }} VersionCheckResult
 */

/**
 * @typedef {{
 *  server?: import('http').Server,
 * }} ExpressExtension
 */

/**
 * Get the module definitions dynamically.
 *
 * @param {string} modulesPath The path to modules (JS).
 * @param {Record<string, string>} [specificRoute] The specific route of specific modules.
 * @param {boolean} [doRequire] If true, require() the module directly.
 * Otherwise, print out the module path. Default to true.
 * @returns {Promise<ModuleDefinition[]>} The module definitions.
 *
 * @example getModuleDefinitions("./module", {"album_new.js": "/album/create"})
 */
async function getModulesDefinitions(
  modulesPath,
  specificRoute,
  doRequire = true,
) {
  const files = await fs.promises.readdir(modulesPath)
  const parseRoute = (/** @type {string} */ fileName) =>
    specificRoute && fileName in specificRoute
      ? specificRoute[fileName]
      : `/${fileName.replace(/\.js$/i, '').replace(/_/g, '/')}`

  const modules = files
    .reverse()
    .filter((file) => file.endsWith('.js'))
    .map((file) => {
      const identifier = file.split('.').shift()
      const route = parseRoute(file)
      const modulePath = path.join(modulesPath, file)
      const module = doRequire ? require(modulePath) : modulePath

      return { identifier, route, module }
    })

  return modules
}

const VERSION_CHECK_TIMEOUT_MS = 5000
const DEFAULT_NPM_REGISTRY = 'https://registry.npmjs.org'

/**
 * Compare two SemVer 2.0.0 version strings (major.minor.patch[-prerelease][+build]).
 * Returns -1 if current < latest, 0 if equal or unparseable, 1 if current > latest.
 *
 * @param {string} current
 * @param {string} latest
 * @returns {number}
 */
function compareSemver(current, latest) {
  const parse = (v) => {
    const match = String(v || '')
      .trim()
      .replace(/^v/i, '')
      .match(
        /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/,
      )
    if (!match) return null
    return {
      nums: [Number(match[1]), Number(match[2]), Number(match[3])],
      prerelease: match[4] ? match[4].split('.') : [],
    }
  }
  const a = parse(current)
  const b = parse(latest)
  if (!a || !b) return 0
  for (let i = 0; i < 3; i += 1) {
    if (a.nums[i] !== b.nums[i]) {
      return a.nums[i] < b.nums[i] ? -1 : 1
    }
  }
  const aPre = a.prerelease
  const bPre = b.prerelease
  if (aPre.length > 0 && bPre.length === 0) return -1
  if (aPre.length === 0 && bPre.length > 0) return 1
  const minLen = Math.min(aPre.length, bPre.length)
  for (let i = 0; i < minLen; i += 1) {
    const idA = aPre[i]
    const idB = bPre[i]
    if (idA === idB) continue
    const isNumA = /^\d+$/.test(idA)
    const isNumB = /^\d+$/.test(idB)
    if (isNumA && isNumB) {
      const numA = Number(idA)
      const numB = Number(idB)
      if (numA !== numB) {
        return numA < numB ? -1 : 1
      }
      continue
    }
    if (isNumA !== isNumB) {
      return isNumA ? -1 : 1
    }
    return idA < idB ? -1 : 1
  }
  if (aPre.length !== bPre.length) {
    return aPre.length < bPre.length ? -1 : 1
  }
  return 0
}

/**
 * Validate and normalize an npm registry URL (http/https only, without trailing slashes).
 *
 * @param {unknown} value
 * @returns {string | null}
 */
function normalizeRegistryUrl(value) {
  if (typeof value !== 'string') return null
  let candidate = value.trim()
  if (!candidate) return null
  if (
    (candidate.startsWith('"') && candidate.endsWith('"')) ||
    (candidate.startsWith("'") && candidate.endsWith("'"))
  ) {
    candidate = candidate.slice(1, -1).trim()
  }
  if (!candidate) return null
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    if (!parsed.hostname) return null
  } catch {
    return null
  }
  return candidate.replace(/\/+$/, '')
}

/**
 * Extract the top-level `registry=` value from `.npmrc` file contents.
 * Ignores comments, scoped entries (e.g. `@scope:registry=`), and invalid URLs.
 *
 * @param {string} content
 * @returns {string | null}
 */
function parseRegistryFromNpmrc(content) {
  if (typeof content !== 'string' || !content) return null
  let resolved = null
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/)
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#') || line.startsWith(';')) {
      continue
    }
    const eqIdx = line.indexOf('=')
    if (eqIdx === -1) continue
    const key = line.slice(0, eqIdx).trim()
    if (key !== 'registry') continue
    let rawVal = line.slice(eqIdx + 1).trim()
    const quotedMatch = rawVal.match(/^(['"])(.*?)\1(?:\s*[#;].*)?$/)
    if (quotedMatch) {
      rawVal = quotedMatch[2]
    } else {
      rawVal = rawVal.replace(/\s+[#;].*$/, '').trim()
    }
    const normalized = normalizeRegistryUrl(rawVal)
    if (normalized) {
      resolved = normalized
    }
  }
  return resolved
}

/**
 * Build candidate `.npmrc` paths in npm precedence order (project -> user -> global).
 *
 * @param {{
 *   env: NodeJS.ProcessEnv,
 *   cwd?: string,
 *   homeDir?: string,
 *   globalNpmrcPaths?: string[],
 *   platform?: string,
 * }} opts
 * @returns {string[]}
 */
function getDefaultNpmrcPaths(opts) {
  const { env, platform = process.platform } = opts
  const candidates = []

  const cwd = opts.cwd !== undefined ? opts.cwd : process.cwd()
  if (cwd) {
    candidates.push(path.join(cwd, '.npmrc'))
  }
  if (opts.cwd === undefined) {
    candidates.push(path.join(__dirname, '.npmrc'))
  }

  const userConfig = (
    env.NPM_CONFIG_USERCONFIG ||
    env.npm_config_userconfig ||
    ''
  ).trim()
  if (userConfig) {
    candidates.push(userConfig)
  } else {
    let homeDir = opts.homeDir
    if (homeDir === undefined) {
      try {
        homeDir = os.homedir()
      } catch {
        homeDir = ''
      }
    }
    if (homeDir) {
      candidates.push(path.join(homeDir, '.npmrc'))
    }
  }

  if (Array.isArray(opts.globalNpmrcPaths)) {
    candidates.push(...opts.globalNpmrcPaths)
  } else {
    const globalConfig = (
      env.NPM_CONFIG_GLOBALCONFIG ||
      env.npm_config_globalconfig ||
      ''
    ).trim()
    if (globalConfig) {
      candidates.push(globalConfig)
    }
    const prefix = (env.NPM_CONFIG_PREFIX || env.npm_config_prefix || '').trim()
    if (prefix) {
      candidates.push(path.join(prefix, 'etc', 'npmrc'))
    }
    if (platform === 'win32') {
      if (env.APPDATA) {
        candidates.push(path.join(env.APPDATA, 'npm', 'etc', 'npmrc'))
      }
      candidates.push(
        path.join(
          path.dirname(process.execPath),
          'node_modules',
          'npm',
          'npmrc',
        ),
      )
    } else {
      candidates.push(
        path.join(path.dirname(path.dirname(process.execPath)), 'etc', 'npmrc'),
      )
      candidates.push('/etc/npmrc')
    }
  }

  const seen = new Set()
  const uniquePaths = []
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'string') continue
    const resolvedPath = path.resolve(candidate)
    if (!seen.has(resolvedPath)) {
      seen.add(resolvedPath)
      uniquePaths.push(resolvedPath)
    }
  }
  return uniquePaths
}

/**
 * Resolve the npm registry base URL for version checks.
 * Precedence: env (`NPM_CONFIG_REGISTRY` / `npm_config_registry`) ->
 * project `.npmrc` -> user `~/.npmrc` -> global/system `npmrc` -> default npmjs.
 *
 * @param {{
 *   env?: NodeJS.ProcessEnv,
 *   npmrcPaths?: string[],
 *   cwd?: string,
 *   homeDir?: string,
 *   globalNpmrcPaths?: string[],
 *   platform?: string,
 * }} [options]
 * @returns {string}
 */
function resolveNpmRegistry(options = {}) {
  const env = options.env || process.env
  const envCandidates = [env.NPM_CONFIG_REGISTRY, env.npm_config_registry]
  for (const raw of envCandidates) {
    const normalized = normalizeRegistryUrl(raw)
    if (normalized) return normalized
  }

  let npmrcPaths
  if (Array.isArray(options.npmrcPaths)) {
    npmrcPaths = options.npmrcPaths
  } else {
    npmrcPaths = getDefaultNpmrcPaths({
      env,
      cwd: options.cwd,
      homeDir: options.homeDir,
      globalNpmrcPaths: options.globalNpmrcPaths,
      platform: options.platform,
    })
  }

  for (const filePath of npmrcPaths) {
    if (!filePath || typeof filePath !== 'string') continue
    try {
      const content = fs.readFileSync(filePath, 'utf8')
      const registry = parseRegistryFromNpmrc(content)
      if (registry) return registry
    } catch {
      // Ignore missing, inaccessible, or non-file .npmrc candidates
    }
  }

  return DEFAULT_NPM_REGISTRY
}

/**
 * Return whether startup version checks are explicitly disabled via env.
 *
 * @returns {boolean}
 */
function isVersionCheckDisabled() {
  const raw = String(process.env.DISABLE_VERSION_CHECK || '')
    .trim()
    .toLowerCase()
  return raw === 'true' || raw === '1' || raw === 'yes'
}

/**
 * Check if the version of this API is latest.
 *
 * @param {{
 *   timeoutMs?: number,
 *   registry?: string,
 *   registryOptions?: Parameters<typeof resolveNpmRegistry>[0],
 *   httpGet?: typeof axios.get,
 * }} [checkOptions]
 * @returns {Promise<VersionCheckResult>} If true, this API is up-to-date;
 * otherwise, this API should be upgraded and you would
 * need to notify users to upgrade it manually.
 */
async function checkVersion(checkOptions = {}) {
  const timeoutMs =
    typeof checkOptions.timeoutMs === 'number' && checkOptions.timeoutMs > 0
      ? checkOptions.timeoutMs
      : VERSION_CHECK_TIMEOUT_MS
  const registry =
    normalizeRegistryUrl(checkOptions.registry) ||
    resolveNpmRegistry(checkOptions.registryOptions)
  const httpGet = checkOptions.httpGet || axios.get
  const url = `${registry}/${encodeURIComponent(packageJSON.name)}/latest`

  try {
    const res = await httpGet(url, {
      timeout: timeoutMs,
      headers: {
        Accept: 'application/vnd.npm.install-v1+json, application/json',
      },
    })
    const version =
      res && res.data && typeof res.data.version === 'string'
        ? res.data.version.trim()
        : ''
    if (!version) {
      return {
        status: VERSION_CHECK_RESULT.FAILED,
      }
    }
    return {
      status:
        compareSemver(packageJSON.version, version) < 0
          ? VERSION_CHECK_RESULT.NOT_LATEST
          : VERSION_CHECK_RESULT.LATEST,
      ourVersion: packageJSON.version,
      npmVersion: version,
    }
  } catch {
    return {
      status: VERSION_CHECK_RESULT.FAILED,
    }
  }
}

function parseCorsAllowOrigins(corsAllowOrigin) {
  if (!corsAllowOrigin) {
    return null
  }

  const origins = corsAllowOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  return origins.length > 0 ? origins : null
}

function getCorsAllowOrigin(allowOrigins, requestOrigin) {
  if (!allowOrigins) {
    return requestOrigin || '*'
  }

  if (allowOrigins.includes('*')) {
    return '*'
  }

  if (requestOrigin && allowOrigins.includes(requestOrigin)) {
    return requestOrigin
  }

  return null
}

function createConsoleSpinner(message = '启动中') {
  if (!process.stdout.isTTY) {
    return {
      stop() {},
    }
  }

  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']
  let index = 0
  process.stdout.write(`${frames[index]} ${message}...`)
  const timer = setInterval(() => {
    index = (index + 1) % frames.length
    process.stdout.write(`\r${frames[index]} ${message}...`)
  }, 80)

  return {
    stop() {
      clearInterval(timer)
      process.stdout.write(`\r✔ ${message} 完成。\n`)
    },
  }
}

/**
 * Construct the server of NCM API.
 *
 * @param {ModuleDefinition[]} [moduleDefs] Customized module definitions [advanced]
 * @returns {Promise<import("express").Express>} The server instance.
 */
async function constructServer(moduleDefs) {
  const app = express()
  const { CORS_ALLOW_ORIGIN } = process.env
  const allowOrigins = parseCorsAllowOrigins(CORS_ALLOW_ORIGIN)
  app.set('trust proxy', true)

  /**
   * Serving static files
   */
  app.use(express.static(path.join(__dirname, 'public')))
  /**
   * CORS & Preflight request
   */
  app.use((req, res, next) => {
    if (req.path !== '/' && !req.path.includes('.')) {
      const corsAllowOrigin = getCorsAllowOrigin(
        allowOrigins,
        req.headers.origin,
      )
      const shouldSetVaryHeader = corsAllowOrigin && corsAllowOrigin !== '*'
      res.set({
        'Access-Control-Allow-Credentials': true,
        ...(corsAllowOrigin
          ? { 'Access-Control-Allow-Origin': corsAllowOrigin }
          : {}),
        ...(shouldSetVaryHeader ? { Vary: 'Origin' } : {}),
        'Access-Control-Allow-Headers': 'X-Requested-With,Content-Type',
        'Access-Control-Allow-Methods': 'PUT,POST,GET,DELETE,OPTIONS',
        'Content-Type': 'application/json; charset=utf-8',
      })
    }
    req.method === 'OPTIONS' ? res.status(204).end() : next()
  })

  /**
   * Cookie Parser
   */
  app.use((req, _, next) => {
    req.cookies = {}
    getCookieHeader(req.headers)
      .split(';')
      .forEach((pair) => {
        let crack = pair.indexOf('=')
        if (crack < 1 || crack == pair.length - 1) return
        req.cookies[decode(pair.slice(0, crack)).trim()] = decode(
          pair.slice(crack + 1),
        ).trim()
      })
    next()
  })

  /**
   * Body Parser and File Upload
   */
  const MAX_UPLOAD_SIZE_MB = 500
  const MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024

  app.use(express.json({ limit: `${MAX_UPLOAD_SIZE_MB}mb` }))
  app.use(
    express.urlencoded({ extended: false, limit: `${MAX_UPLOAD_SIZE_MB}mb` }),
  )

  app.use(
    fileUpload({
      limits: {
        fileSize: MAX_UPLOAD_SIZE_BYTES,
      },
      useTempFiles: true,
      tempFileDir: require('os').tmpdir(),
      abortOnLimit: true,
      parseNested: true,
    }),
  )

  /**
   * Cache
   */
  app.use(cache('2 minutes', (_, res) => res.statusCode === 200))

  /**
   * Special Routers
   */
  const special = {
    'daily_signin.js': '/daily_signin',
    'fm_trash.js': '/fm_trash',
    'personal_fm.js': '/personal_fm',
  }

  /**
   * Load every modules in this directory
   */
  const moduleDefinitions =
    moduleDefs ||
    (await getModulesDefinitions(path.join(__dirname, 'module'), special))

  for (const moduleDef of moduleDefinitions) {
    // Register the route.
    app.all(moduleDef.route, async (req, res) => {
      ;[req.query, req.body].forEach((item) => {
        // item may be undefined (some environments / middlewares).
        // Guard access to avoid "Cannot read properties of undefined (reading 'cookie')".
        if (item && typeof item.cookie === 'string') {
          item.cookie = cookieToJson(decode(item.cookie))
        }
      })

      const queryCookie = req.query && req.query.cookie
      const bodyCookie = req.body && req.body.cookie
      const fileCookie = req.files && req.files.cookie
      const cookie = hasCookie(fileCookie)
        ? fileCookie
        : hasCookie(bodyCookie)
          ? bodyCookie
          : hasCookie(queryCookie)
            ? queryCookie
            : req.cookies
      const query = Object.assign({}, req.query, req.body, req.files, {
        cookie,
      })

      try {
        let usedCrypto = ''
        const moduleResponse = await moduleDef.module(query, (...params) => {
          const obj = [...params]
          const options = obj[2] || {}
          usedCrypto = options.crypto || ''
          let ip = ''

          if (options.randomCNIP) {
            ip = global.cnIp
          } else {
            ip = req.ip

            if (ip.substring(0, 7) == '::ffff:') {
              ip = ip.substring(7)
            }
            if (ip == '::1') {
              ip = global.cnIp
            }
          }

          obj[2] = {
            ...options,
            ip,
          }

          return request(...obj)
        })
        const displayCrypto = usedCrypto || (APP_CONF.encrypt ? 'eapi' : 'api')
        logger.info(
          `Request Success: [${displayCrypto}] ${decode(req.originalUrl)}`,
        )

        // 夹带私货部分：如果开启了通用解锁，并且是获取歌曲URL的接口，则尝试解锁（如果需要的话）ヾ(≧▽≦*)o
        if (
          req.baseUrl === '/song/url/v1' &&
          process.env.ENABLE_GENERAL_UNBLOCK === 'true'
        ) {
          const song = moduleResponse.body.data[0]
          if (
            song.freeTrialInfo !== null ||
            !song.url ||
            [1, 4].includes(song.fee)
          ) {
            const {
              matchID,
            } = require('@neteasecloudmusicapienhanced/unblockmusic-utils')
            logger.info('Starting unblock(uses general unblock):', req.query.id)
            const result = await matchID(req.query.id)
            song.url = result.data.url
            song.freeTrialInfo = null
            logger.info('Unblock success! url:', song.url)
          }
          if (song.url && song.url.includes('kuwo')) {
            const proxy = process.env.PROXY_URL
            const useProxy = process.env.ENABLE_PROXY || 'false'
            if (useProxy === 'true' && proxy) {
              song.proxyUrl = proxy + song.url
            }
          }
        }

        const cookies = moduleResponse.cookie
        if (!query.noCookie) {
          if (Array.isArray(cookies) && cookies.length > 0) {
            if (req.protocol === 'https') {
              // Try to fix CORS SameSite Problem
              res.append(
                'Set-Cookie',
                cookies.map((cookie) => {
                  return cookie + '; SameSite=None; Secure'
                }),
              )
            } else {
              res.append('Set-Cookie', cookies)
            }
          }
        }
        if (moduleResponse.redirectUrl) {
          res.redirect(moduleResponse.status || 302, moduleResponse.redirectUrl)
          return
        }

        res.status(moduleResponse.status).send(moduleResponse.body)
      } catch (/** @type {*} */ moduleResponse) {
        logger.error(`${decode(req.originalUrl)}`, {
          status: moduleResponse.status,
          body: moduleResponse.body,
        })
        if (!moduleResponse.body) {
          res.status(404).send({
            code: 404,
            data: null,
            msg: 'Not Found',
          })
          return
        }
        if (moduleResponse.body.code == '301')
          moduleResponse.body.msg = '需要登录'
        if (!query.noCookie) {
          res.append('Set-Cookie', moduleResponse.cookie)
        }

        res.status(moduleResponse.status).send(moduleResponse.body)
      }
    })
  }

  return app
}

/**
 * Serve the NCM API.
 * @param {NcmApiOptions} options
 * @returns {Promise<import('express').Express & ExpressExtension>}
 */
async function serveNcmApi(options) {
  const port = Number(options.port || process.env.PORT || '3000')
  const host = options.host || process.env.HOST || ''

  const spinner = createConsoleSpinner('服务启动中')

  const app = await constructServer(options.moduleDefs)

  spinner.stop()

  /** @type {import('express').Express & ExpressExtension} */
  const appExt = app
  appExt.server = app.listen(port, host, () => {
    console.log(`
 █████╗ ██████╗ ██╗      ███████╗███╗   ██╗██╗  ██╗ █████╗ ███╗   ██╗ ██████╗███████╗██████╗ 
██╔══██╗██╔══██╗██║      ██╔════╝████╗  ██║██║  ██║██╔══██╗████╗  ██║██╔════╝██╔════╝██╔══██╗
███████║██████╔╝██║█████╗█████╗  ██╔██╗ ██║███████║███████║██╔██╗ ██║██║     █████╗  ██║  ██║
██╔══██║██╔═══╝ ██║╚════╝██╔══╝  ██║╚██╗██║██╔══██║██╔══██║██║╚██╗██║██║     ██╔══╝  ██║  ██║
██║  ██║██║     ██║      ███████╗██║ ╚████║██║  ██║██║  ██║██║ ╚████║╚██████╗███████╗██████╔╝
╚═╝  ╚═╝╚═╝     ╚═╝      ╚══════╝╚═╝  ╚═══╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝╚══════╝╚═════╝ 
    `)
    logger.info(
      `Server started successfully @ http://${host ? host : 'localhost'}:${port}`,
    )

    if (options.checkVersion && !isVersionCheckDisabled()) {
      const checkFn =
        typeof options.checkVersionFn === 'function'
          ? options.checkVersionFn
          : checkVersion
      Promise.resolve()
        .then(() => checkFn())
        .then((result) => {
          if (result && result.status === VERSION_CHECK_RESULT.NOT_LATEST) {
            logger.warn(
              `最新版本: ${result.npmVersion}, 当前版本: ${result.ourVersion}, 请及时更新`,
            )
          }
        })
        .catch(() => {})
    }
  })

  return appExt
}

module.exports = {
  serveNcmApi,
  getModulesDefinitions,
  checkVersion,
  compareSemver,
  resolveNpmRegistry,
  parseRegistryFromNpmrc,
  VERSION_CHECK_RESULT,
}
