const fs = require('fs')
const path = require('path')
const tmpPath = require('os').tmpdir()

const anonymousTokenPath = path.resolve(tmpPath, 'anonymous_token')

let anonymous_token = ''

const loadAnonymousToken = () => {
  if (!anonymous_token && fs.existsSync(anonymousTokenPath)) {
    try {
      anonymous_token = fs.readFileSync(anonymousTokenPath, 'utf-8').trim()
    } catch (error) {
      console.log('[ERR]', error)
    }
  }
  return anonymous_token
}

const saveAnonymousToken = (token) => {
  const normalized = token ? String(token).trim() : ''
  fs.writeFileSync(anonymousTokenPath, normalized, 'utf-8')
  anonymous_token = normalized
  return anonymous_token
}

module.exports = {
  anonymousTokenPath,
  loadAnonymousToken,
  saveAnonymousToken,
}
