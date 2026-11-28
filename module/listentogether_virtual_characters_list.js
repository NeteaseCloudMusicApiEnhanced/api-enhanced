const { createOption } = require('../util/lisentogether.js')

module.exports = (query, request) =>
  request(
    `/api/listen/together/virtual/characters/list`,
    {},
    createOption(query, 'eapi'),
  )
