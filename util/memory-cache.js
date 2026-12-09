const MAX_TIMEOUT = 2147483647

class MemoryCache {
  constructor() {
    this.cache = new Map()
    this.size = 0
  }

  add(key, value, time, timeoutCallback) {
    // 移除旧的条目（如果存在）
    const old = this.cache.get(key)
    if (old) {
      clearTimeout(old.timeout)
    }

    const delay = Math.max(0, Math.min(Number(time) || 0, MAX_TIMEOUT))

    // 创建新的缓存条目
    const timeout = setTimeout(() => {
      this.delete(key)
      if (typeof timeoutCallback === 'function') {
        timeoutCallback(value, key)
      }
    }, delay)
    timeout.unref?.()

    const entry = {
      value,
      expire: Date.now() + delay,
      timeout,
    }

    this.cache.set(key, entry)
    this.size = this.cache.size

    return entry
  }

  delete(key) {
    const entry = this.cache.get(key)
    if (entry) {
      clearTimeout(entry.timeout)
      this.cache.delete(key)
      this.size = this.cache.size
    }
    return null
  }

  get(key) {
    const entry = this.cache.get(key)
    if (!entry) return null
    if (Date.now() > entry.expire) {
      this.delete(key)
      return null
    }
    return entry
  }

  getValue(key) {
    const entry = this.get(key)
    return entry ? entry.value : undefined
  }

  clear() {
    this.cache.forEach((entry) => clearTimeout(entry.timeout))
    this.cache.clear()
    this.size = 0
    return true
  }

  has(key) {
    return this.get(key) !== null
  }

  keys() {
    return Array.from(this.cache.keys())
  }
}

module.exports = MemoryCache
