const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) =>
  request(
    `/api/listen/together/ask/for/vip`,
    body(query),
    createOption(query, 'eapi'),
  )
