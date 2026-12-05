const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) => {
  if (!query.roomId || !query.userId)
    return {
      status: 400,
      body: { code: 400, msg: 'roomId 和 userId 必填' },
    }
  return request(
    `/api/follow/listen/room/kick`,
    body(query),
    createOption(query, 'eapi'),
  )
}
