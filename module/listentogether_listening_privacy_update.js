const { body, createOption } = require('../util/lisentogether.js')

module.exports = (query, request) => {
  if (!query.privacyKey) throw new Error('privacyKey 必填')
  if (query.value === undefined) throw new Error('value 必填')
  return request(
    `/api/listen/together/listening/privacy/update`,
    body(query, {
      privacyKey: String(query.privacyKey),
      value: query.value,
    }),
    createOption(query, 'eapi'),
  )
}
