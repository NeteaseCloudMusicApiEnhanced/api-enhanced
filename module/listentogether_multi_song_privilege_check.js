const { body, json, createOption } = require('../util/lisentogether.js')

// Official path has the "lisetn" typo; keep it here so callers use the normal route.
module.exports = (query, request) =>
  request(
    `/api/lisetn/together/multi/song/privilege/check`,
    body(query, { ids: json(query.ids) }),
    createOption(query, 'eapi'),
  )
