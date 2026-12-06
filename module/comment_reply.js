const { resourceTypeMap } = require('../util/config.json')
// 回复评论：优先 APK xeapi，失败时回退到 Web weapi
const createOption = require('../util/option.js')
const checkTokenV2 = require('./register_checktoken_v2')

function buildData(query, checkToken) {
  const resourceType = resourceTypeMap[query.type] || 'R_SO_4_'
  let threadId = resourceType + query.id
  if (resourceType === 'A_EV_2_') {
    threadId = query.threadId
  }
  return {
    threadId,
    resourceType: '0',
    resourceId: String(query.id || ''),
    commentId: query.cid,
    content: query.content,
    expressionPicId: '-1',
    forwardEvent: '0',
    anonym: '0',
    socialUserId: '',
    bubbleId: '-1',
    ...(checkToken ? { checkToken } : {}),
  }
}

module.exports = async (query, request) => {
  try {
    const xeapi = await request(
      '/api/v1/resource/comments/reply',
      buildData(query),
      createOption(query, 'xeapi', 'v3_body'),
    )
    if (xeapi?.body?.code === 200) return xeapi
  } catch (e) {}

  let checkToken = ''
  let token = ''
  try {
    ;[checkToken, token] = await Promise.all([
      checkTokenV2.getToken(),
      checkTokenV2.getToken(),
    ])
  } catch (e) {}
  const webData = {
    ...buildData(query, checkToken),
    token,
  }
  return request(
    '/api/v1/resource/comments/reply',
    webData,
    createOption(query, 'weapi'),
  )
}
