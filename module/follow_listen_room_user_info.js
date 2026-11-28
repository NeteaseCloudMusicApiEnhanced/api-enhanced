const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) => {
  if (!query.roomId || !query.userId) throw new Error('roomId 和 userId 必填')
  return request(
    `/api/follow/listen/room/user/info`,
    body(query),
    createOption(query, 'eapi'),
  )
}
