// 一起听 多人-房间成员列表（成员推荐页的成员目录）
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const roomId = String(query.roomId || '')
  if (!roomId) throw new Error('roomId 必填')
  return request(
    `/api/listen/together/multi/match/room/user/list`,
    { roomId },
    createOption(query, 'eapi'),
  )
}
