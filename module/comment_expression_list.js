// 评论表情：官方 comment/expression/list，按 updateTime 增量拉取
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const updateTime = String(query.updateTime || 0)
  const option = createOption(query, 'eapi')
  option.preserveBigInt = true
  return request(`/api/comment/expression/list`, { updateTime }, option)
}
