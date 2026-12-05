const assert = require('assert')
const crypto = require('crypto')

const md5 = (text) => crypto.createHash('md5').update(text).digest('hex')
const parseBigIntJson = require('../util/parseBigIntJson')

function picUrl(picId, format = 'jpg', size = 100) {
  const magic = '3go8&$8*3*3h0k(2)2'
  let xored = ''
  for (let i = 0; i < picId.length; i++) {
    xored += String.fromCharCode(
      picId.charCodeAt(i) ^ magic.charCodeAt(i % magic.length),
    )
  }
  const hash = md5(xored)
  let binary = ''
  for (let i = 0; i < hash.length; i += 2) {
    binary += String.fromCharCode(parseInt(hash.slice(i, i + 2), 16))
  }
  const encoded = btoa(binary).replace(/\//g, '_').replace(/\+/g, '-')
  return `https://p3.music.126.net/${encoded}/${picId}.${format}?param=${size}y-1`
}

describe('full listen-together emoji image URL', () => {
  it('has a correct compact MD5', () => {
    assert.strictEqual(md5('abc'), '900150983cd24fb0d6963f7d28e17f72')
  })

  it('keeps unsafe JSON IDs as exact strings', () => {
    const data = parseBigIntJson(
      '{"emojiName":"心动","picId":109951171993693457,"emojiId":109951171993693457}',
    )
    assert.strictEqual(data.picId, '109951171993693457')
    assert.strictEqual(data.emojiId, '109951171993693457')
  })

  it('converts a NetEase picId into the official CDN URL', () => {
    assert.strictEqual(
      picUrl('109951171993693457'),
      'https://p3.music.126.net/CWf-JE81RG3gShsyVFVtzg==/109951171993693457.jpg?param=100y-1',
    )
  })
})
