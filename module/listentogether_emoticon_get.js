const { body, json, createOption } = require('../util/lisentogether.js')

// 一起听聊天表情：scenes 是 JSON 数组字符串。
module.exports = (query, request) => {
  const option = createOption(query, 'eapi')
  option.preserveBigInt = true
  return request(
    `/api/listen/together/emoticon/get`,
    body(query, { scenes: json(query.scenes) }),
    option,
  )
}
