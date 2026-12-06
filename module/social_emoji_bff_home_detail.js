// 社交-评论表情分组详情（home/detail）
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const groupId = String(query.groupId || query.emojiGroupId || '')
  const type = Number(query.type) || 0
  const scene = String(query.scene || 'comment')
  const option = createOption(query, 'eapi')
  option.preserveBigInt = true
  return request(
    '/api/social/emoji/bff/home/detail',
    { groupId, type, scene },
    option,
  )
}
