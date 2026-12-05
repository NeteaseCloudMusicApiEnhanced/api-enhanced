// 社交-收藏表情
// 把聊天里收到的表情加入当前账号的网易云自定义表情。
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const emojiId = String(query.emojiId || '')
  const emojiGroupId = String(query.emojiGroupId || '')
  if (!/^\d{1,24}$/.test(emojiId))
    return {
      status: 400,
      body: { code: 400, msg: 'emojiId 必须是数字' },
    }
  if (!/^-?\d{1,24}$/.test(emojiGroupId))
    return {
      status: 400,
      body: { code: 400, msg: 'emojiGroupId 必须是数字' },
    }

  return request(
    `/api/social/emoji/collect`,
    { emojiId, emojiGroupId },
    createOption(query, 'eapi'),
  )
}
