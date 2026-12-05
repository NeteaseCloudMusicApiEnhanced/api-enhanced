const { body, json, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) =>
  request(
    `/api/social/emoji/upload`,
    body(query, { imgs: json(query.imgs) }),
    createOption(query, 'eapi'),
  )
