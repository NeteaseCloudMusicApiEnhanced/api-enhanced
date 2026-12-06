// 用户头像框 / 挂件：批量查询当前佩戴的头像框
// 官方路径：/api/pendant/app/user/batch/get，crypto 使用 weapi。
const createOption = require('../util/option.js')

module.exports = (query, request) => {
  const raw = query.userIds
  const parts = Array.isArray(raw)
    ? raw.map(String)
    : String(raw || '').split(',')
  const userIds = parts
    .map((id) => id.trim())
    .filter(Boolean)
    .join(',')
  return request(
    '/api/pendant/app/user/batch/get',
    { userIds },
    createOption(query, 'weapi'),
  )
}
