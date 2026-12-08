const assert = require('node:assert/strict')
const { describe, it } = require('node:test')

describe('测试获取歌曲是否正常', () => {
  it('歌曲的 url 不应该为空', async () => {
    const host = global.host || 'http://localhost:3000'
    const params = new URLSearchParams({
      id: '2709812973',
      level: 'exhigh',
    })
    if (global.cnIp) params.set('realIP', global.cnIp)

    const res = await fetch(`${host}/song/url/v1?${params}`)
    if (res.status === 200) {
      const data = await res.json()
      assert.ok(data.data[0].url)
    }
  })
})
