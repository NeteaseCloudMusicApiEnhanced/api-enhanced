const { body, json, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) => {
  if (!query.roomId) throw new Error('roomId 必填')
  let page = query.page
  if (page === undefined) {
    page = JSON.stringify({
      size: Number(query.size) || 10,
      cursor: String(query.cursor || ''),
      more: false,
      sessionId: String(query.sessionId || ''),
    })
  } else {
    page = json(page)
  }
  return request(
    `/api/follow/listen/room/rcmd/list`,
    body(query, { roomId: String(query.roomId), page }),
    createOption(query, 'eapi'),
  )
}
