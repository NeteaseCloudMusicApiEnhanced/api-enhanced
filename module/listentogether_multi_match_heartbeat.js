// 一起听 多人-心跳
const createOption = require('../util/option.js')
module.exports = (query, request) => {
  const data = {
    roomId: query.roomId,
  }
  const requestSentAt = Date.now()
  return request(
    `/api/listen/together/multi/match/heartbeat`,
    data,
    createOption(query, 'eapi', 'v2'),
  ).then((res) => {
    const responseReceivedAt = Date.now()
    const body = res.body || {}
    const timing = {
      heartbeatRequestSentAt: requestSentAt,
      heartbeatResponseReceivedAt: responseReceivedAt,
    }
    body.heartbeatRequestSentAt = requestSentAt
    body.heartbeatResponseReceivedAt = responseReceivedAt
    if (body.data && typeof body.data === 'object') {
      Object.assign(body.data, timing)
    }
    res.body = body
    return res
  })
}
