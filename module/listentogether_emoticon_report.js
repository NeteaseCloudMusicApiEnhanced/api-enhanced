const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) =>
  request(
    `/api/listen/together/emoticon/report`,
    body(query),
    createOption(query, 'eapi'),
  )
