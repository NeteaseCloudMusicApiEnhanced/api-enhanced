const assert = require('node:assert/strict')
const { describe, it } = require('node:test')

describe('测试获取歌词是否正常', () => {
  it('数据应该有 lrc 字段', async () => {
    const host = global.host || 'http://localhost:3000'
    const params = new URLSearchParams({ id: '1969519579' })
    if (global.cnIp) params.set('realIP', global.cnIp)

    const res = await fetch(`${host}/lyric?${params}`)
    if (res.status === 200) {
      const data = await res.json()
      assert.notStrictEqual(typeof data.lrc, 'undefined')
    }
  })
})
