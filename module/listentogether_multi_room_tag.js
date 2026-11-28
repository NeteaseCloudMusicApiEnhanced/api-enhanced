const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) =>
  request(
    `/api/listen/together/multi/room/tag`,
    body(query),
    createOption(query, 'eapi'),
  )
