// 社交-评论表情分组（小黄脸 / 云朵 / 黑胶 VIP / 光遇 / 歌名歌词等）
// 官方 social/emoji/bff/home/groups，scene 由调用方传入。
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const scene = String(query.scene || 'comment')
  const needShowNewExpression =
    query.needShowNewExpression === undefined
      ? true
      : query.needShowNewExpression !== 'false' &&
        query.needShowNewExpression !== false
  const option = createOption(query, 'eapi')
  option.preserveBigInt = true
  return request(
    '/api/social/emoji/bff/home/groups',
    { needShowNewExpression, scene },
    option,
  )
}
