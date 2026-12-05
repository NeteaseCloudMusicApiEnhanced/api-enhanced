const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) =>
  request(
    `/api/follow/listen/status/get`,
    body(query),
    createOption(query, 'eapi'),
  )
