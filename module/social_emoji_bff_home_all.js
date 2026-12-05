// 社交-VIP 表情（含心动等 comment 表情），官方 social/emoji/bff/home/all
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const option = createOption(query, 'eapi')
  option.preserveBigInt = true
  return request(`/api/social/emoji/bff/home/all`, {}, option)
}
