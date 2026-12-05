// 一起听 多人-选歌面板推荐歌曲
// 官方 RN 用 GET；服务端返回 songData + rcmdTag，推荐排序由服务端决定。
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const playlistId = String(query.playlistId || '')
  const roomId = String(query.roomId || '')
  if (!playlistId || !roomId) throw new Error('playlistId 和 roomId 必填')
  return request(
    `/api/listen/together/multi/playlist/song/rcmd`,
    { playlistId, roomId },
    createOption(query, 'eapi'),
  )
}
