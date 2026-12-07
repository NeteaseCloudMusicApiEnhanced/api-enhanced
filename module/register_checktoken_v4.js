// 易盾反作弊 Token 注册端点
// GET|POST /register/checktoken/v4 → 实时生成新 checkToken
const crypto = require('crypto')
const { default: axios } = require('axios')
const logger = require('../util/logger')
const { APP_CONF } = require('../util/config.json')

const REG_URL = APP_CONF.dunDomainV4 + '/v2/m/d'
const PRODUCT_NUMBER = 'YD00000558929251'
const DT_TTL_MS = 20 * 3600 * 1000
const XOR_KEY = Buffer.from([31, 125, 0xf4, 60, 32, 0x30])
const SALT_NONCE = Buffer.from('7pNRBg3m2HgFFIuxSjcxnlGvyRGAnrBY')
const RSA_KEY = crypto.createPublicKey({
  key: Buffer.from(
    'MIGJAoGBALS9WZIVxbYuTv0Z7PU4D3s8Fv6AXi/MbKiNOCeAX36pEMYImFp4AZI0Ix3WSdiabr8NbwmAtM9FVLt1my8c59vjB1Ct7KVia9AkkeEgcIA6fKx09aWAU6sgJTOl4W/fgv0uJmmZkqJd7pG4355K7XEgrbOu/C0l+Vb8AB91P/6zAgMBAAE=',
    'base64',
  ),
  format: 'der',
  type: 'pkcs1',
})

const spread = (n) => ((n & 8) << 3) | ((n & 4) << 2) | ((n & 2) << 1) | (n & 1)

function genNonce() {
  const ts = Buffer.allocUnsafe(8)
  ts.writeBigUInt64BE(BigInt(Date.now()))
  const u = crypto.randomBytes(8)
  const payload = Buffer.allocUnsafe(16)
  for (let i = 0; i < 8; i++) {
    payload[2 * i] = (spread(ts[i] >> 4) << 1) | spread(u[i] >> 4)
    payload[2 * i + 1] = (spread(ts[i]) << 1) | spread(u[i])
  }
  const head = crypto
    .createHash('md5')
    .update(payload)
    .update(SALT_NONCE)
    .digest()
    .subarray(0, 8)
  return Buffer.concat([head, payload]).toString('base64')
}

function buildToken(dt) {
  const plain = Buffer.from(JSON.stringify({ r: 5, d: dt, b: genNonce() }))
  const out = Buffer.allocUnsafe(plain.length)
  for (let i = 0; i < plain.length; i++) {
    out[i] = -(XOR_KEY[i % 6] ^ plain[i]) & 0xff
  }
  return out.toString('hex')
}

let dtCache = { dt: '', ts: 0 }
let minting = null

async function mintDt() {
  const report = {
    0: '200',
    4: crypto.randomBytes(16).toString('hex'),
    5: String(Math.floor(Date.now() / 1000)),
    9: PRODUCT_NUMBER,
    d: crypto.randomBytes(16).toString('hex'),
    t: 5,
  }
  const key = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv('aes-128-ecb', key, null)
  const rdata = Buffer.concat([
    cipher.update(JSON.stringify(report)),
    cipher.final(),
  ])
  const rk = crypto.publicEncrypt(
    { key: RSA_KEY, padding: crypto.constants.RSA_PKCS1_PADDING },
    key,
  )
  const body =
    'd=' +
    encodeURIComponent(
      JSON.stringify({
        rdata: rdata.toString('base64'),
        rk: rk.toString('base64'),
      }),
    )
  const res = await axios.post(REG_URL, body, {
    timeout: 10000,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  const dt = res?.data?.result?.dt
  if (!dt)
    throw new Error('易盾注册失败: ' + JSON.stringify(res?.data).slice(0, 200))
  dtCache = { dt, ts: Date.now() }
  return dt
}

async function getDt() {
  if (dtCache.dt && Date.now() - dtCache.ts < DT_TTL_MS) return dtCache.dt
  if (!minting) {
    minting = mintDt().finally(() => {
      minting = null
    })
  }
  return minting
}

function invalidateDt() {
  dtCache = { dt: '', ts: 0 }
  minting = null
}

async function getToken() {
  try {
    return buildToken(await getDt())
  } catch (e) {
    logger.warn('[checkToken v4]', e.message)
    return ''
  }
}

module.exports = async () => {
  const token = await getToken()
  return { status: 200, body: { code: 200, token, registered: !!token } }
}
module.exports.getToken = getToken
module.exports.invalidateDt = invalidateDt
