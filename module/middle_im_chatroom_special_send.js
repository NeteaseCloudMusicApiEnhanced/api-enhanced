const { body, createOption } = require('../util/lisentogether.js')

// 特殊房/活动房的 IM 发送；参数结构与 middle/im/chatroom/send 相同。
module.exports = (query, request) =>
  request(
    `/api/middle/im/chatroom/special/send`,
    body(query),
    createOption(query, 'eapi'),
  )
