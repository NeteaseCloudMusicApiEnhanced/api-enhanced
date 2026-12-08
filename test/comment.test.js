const assert = require('node:assert/strict')
const { describe, it } = require('node:test')

describe('测试获取评论是否正常', () => {
  it('数据的 code 应该为200', async () => {
    const host = global.host || 'http://localhost:3000'
    const params = new URLSearchParams({ id: '32311' })
    if (global.cnIp) params.set('realIP', global.cnIp)

    const res = await fetch(`${host}/comment/album?${params}`)
    if (res.status === 200) {
      const data = await res.json()
      assert.strictEqual(data.code, 200)
    }
  })
})
