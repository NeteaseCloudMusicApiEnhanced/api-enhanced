/**
 * 极简 API 客户端。
 *
 * 所有模块都注册在 app.all(...) 上，所以这里统一用 POST + JSON body，
 * 避免 GET 请求把整串 cookie 塞进 URL。cookie 放在 body 里并带
 * mergeCookie=body，服务端会把它和请求头里的 HttpOnly cookie 合并。
 */
;(function (root) {
  'use strict'

  const LTFSM = (root.LTFSM = root.LTFSM || {})
  const FAKE_ANDROID_COOKIE =
    'os=android; appver=9.1.65; osver=14; channel=xiaomi'
  let onCall = null
  let sequence = 0
  let requestSeq = 0

  function init(options) {
    onCall = (options && options.onCall) || null
  }

  function readCookie() {
    try {
      return localStorage.getItem('cookie') || ''
    } catch (error) {
      return ''
    }
  }

  /**
   * qrlogin.html 只把 cookie 写进 localStorage；SSE 无法带 body，
   * 所以这里把同一串 cookie 也写进 document.cookie。
   */
  function syncCookie(raw) {
    const text = raw == null ? readCookie() : String(raw)
    if (!text) return false
    text.split(';').forEach(function (pair) {
      const at = pair.indexOf('=')
      if (at < 1) return
      const name = pair.slice(0, at).trim()
      const value = pair.slice(at + 1).trim()
      if (!name) return
      try {
        document.cookie = name + '=' + value + '; path=/; SameSite=Lax'
      } catch (error) {
        /* 某些值可能被浏览器拒绝，忽略即可 */
      }
    })
    return true
  }

  function redact(body) {
    if (!body || typeof body !== 'object') return body
    const copy = {}
    Object.keys(body).forEach(function (key) {
      if (/cookie|token|authorization/i.test(key)) {
        copy[key] = body[key] ? '***' : ''
      } else {
        copy[key] = body[key]
      }
    })
    return copy
  }

  function pretty(value) {
    try {
      const text = JSON.stringify(value, null, 2)
      return text && text.length > 8000 ? text.slice(0, 8000) + '\n…' : text
    } catch (error) {
      return String(value)
    }
  }

  async function call(path, body, options) {
    const opts = options || {}
    const started = Date.now()
    const payload = Object.assign({}, body || {})
    // 只覆盖 Android 伪装字段；登录态（MUSIC_U / __csrf）由 mergeCookie
    // 从浏览器请求头补齐，避免把整串 cookie 复制进 body。
    // 允许单次请求覆盖 cookie：/song/url/v1 需要 os=pc 才能拿到正常码率。
    payload.cookie = payload.cookie || FAKE_ANDROID_COOKIE
    payload.mergeCookie = 'body'

    // 服务端有 2 分钟的 apicache；timestamp 加自增 nonce 确保同一毫秒内的
    // 并发请求也不会命中同一个缓存键。
    const url =
      path +
      (path.indexOf('?') >= 0 ? '&' : '?') +
      'timestamp=' +
      Date.now() +
      '&_=' +
      ++requestSeq
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null
    const timer = setTimeout(function () {
      if (controller) controller.abort()
    }, opts.timeout || 20000)

    let response = null
    let json = {}
    let error = ''
    let status = 0

    try {
      response = await fetch(url, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined,
      })
      status = response.status
      json = await response.json().catch(function () {
        return {}
      })
    } catch (err) {
      error =
        err && err.name === 'AbortError'
          ? '请求超时'
          : (err && err.message) || String(err)
    } finally {
      clearTimeout(timer)
    }

    const code =
      json && json.code !== undefined ? Number(json.code) : Number(status)
    const ok =
      !error && !!response && response.ok && (json.code === undefined || code === 200)
    const entry = {
      id: ++sequence,
      at: Date.now(),
      path: path,
      url: url,
      code: code,
      status: status,
      ok: ok,
      ms: Date.now() - started,
      error: error,
      request: redact(payload),
      pretty: pretty({
        url: url,
        request: redact(payload),
        response: json,
        error: error || undefined,
      }),
    }

    if (onCall) onCall(entry)
    return {
      ok: ok,
      status: status,
      body: json,
      ms: entry.ms,
      error: error,
    }
  }

  /**
   * 订阅服务端 mini NIM 转出来的匹配事件。
   * 必须先收到 { type: 'connected' } 再调用 /multi/match。
   */
  function openMatchEvents(handlers, sessionId) {
    const hook = handlers || {}
    if (typeof EventSource === 'undefined') {
      if (hook.onError) hook.onError(new Error('当前环境不支持 EventSource'))
      return null
    }

    // session 让服务端在每次匹配尝试时踢掉旧 mini NIM 会话，避免上一轮
    // pending 房的 ready 被重放进新匹配。timestamp 仍然单独保留。
    const query =
      'timestamp=' +
      Date.now() +
      (sessionId ? '&session=' + encodeURIComponent(sessionId) : '')

    let source
    try {
      source = new EventSource(
        '/listentogether/multi/match/events?' + query,
      )
    } catch (error) {
      if (hook.onError) hook.onError(error)
      return null
    }

    source.onopen = function () {
      if (hook.onOpen) hook.onOpen()
    }
    source.onmessage = function (event) {
      let data
      try {
        data = JSON.parse(event.data)
      } catch (error) {
        return
      }
      if (hook.onEvent) hook.onEvent(data)
    }
    source.onerror = function (event) {
      if (hook.onError) hook.onError(event)
    }
    return source
  }

  LTFSM.api = {
    init: init,
    call: call,
    openMatchEvents: openMatchEvents,
    readCookie: readCookie,
    syncCookie: syncCookie,
  }
})(window)
