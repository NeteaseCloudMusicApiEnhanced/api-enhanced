// 获取游客cookie

const crypto = require('node:crypto')
const ID_XOR_KEY_1 = Buffer.from('3go8&$8*3*3h0k(2)2', 'utf8')
const logger = require('../util/logger.js')

const createOption = require('../util/option.js')
const { generateDeviceId } = require('../util/index')

// function getRandomFromList(list) {
//   return list[Math.floor(Math.random() * list.length)]
// }
function cloudmusic_dll_encode_id(some_id) {
  const input = Buffer.from(some_id, 'utf8')
  const xored = Buffer.allocUnsafe(input.length)
  for (let i = 0; i < input.length; i++) {
    xored[i] = input[i] ^ ID_XOR_KEY_1[i % ID_XOR_KEY_1.length]
  }
  // 服务端强校验 URL-Safe Base64 且必须保留尾部 "==" 填充（不可直接用 digest('base64url')）
  return crypto
    .createHash('md5')
    .update(xored)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

module.exports = async (query, request) => {
  const deviceId = query.deviceId || generateDeviceId()
  global.deviceId = deviceId
  const encodedId = Buffer.from(
    `${deviceId} ${cloudmusic_dll_encode_id(deviceId)}`,
    'utf8',
  ).toString('base64')
  const data = {
    username: encodedId,
  }
  let result = await request(
    `/api/register/anonimous`,
    data,
    createOption(query, 'xeapi'),
  )
  if (result.body.code === 200) {
    logger.info(
      `Successfully registered anonimous token, deviceId: ${deviceId}`,
    )
    result = {
      status: 200,
      body: {
        ...result.body,
        cookie: result.cookie.join(';'),
      },
      cookie: result.cookie,
    }
  }
  return result
}
