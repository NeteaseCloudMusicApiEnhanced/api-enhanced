const { styleText } = require('node:util')
const MemoryCache = require('./memory-cache')

const DURATION_UNITS = {
  ms: 1,
  second: 1000,
  minute: 60000,
  hour: 3600000,
  day: 3600000 * 24,
  week: 3600000 * 24 * 7,
  month: 3600000 * 24 * 30,
}

function parseDuration(duration, defaultDuration) {
  if (typeof duration === 'number') return duration

  if (typeof duration === 'string') {
    const split = duration.match(/^([\d.,]+)\s?(\w+)$/)
    if (split && split.length === 3) {
      const len = parseFloat(split[1])
      let unit = split[2].replace(/s$/i, '').toLowerCase()
      if (unit === 'm') {
        unit = 'ms'
      }
      return (len || 1) * (DURATION_UNITS[unit] || 0)
    }
  }

  return defaultDuration
}

function accumulateContent(res, content) {
  if (!content || typeof content === 'function') return

  const prev = res._apicache.content
  if (typeof content === 'string') {
    if (Buffer.isBuffer(prev)) {
      res._apicache.content = Buffer.concat([prev, Buffer.from(content)])
    } else {
      res._apicache.content = (prev || '') + content
    }
    return
  }

  if (Buffer.isBuffer(content) || ArrayBuffer.isView(content)) {
    const chunk = Buffer.isBuffer(content)
      ? content
      : Buffer.from(content.buffer, content.byteOffset, content.byteLength)
    const oldBuf =
      typeof prev === 'string' ? Buffer.from(prev) : prev || Buffer.alloc(0)
    res._apicache.content = Buffer.concat(
      [oldBuf, chunk],
      oldBuf.length + chunk.length,
    )
    return
  }

  res._apicache.content = content
}

class ApiCache {
  constructor() {
    this.memCache = new MemoryCache()
    this.middlewareOptions = []
    this.globalOptions = {
      debug: false,
      defaultDuration: 3600000,
      enabled: true,
      appendKey: [],
      headerBlacklist: [],
      statusCodes: {
        include: [],
        exclude: [],
      },
      events: {
        expire: undefined,
      },
      headers: {},
    }

    // 保持与原模块一致的解构调用方式（如 const cache = require('./apicache').middleware）
    this.middleware = this.middleware.bind(this)
    this.clear = this.clear.bind(this)
    this.options = this.options.bind(this)
    this.getDuration = this.getDuration.bind(this)
    this.getIndex = this.getIndex.bind(this)
    this.newInstance = this.newInstance.bind(this)
    this.clone = this.clone.bind(this)
  }

  debug(...args) {
    const debugEnv =
      process.env.DEBUG && process.env.DEBUG.split(',').includes('apicache')
    if (this.globalOptions.debug || debugEnv) {
      console.log(
        styleText('cyan', '[apicache]'),
        ...args.filter((arg) => arg !== undefined),
      )
    }
  }

  syncOptions() {
    for (const item of this.middlewareOptions) {
      Object.assign(item.options, this.globalOptions, item.localOptions)
    }
  }

  filterBlacklistedHeaders(headers, blacklist) {
    const filtered = {}
    for (const [key, value] of Object.entries(headers || {})) {
      if (!blacklist.includes(key)) {
        filtered[key] = value
      }
    }
    return filtered
  }

  shouldCacheResponse(req, res, opt, toggle) {
    if (!res) return false
    if (toggle && !toggle(req, res)) return false

    const { include = [], exclude = [] } = opt.statusCodes || {}
    if (exclude.length > 0 && exclude.includes(res.statusCode)) return false
    if (include.length > 0 && !include.includes(res.statusCode)) return false

    return true
  }

  createCacheObject(status, headers, data, encoding, blacklist) {
    return {
      status,
      headers: this.filterBlacklistedHeaders(headers, blacklist),
      data,
      encoding,
      timestamp: Date.now() / 1000,
    }
  }

  makeResponseCacheable(req, res, next, key, duration, opt, toggle) {
    res._apicache = {
      write: res.write,
      writeHead: res.writeHead,
      end: res.end,
      cacheable: true,
      content: undefined,
      headers: undefined,
    }

    for (const [name, value] of Object.entries(opt.headers || {})) {
      res.setHeader(name, value)
    }

    res.writeHead = (...args) => {
      if (!opt.headers?.['cache-control']) {
        if (this.shouldCacheResponse(req, res, opt, toggle)) {
          res.setHeader(
            'cache-control',
            `max-age=${(duration / 1000).toFixed(0)}`,
          )
        } else {
          res.setHeader('cache-control', 'no-cache, no-store, must-revalidate')
        }
      }

      res._apicache.headers = { ...res.getHeaders() }
      return res._apicache.writeHead.apply(res, args)
    }

    res.write = (...args) => {
      accumulateContent(res, args[0])
      return res._apicache.write.apply(res, args)
    }

    res.end = (...args) => {
      const [content, encoding] = args
      if (this.shouldCacheResponse(req, res, opt, toggle)) {
        accumulateContent(res, content)

        if (res._apicache.cacheable && res._apicache.content !== undefined) {
          const headers = res._apicache.headers || { ...res.getHeaders() }
          const resolvedEncoding =
            typeof encoding === 'function' ? undefined : encoding
          const cacheObject = this.createCacheObject(
            res.statusCode,
            headers,
            res._apicache.content,
            resolvedEncoding,
            opt.headerBlacklist || [],
          )
          this.memCache.add(key, cacheObject, duration, opt.events?.expire)
          this.debug(`adding cache entry for "${key}"`)
        }
      }

      return res._apicache.end.apply(res, args)
    }

    next()
  }

  sendCachedResponse(req, res, cacheObject, opt, toggle, next, duration) {
    if (toggle && !toggle(req, res)) {
      return next()
    }

    const remainingSeconds = Math.max(
      0,
      Number(
        (duration / 1000 - (Date.now() / 1000 - cacheObject.timestamp)).toFixed(
          0,
        ),
      ),
    )

    const headers = {
      ...res.getHeaders(),
      ...this.filterBlacklistedHeaders(
        cacheObject.headers,
        opt.headerBlacklist || [],
      ),
      'cache-control': `max-age=${remainingSeconds}`,
    }

    const cachedEtag = cacheObject.headers?.etag
    const requestEtag = req.headers['if-none-match']
    if (requestEtag && cachedEtag === requestEtag) {
      res.writeHead(304, headers)
      return res.end()
    }

    res.writeHead(cacheObject.status || 200, headers)
    return res.end(cacheObject.data, cacheObject.encoding)
  }

  buildCacheKey(req, res, opt) {
    let key =
      req.hostname + (req.originalUrl || req.url) + JSON.stringify(req.cookies)

    if (typeof opt.appendKey === 'function') {
      key += `$$appendKey=${opt.appendKey(req, res)}`
    } else if (Array.isArray(opt.appendKey) && opt.appendKey.length > 0) {
      let appendValue = req
      for (const prop of opt.appendKey) {
        appendValue = appendValue?.[prop]
      }
      key += `$$appendKey=${appendValue}`
    }

    return key
  }

  middleware(strDuration, middlewareToggle, localOptions) {
    const duration = this.getDuration(strDuration)
    const opt = {}
    const entry = { options: opt, localOptions }
    this.middlewareOptions.push(entry)

    const options = (nextLocalOptions) => {
      if (nextLocalOptions) {
        entry.localOptions = nextLocalOptions
      }
      this.syncOptions()
      return opt
    }

    options(localOptions)

    const cache = (req, res, next) => {
      if (
        !opt.enabled ||
        req.headers['x-apicache-bypass'] ||
        req.headers['x-apicache-force-fetch']
      ) {
        this.debug('bypass detected, skipping cache.')
        return next()
      }

      const key = this.buildCacheKey(req, res, opt)
      const cached = this.memCache.getValue(key)

      if (cached) {
        this.debug('sending cached version of', key)
        return this.sendCachedResponse(
          req,
          res,
          cached,
          opt,
          middlewareToggle,
          next,
          duration,
        )
      }

      return this.makeResponseCacheable(
        req,
        res,
        next,
        key,
        duration,
        opt,
        middlewareToggle,
      )
    }

    cache.options = options
    return cache
  }

  clear(target) {
    if (target) {
      this.debug(`clearing cached entry for "${target}"`)
      this.memCache.delete(target)
    } else {
      this.debug('clearing entire cache')
      this.memCache.clear()
    }
    return this.getIndex()
  }

  getDuration(duration) {
    return parseDuration(duration, this.globalOptions.defaultDuration)
  }

  getIndex() {
    return {
      all: this.memCache.keys(),
      groups: {},
    }
  }

  options(opts) {
    if (!opts) {
      return this.globalOptions
    }

    Object.assign(this.globalOptions, opts)
    if ('defaultDuration' in opts) {
      this.globalOptions.defaultDuration = parseDuration(
        this.globalOptions.defaultDuration,
        3600000,
      )
    }
    this.syncOptions()
    return this
  }

  newInstance(config) {
    const instance = new ApiCache()
    if (config) {
      instance.options(config)
    }
    return instance
  }

  clone() {
    return this.newInstance(this.options())
  }
}

module.exports = new ApiCache()
