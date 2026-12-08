const assert = require('node:assert/strict')
const { describe, it } = require('node:test')

describe('测试搜索是否正常', () => {
  it('获取到的数据的 name 应该和搜索关键词一致', async () => {
    const host = global.host || 'http://localhost:3000'
    const params = new URLSearchParams({
      keywords: '拂晓 Proi Proi',
      type: '1',
    })
    if (global.cnIp) params.set('realIP', global.cnIp)

    const res = await fetch(`${host}/cloudsearch?${params}`)
    if (res.status === 200) {
      const data = await res.json()
      assert.strictEqual(data.result.songs[0].name, '拂晓 Proi Proi')
    }
  })
})
