const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) => {
  if (!query.songId) throw new Error('songId 必填')
  return request(
    `/api/listen/together/song/listening/users`,
    body(query, { songId: String(query.songId) }),
    createOption(query, 'eapi'),
  )
}
