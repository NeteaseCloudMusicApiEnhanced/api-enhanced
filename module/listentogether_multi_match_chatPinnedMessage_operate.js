const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) =>
  request(
    `/api/listen/together/multi/match/chatPinnedMessage/operate`,
    body(query),
    createOption(query, 'eapi'),
  )
