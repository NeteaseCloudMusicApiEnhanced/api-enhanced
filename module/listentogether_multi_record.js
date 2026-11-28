// 一起听 多人-房间听歌记录（分享页 / 年度报告）
// 返回房间听歌总览、用户听歌时长、热门歌曲和一起听成员。
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const data = {
    roomId: query.roomId,
  }
  if (query.userSubjectId !== undefined && query.userSubjectId !== '') {
    data.userSubjectId = query.userSubjectId
  }
  return request(
    `/api/listen/together/multi/record`,
    data,
    createOption(query, 'weapi'),
  )
}
