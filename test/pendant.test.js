const assert = require('assert')
const pendant = require('../module/pendant_app_user_batch_get')

const capture = (query) => {
  let result
  pendant(query, (uri, data, options) => {
    result = { uri, data, options }
    return { body: {} }
  })
  return result
}

describe('social avatar pendant endpoint', () => {
  it('builds the batch user pendant request', () => {
    const call = capture({ userIds: '441738373, 118573061,441738373' })
    assert.strictEqual(call.uri, '/api/pendant/app/user/batch/get')
    assert.strictEqual(call.data.userIds, '441738373,118573061,441738373')
    assert.strictEqual(call.options.crypto, 'weapi')
  })

  it('accepts an array of user ids', () => {
    const call = capture({ userIds: ['441738373', '93482355'] })
    assert.strictEqual(call.data.userIds, '441738373,93482355')
  })
})
