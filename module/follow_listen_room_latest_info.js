const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) => {
  if (!query.roomId) throw new Error('roomId 必填')
  return request(
    `/api/follow/listen/room/latest/info`,
    body(query, { roomId: String(query.roomId) }),
    createOption(query, 'eapi'),
  )
}
