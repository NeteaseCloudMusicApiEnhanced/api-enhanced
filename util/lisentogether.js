// Shared helpers for the less-frequently-used listen-together endpoints.
const createOption = require('./option.js')

const TRANSPORT_KEYS = new Set([
  'cookie',
  'mergeCookie',
  'realIP',
  'proxy',
  'ua',
  'crypto',
  'timestamp',
])

function body(query, extra = {}) {
  const data = { ...query, ...extra }
  for (const key of TRANSPORT_KEYS) delete data[key]
  return data
}

function json(value, fallback = '[]') {
  if (typeof value === 'string') return value
  if (value === undefined || value === null) return fallback
  return JSON.stringify(value)
}

module.exports = { body, json, createOption }
