// 一起听 多人-房间成员推荐详情
// 返回成员统计（推荐歌曲数/获赞数）、关注状态，以及该成员的已播/待播歌曲。
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const roomId = String(query.roomId || '')
  const userId = String(query.userId || '')
  if (!roomId || !userId) throw new Error('roomId 和 userId 必填')

  let page
  if (query.page !== undefined && query.page !== null && query.page !== '') {
    page =
      typeof query.page === 'string' ? query.page : JSON.stringify(query.page)
  } else {
    page = JSON.stringify({
      size: Number(query.size) || 30,
      cursor: String(query.cursor || ''),
    })
  }

  return request(
    `/api/listen/together/multi/match/room/user/info`,
    { roomId, userId, page },
    createOption(query, 'eapi'),
  )
}
