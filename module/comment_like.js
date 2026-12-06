const { resourceTypeMap } = require('../util/config.json')
// 点赞/取消点赞评论：官方 Web 端 weapi，body 需要 checkToken + token
const createOption = require('../util/option.js')
const checkTokenV2 = require('./register_checktoken_v2')

module.exports = async (query, request) => {
  const action = query.t == 1 ? 'like' : 'unlike'
  const resourceType = resourceTypeMap[query.type] || 'R_SO_4_'
  const threadId =
    resourceType === 'A_EV_2_' ? query.threadId : resourceType + query.id
  let checkToken = String(query.checkToken || '')
  let token = String(query.token || '')
  if (!checkToken || !token) {
    try {
      const generated = await Promise.all([
        checkTokenV2.getToken(),
        checkTokenV2.getToken(),
      ])
      checkToken = checkToken || generated[0]
      token = token || generated[1]
    } catch (e) {}
  }
  const data = {
    threadId,
    commentId: query.cid,
    checkToken,
    token,
  }
  return request(
    `/api/v1/comment/${action}`,
    data,
    createOption(query, 'weapi'),
  )
}
