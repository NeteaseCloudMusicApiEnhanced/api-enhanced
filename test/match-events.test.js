const assert = require('assert')
const { parseMatch } = require('../util/match-events')
const {
  pickLinkHost,
  parseLinkAddress,
  LINK_HOSTS,
} = require('../util/mini-nim')

const envelope = (subType, data) =>
  JSON.stringify({
    msgType: 133,
    bizType: 'music_listenTogether_multi_match_song',
    serverExt: JSON.stringify({ subType, data }),
  })

describe('multi-listen match notification parser', () => {
  it('parses STRANGER_MULTI_MATCH_WAIT_ACK', () => {
    assert.deepStrictEqual(
      parseMatch(
        envelope('STRANGER_MULTI_MATCH_WAIT_ACK', { roomId: 'abc_1' }),
      ),
      { type: 'ready', roomId: 'abc_1' },
    )
  })

  it('parses STRANGER_MULTI_MATCH_FAILED', () => {
    assert.deepStrictEqual(
      parseMatch(
        envelope('STRANGER_MULTI_MATCH_FAILED', { failedType: 'NO_USER' }),
      ),
      { type: 'failed', reason: 'NO_USER' },
    )
  })

  it('ignores other businesses and malformed payloads', () => {
    assert.strictEqual(parseMatch('not json'), null)
    assert.strictEqual(
      parseMatch(
        JSON.stringify({
          msgType: 133,
          bizType: 'music_communication_realtime_msg_notice',
          serverExt: '{}',
        }),
      ),
      null,
    )
  })
})

describe('mini NIM link host selection', () => {
  it('parses plain ports and tlslink SNI', () => {
    assert.deepStrictEqual(parseLinkAddress('link.example.com'), {
      host: 'link.example.com',
      port: 8080,
      servername: '',
    })
    assert.deepStrictEqual(parseLinkAddress('link.example.com:80'), {
      host: 'link.example.com',
      port: 80,
      servername: '',
    })
    assert.deepStrictEqual(
      parseLinkAddress('link.example.com:443@link.netease.im'),
      { host: 'link.example.com', port: 443, servername: 'link.netease.im' },
    )
  })

  it('prefers a music gateway even when another host is faster', async () => {
    const picked = await pickLinkHost({
      linkHosts: LINK_HOSTS,
      noCache: true,
      quiet: true,
      probe: async (host) => {
        if (host === LINK_HOSTS[0]) return 40
        if (host === LINK_HOSTS[1]) return 50
        if (host === LINK_HOSTS[2]) return 5
        return 10
      },
    })
    assert.strictEqual(picked, LINK_HOSTS[0])
  })

  it('uses the fastest fallback when both music gateways fail', async () => {
    const picked = await pickLinkHost({
      linkHosts: LINK_HOSTS,
      noCache: true,
      quiet: true,
      probe: async (host) => (host === LINK_HOSTS[3] ? 12 : Infinity),
    })
    assert.strictEqual(picked, LINK_HOSTS[3])
  })

  it('falls back to the stable host when all probes fail', async () => {
    const picked = await pickLinkHost({
      linkHosts: LINK_HOSTS,
      noCache: true,
      quiet: true,
      probe: async () => Infinity,
    })
    assert.strictEqual(picked, 'link-music-main.netease.im')
  })
})
