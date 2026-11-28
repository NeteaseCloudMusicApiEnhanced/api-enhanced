const { createOption } = require('../util/lisentogether.js')

module.exports = (query, request) =>
  request(
    `/api/listen/together/listening/privacy/get`,
    {},
    createOption(query, 'eapi'),
  )
