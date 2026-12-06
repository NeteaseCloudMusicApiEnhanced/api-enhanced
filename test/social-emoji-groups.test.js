const assert = require('assert')
const homeGroups = require('../module/social_emoji_bff_home_groups')
const homeDetail = require('../module/social_emoji_bff_home_detail')

const capture = (fn, query) => {
  let result
  fn(query, (uri, data, options) => {
    result = { uri, data, options }
    return { body: {} }
  })
  return result
}

describe('social emoji home groups', () => {
  it('builds the comment group list request', () => {
    const call = capture(homeGroups, { scene: 'comment' })
    assert.strictEqual(call.uri, '/api/social/emoji/bff/home/groups')
    assert.strictEqual(call.data.scene, 'comment')
    assert.strictEqual(call.data.needShowNewExpression, true)
    assert.strictEqual(call.options.crypto, 'eapi')
  })

  it('builds the group detail request', () => {
    const call = capture(homeDetail, {
      groupId: '925002',
      type: '0',
      scene: 'comment',
    })
    assert.strictEqual(call.uri, '/api/social/emoji/bff/home/detail')
    assert.strictEqual(call.data.groupId, '925002')
    assert.strictEqual(call.data.type, 0)
    assert.strictEqual(call.data.scene, 'comment')
    assert.strictEqual(call.options.crypto, 'eapi')
  })
})
