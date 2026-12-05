const assert = require('assert')
const landing = require('../module/listentogether_multi_landing_info')
const played = require('../module/listentogether_multi_match_played_song_list')
const heartbeat = require('../module/listentogether_multi_match_heartbeat')
const songInfo = require('../module/listentogether_multi_played_song_info')
const record = require('../module/listentogether_multi_record')
const roomUserInfo = require('../module/listentogether_multi_match_room_user_info')
const roomUserList = require('../module/listentogether_multi_match_room_user_list')
const playlistRcmd = require('../module/listentogether_multi_playlist_song_rcmd')
const emoticonGet = require('../module/listentogether_emoticon_get')
const privacyGet = require('../module/listentogether_listening_privacy_get')
const privacyUpdate = require('../module/listentogether_listening_privacy_update')
const listeningUsers = require('../module/listentogether_song_listening_users')
const privilegeCheck = require('../module/listentogether_multi_song_privilege_check')
const followRcmd = require('../module/follow_listen_room_rcmd_list')
const specialSend = require('../module/middle_im_chatroom_special_send')
const mutual = require('../module/listentogether_mutual_follows_get_v2')
const collect = require('../module/social_emoji_collect')
const cancel = require('../module/social_emoji_cancel')
const groups = require('../module/social_emoji_groups')
const groupPage = require('../module/social_emoji_groups_detail_page')
const expressionList = require('../module/comment_expression_list')
const emojiHomeAll = require('../module/social_emoji_bff_home_all')
const share = require('../module/share_resolve')

const capture = (module, query) => {
  let result
  module(query, (uri, data, options) => {
    result = { uri, data, options }
    return { body: {} }
  })
  return result
}

describe('multi-listen endpoints used by music-party', () => {
  it('builds the landing preview request', () => {
    const call = capture(landing, { roomId: 'r_1', inviterUid: '42' })
    assert.strictEqual(call.uri, '/api/listen/together/multi/landing/info/get')
    assert.deepStrictEqual(call.data, { roomId: 'r_1', inviterUid: '42' })
  })

  it('stamps heartbeat request/response timestamps', async () => {
    const before = Date.now()
    const res = await heartbeat({ roomId: 'r_1' }, () =>
      Promise.resolve({ body: { code: 200, data: { roomPlaySongInfo: {} } } }),
    )
    assert.ok(res.body.data.heartbeatRequestSentAt >= before)
    assert.ok(
      res.body.data.heartbeatResponseReceivedAt >=
        res.body.data.heartbeatRequestSentAt,
    )
    assert.strictEqual(
      res.body.heartbeatRequestSentAt,
      res.body.data.heartbeatRequestSentAt,
    )
  })

  it('builds the played-song page request', () => {
    const call = capture(played, { roomId: 'r_1', cursor: '0_1' })
    assert.strictEqual(
      call.uri,
      '/api/listen/together/multi/match/played/song/list',
    )
    assert.strictEqual(call.data.roomId, 'r_1')
    assert.strictEqual(call.data.sort, 1)
    assert.strictEqual(call.data.page, '{"size":20,"cursor":"0_1"}')
  })

  it('accepts bizId as an alias for songBizId', () => {
    const call = capture(songInfo, { roomId: 'r_1', bizId: '123' })
    assert.strictEqual(call.uri, '/api/listen/together/multi/played/song/info')
    assert.deepStrictEqual(call.data, { roomId: 'r_1', songBizId: '123' })
  })

  it('builds the listen-together record request', () => {
    const call = capture(record, {
      roomId: 'r_1',
      userSubjectId: '167059885',
    })
    assert.strictEqual(call.uri, '/api/listen/together/multi/record')
    assert.strictEqual(call.options.crypto, 'weapi')
    assert.deepStrictEqual(call.data, {
      roomId: 'r_1',
      userSubjectId: '167059885',
    })
  })

  it('omits an empty userSubjectId from the record request', () => {
    const call = capture(record, { roomId: 'r_1', userSubjectId: '' })
    assert.deepStrictEqual(call.data, { roomId: 'r_1' })
  })

  it('builds the room member recommendation request', () => {
    const call = capture(roomUserInfo, {
      roomId: 'r_1',
      userId: '12625392267',
      size: 30,
      cursor: '0',
    })
    assert.strictEqual(
      call.uri,
      '/api/listen/together/multi/match/room/user/info',
    )
    assert.deepStrictEqual(call.data, {
      roomId: 'r_1',
      userId: '12625392267',
      page: '{"size":30,"cursor":"0"}',
    })
  })

  it('accepts a raw page JSON string for room member recommendations', () => {
    const call = capture(roomUserInfo, {
      roomId: 'r_1',
      userId: '42',
      page: '{"size":10,"cursor":"abc"}',
    })
    assert.strictEqual(call.data.page, '{"size":10,"cursor":"abc"}')
  })

  it('builds the room member directory request', () => {
    const call = capture(roomUserList, { roomId: 'r_1' })
    assert.strictEqual(
      call.uri,
      '/api/listen/together/multi/match/room/user/list',
    )
    assert.deepStrictEqual(call.data, { roomId: 'r_1' })
  })

  it('builds the song-picker recommendation request', () => {
    const call = capture(playlistRcmd, {
      playlistId: '12779847433',
      roomId: 'r_1',
    })
    assert.strictEqual(
      call.uri,
      '/api/listen/together/multi/playlist/song/rcmd',
    )
    assert.deepStrictEqual(call.data, {
      playlistId: '12779847433',
      roomId: 'r_1',
    })
  })

  it('requires playlistId and roomId for song recommendations', () => {
    assert.throws(
      () => capture(playlistRcmd, { roomId: 'r_1' }),
      /playlistId 和 roomId 必填/,
    )
    assert.throws(
      () => capture(playlistRcmd, { playlistId: '12779847433' }),
      /playlistId 和 roomId 必填/,
    )
  })

  it('builds the listen-together emoticon and privacy requests', () => {
    const emoticon = capture(emoticonGet, { scenes: ['chat', 'room'] })
    assert.strictEqual(emoticon.uri, '/api/listen/together/emoticon/get')
    assert.deepStrictEqual(emoticon.data, { scenes: '["chat","room"]' })

    const privacy = capture(privacyGet, {})
    assert.strictEqual(
      privacy.uri,
      '/api/listen/together/listening/privacy/get',
    )
    assert.deepStrictEqual(privacy.data, {})

    const update = capture(privacyUpdate, {
      privacyKey: 'listening',
      value: 0,
    })
    assert.deepStrictEqual(update.data, { privacyKey: 'listening', value: 0 })
  })

  it('builds listening-user and privilege-check requests', () => {
    const users = capture(listeningUsers, { songId: '123', page: '2' })
    assert.strictEqual(users.uri, '/api/listen/together/song/listening/users')
    assert.deepStrictEqual(users.data, { songId: '123', page: '2' })

    const privilege = capture(privilegeCheck, { ids: ['1', '2'] })
    assert.strictEqual(
      privilege.uri,
      '/api/lisetn/together/multi/song/privilege/check',
    )
    assert.deepStrictEqual(privilege.data, { ids: '["1","2"]' })
  })

  it('builds follow-listen and special-room send requests', () => {
    const follow = capture(followRcmd, { roomId: 'r_1', size: 10 })
    assert.strictEqual(follow.uri, '/api/follow/listen/room/rcmd/list')
    assert.strictEqual(
      follow.data.page,
      '{"size":10,"cursor":"","more":false,"sessionId":""}',
    )
    const send = capture(specialSend, {
      chatroomId: '1',
      msgType: 0,
      clientExt: '{}',
      msgBody: '{"msg":"hi","msgType":0}',
    })
    assert.strictEqual(send.uri, '/api/middle/im/chatroom/special/send')
    assert.strictEqual(send.data.msgType, 0)
  })

  it('builds the invite-panel request', () => {
    const call = capture(mutual, { roomId: 'r_1', songId: '123' })
    assert.strictEqual(call.uri, '/api/listen/together/mutual/follows/get/v2')
    assert.deepStrictEqual(call.data, { roomId: 'r_1', songId: '123' })
  })

  it('builds the sticker collect request', () => {
    const call = capture(collect, { emojiId: '3002', emojiGroupId: '3001' })
    assert.strictEqual(call.uri, '/api/social/emoji/collect')
    assert.deepStrictEqual(call.data, { emojiId: '3002', emojiGroupId: '3001' })
  })

  it('builds the sticker cancel request', () => {
    const call = capture(cancel, { emojiIds: '3002,3003' })
    assert.strictEqual(call.uri, '/api/social/emoji/cancel')
    assert.deepStrictEqual(call.data, { emojiIds: '[3002,3003]' })
  })

  it('builds the sticker group list request', () => {
    const call = capture(groups, { resourceType: 3 })
    assert.strictEqual(call.uri, '/api/social/emoji/groups')
    assert.deepStrictEqual(call.data, { resourceType: 3 })
  })

  it('parses roomId and inviterId from a share URL', () => {
    const fields = share.parseFields(
      new URL(
        'https://st.music.163.com/listen-together/share/?roomId=abc_1&inviterId=42',
      ),
    )
    assert.deepStrictEqual(fields, {
      url: 'https://st.music.163.com/listen-together/share/?roomId=abc_1&inviterId=42',
      roomId: 'abc_1',
      inviterUid: '42',
      songId: '',
    })
  })

  it('builds the sticker group page request', () => {
    const call = capture(groupPage, {
      emojiGroupId: '1',
      cursor: 'next',
      size: 20,
    })
    assert.strictEqual(call.uri, '/api/social/emoji/groups/detail/page')
    assert.deepStrictEqual(call.data, {
      emojiGroupId: '1',
      cursor: 'next',
      size: 20,
    })
  })

  it('builds the comment expression and VIP emoji requests', () => {
    const expressions = capture(expressionList, { updateTime: '123' })
    assert.strictEqual(expressions.uri, '/api/comment/expression/list')
    assert.deepStrictEqual(expressions.data, { updateTime: '123' })

    const home = capture(emojiHomeAll, {})
    assert.strictEqual(home.uri, '/api/social/emoji/bff/home/all')
    assert.deepStrictEqual(home.data, {})
  })
})
