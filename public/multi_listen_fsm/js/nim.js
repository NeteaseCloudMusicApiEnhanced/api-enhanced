// 可选的 NIM Chatroom 实时通道。由房间顶部的「NIM 实时」开关控制。
;(function (root) {
  'use strict'
  const app = root.LTFSM.demo
  const {
    store,
    api,
    log,
    applyPlayInfo,
    refreshStatus,
    refreshChat,
    refreshMembers,
    scheduleQueueRefresh,
  } = app
  let nimLogSeq = 0

  /* ============================================================
   * NIM Chatroom（可选实时通道）
   * ============================================================ */

  const NIM_SDK_URL =
    'https://fastly.jsdelivr.net/npm/@yxim/nim-web-sdk@9.21.19/dist/SDK/NIM_Web_Chatroom.js'
  const NIM_APP_KEY = '3a6a3e48f6854dfa4e4464f3bdaec3b4'
  const NIM_CHATROOM_ADDRESSES = [
    'chatwl01.yunxinfw.com:443',
    'chatwl02.yunxinfw.com:443',
  ]

  function loadChatroomSdk() {
    if (window.Chatroom) return Promise.resolve(window.Chatroom)
    if (store._nimSdkPromise) return store._nimSdkPromise
    store._nimSdkPromise = new Promise(function (resolve, reject) {
      const script = document.createElement('script')
      script.src = NIM_SDK_URL
      script.async = true
      script.onload = function () {
        if (window.Chatroom) resolve(window.Chatroom)
        else reject(new Error('Chatroom SDK 已加载但没有挂载 window.Chatroom'))
      }
      script.onerror = function () {
        reject(new Error('加载 Chatroom SDK 失败'))
      }
      document.head.appendChild(script)
    }).catch(function (error) {
      store._nimSdkPromise = null
      throw error
    })
    return store._nimSdkPromise
  }

  function prettyJson(value) {
    try {
      const text = JSON.stringify(value, null, 2)
      return text && text.length > 12000 ? text.slice(0, 12000) + '\n…' : text
    } catch (error) {
      return String(value)
    }
  }

  function nimSummary(parsed) {
    const type = parsed.type
    const content = parsed.content || {}
    if (type === 30000) {
      return (
        '播放 v' +
        (content.version || 0) +
        ' · song ' +
        ((content.playSong && content.playSong.songId) || '-') +
        ' · played ' +
        (content.playedTime || 0)
      )
    }
    if (type === 30005) {
      const users = content.onlineUserInfos || content.users || []
      return (
        '成员 online ' +
        (content.onlineNums || 0) +
        ' · 本批 ' +
        (Array.isArray(users) ? users.length : 0)
      )
    }
    if (type === 30008) {
      return (
        '操作 song ' +
        (content.songId || '-') +
        ' · 赞 ' +
        (content.zanCnt === undefined ? '-' : content.zanCnt)
      )
    }
    if (type === 30006) {
      const tags = content.tagList || content.roomTagList || content.tags || []
      return '标签 ' + (Array.isArray(tags) ? tags.join(' / ') : '')
    }
    if (type === 30004) return '通知 ' + (content.text || content.message || '')
    if (!type) {
      const ext = parsed.ext || {}
      const body = ext.imChatRoomMsgBody || {}
      const text = body.mainStateText || body.text || ext.text || ''
      return '聊天 ' + (text ? String(text).slice(0, 50) : 'type=0')
    }
    return 'type=' + type
  }

  function recordNimMessage(ctx, msg, parsed) {
    ctx.nimLog.unshift({
      id: ++nimLogSeq,
      at: Date.now(),
      type: parsed.type || 'chat',
      summary: nimSummary(parsed),
      pretty: prettyJson(msg),
    })
    if (ctx.nimLog.length > 50) ctx.nimLog.length = 50
  }

  function parseNimPayload(msg) {
    let payload = msg.custom
    if (payload === undefined) payload = msg.remoteExtension
    if (payload === undefined) payload = msg.localCustom
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload)
      } catch (error) {
        try {
          payload = JSON.parse(payload)
        } catch (err) {
          payload = null
        }
      }
    }
    if (!payload || typeof payload !== 'object') payload = {}
    let ext = payload.serverExt || payload.server || payload
    if (typeof ext === 'string') {
      try {
        ext = JSON.parse(ext)
      } catch (error) {
        ext = {}
      }
    }
    let content = (ext && ext.content) || {}
    if (typeof content === 'string') {
      try {
        content = JSON.parse(content)
      } catch (error) {
        content = {}
      }
    }
    return {
      type: Number(ext && ext.type) || 0,
      content: content && typeof content === 'object' ? content : {},
      ext: ext && typeof ext === 'object' ? ext : {},
    }
  }

  function applyNimMembers(ctx, content) {
    const users = content.onlineUserInfos || content.users
    const total = Number(content.onlineNums) || 0
    if (total) ctx.onlineNums = total
    if (Array.isArray(users)) {
      const map = new Map()
      users.forEach(function (user) {
        const uid = String(user.uid || user.userId || user.id || '')
        if (!uid) return
        map.set(uid, {
          uid: uid,
          nickname: user.nickname || '听友',
          avatar: user.avatar || user.avatarUrl || '',
          rcmdSongCount: 0,
          likeCount: 0,
        })
      })
      if (map.size) ctx.members = Array.from(map.values())
    }
    refreshMembers(ctx)
  }

  function handleNimMessage(ctx, msg) {
    if (!msg) return
    if (
      ctx._nimChatRoomId &&
      ctx.chatRoomId &&
      String(ctx._nimChatRoomId) !== String(ctx.chatRoomId)
    ) {
      return
    }
    const parsed = parseNimPayload(msg)
    const type = parsed.type
    const content = parsed.content
    recordNimMessage(ctx, msg, parsed)

    if (type === 30000) {
      if (!content.playSong) return
      const previousVersion = Number(ctx.version) || 0
      applyPlayInfo(
        {
          version: Number(content.version) || 0,
          playedTime: Number(content.playedTime) || 0,
          playSong: content.playSong,
          playingSongZanCnt: content.zanCnt,
          songDuration: ctx.songDuration,
          nextSongs: ctx.nextSongs,
        },
        0,
      )
      ctx.nimStatus = 'NIM 30000 播放同步'
      if (ctx.version !== previousVersion) {
        log('info', 'NIM 30000 version 同步待播/已播')
        scheduleQueueRefresh(ctx)
      }
      return
    }
    if (type === 30005) {
      applyNimMembers(ctx, content)
      ctx.nimStatus = 'NIM 30005 成员更新'
      return
    }
    if (type === 30008) {
      const songId = String(content.songId || '')
      if (songId && ctx.playSong && songId === String(ctx.playSong.songId)) {
        if (content.zanCnt !== undefined) {
          ctx.zanCnt = Number(content.zanCnt) || 0
        }
        if (content.songBizId) ctx.playSong.songBizId = content.songBizId
      }
      ctx.nimStatus = 'NIM 30008 操作同步'
      refreshChat(ctx)
      refreshStatus(ctx)
      scheduleQueueRefresh(ctx)
      return
    }
    if (type === 30006) {
      const tags = content.tagList || content.roomTagList || content.tags
      if (Array.isArray(tags)) {
        ctx.roomTags = tags
          .map(function (tag) {
            return String(tag || '').trim()
          })
          .filter(Boolean)
      }
      ctx.nimStatus = 'NIM 30006 房间标签'
      return
    }
    if (type === 30004) {
      ctx.nimStatus = 'NIM 30004 房间通知'
      refreshChat(ctx)
      return
    }
    // 聊天消息（无 type / type=0）统一拉一次历史，保持和 HTTP 兜底同一份数据。
    if (!type) {
      ctx.nimStatus = 'NIM 聊天消息'
      refreshChat(ctx)
    }
  }

  async function connectNim(ctx) {
    if (!ctx.useNim || !ctx.roomId) return
    if (ctx.nimConnected || ctx.nimConnecting) return
    if (!ctx.chatRoomId) {
      ctx.nimStatus = 'NIM 未连接：房间没有 chatRoomId'
      return
    }
    const generation = (ctx._nimGeneration = (ctx._nimGeneration || 0) + 1)
    ctx.nimConnecting = true
    ctx.nimStatus = '获取 Chatroom token…'
    try {
      const result = await api.call(
        '/listentogether/multi/chatroom/token',
        { roomId: ctx.chatRoomId },
      )
      if (generation !== ctx._nimGeneration) return
      if (!result.ok) {
        throw new Error(
          result.body.msg || result.body.message || '获取 Chatroom token 失败',
        )
      }
      const data = result.body.data || {}
      if (!data.token || !data.accId) {
        throw new Error('Chatroom token 响应缺少 token / accId')
      }

      ctx.nimStatus = '加载 Chatroom SDK…'
      await loadChatroomSdk()
      if (
        generation !== ctx._nimGeneration ||
        !ctx.useNim ||
        !ctx.roomId
      ) {
        return
      }

      ctx.nimStatus = '连接 Chatroom…'
      let chatroom = null
      chatroom = window.Chatroom.getInstance({
        appKey: NIM_APP_KEY,
        account: data.accId,
        token: data.token,
        chatroomId: ctx.chatRoomId,
        chatroomNick: 'api-enhanced-fsm',
        chatroomAvatar: ' ',
        autoconnect: false,
        chatroomAddresses: NIM_CHATROOM_ADDRESSES,
        secure: true,
        binaryWebsocket: false,
        onconnect: function () {
          if (generation !== ctx._nimGeneration) {
            try {
              chatroom.disconnect()
            } catch (error) {}
            return
          }
          ctx.nimConnected = true
          ctx.nimConnecting = false
          ctx.nimStatus = 'NIM 已连接'
          if (ctx._nimConnectTimer) {
            clearTimeout(ctx._nimConnectTimer)
            ctx._nimConnectTimer = 0
          }
          log('info', 'NIM Chatroom 已连接')
          refreshChat(ctx)
          refreshMembers(ctx)
        },
        ondisconnect: function (error) {
          if (generation !== ctx._nimGeneration) return
          ctx.nimConnected = false
          ctx.nimConnecting = false
          ctx._nimChatroom = null
          ctx._nimChatRoomId = ''
          if (ctx._nimConnectTimer) {
            clearTimeout(ctx._nimConnectTimer)
            ctx._nimConnectTimer = 0
          }
          ctx.nimStatus =
            'NIM 已断开' + (error && error.message ? ': ' + error.message : '')
          log('warn', ctx.nimStatus)
        },
        onerror: function (error) {
          if (generation !== ctx._nimGeneration) return
          ctx.nimConnecting = false
          ctx.nimStatus =
            'NIM 错误: ' + ((error && error.message) || 'unknown')
          log('warn', ctx.nimStatus)
        },
        onmsgs: function (msgs) {
          if (generation !== ctx._nimGeneration) return
          ;(msgs || []).forEach(function (msg) {
            handleNimMessage(ctx, msg)
          })
        },
      })
      if (generation !== ctx._nimGeneration) {
        try {
          chatroom.disconnect()
        } catch (error) {}
        return
      }
      ctx._nimChatroom = chatroom
      ctx._nimChatRoomId = String(ctx.chatRoomId)
      if (!ctx.nimConnected) {
        ctx._nimConnectTimer = setTimeout(function () {
          if (generation !== ctx._nimGeneration || ctx.nimConnected) return
          ctx._nimGeneration += 1
          ctx.nimConnecting = false
          ctx.nimStatus = 'NIM 连接超时，继续走 HTTP 兜底'
          try {
            chatroom.disconnect()
          } catch (error) {}
          ctx._nimChatroom = null
          ctx._nimChatRoomId = ''
        }, 10000)
      }
    } catch (error) {
      if (generation !== ctx._nimGeneration) return
      ctx.nimConnected = false
      ctx.nimConnecting = false
      ctx._nimChatroom = null
      ctx._nimChatRoomId = ''
      const message = (error && error.message) || String(error)
      ctx.nimStatus = /clientip|414/.test(message)
        ? 'NIM 连接失败：API 出口 IP 被云信拒绝 (414)'
        : 'NIM 连接失败: ' + message
      log('warn', ctx.nimStatus)
    }
  }

  function disconnectNim(ctx) {
    ctx._nimGeneration = (ctx._nimGeneration || 0) + 1
    if (ctx._nimConnectTimer) {
      clearTimeout(ctx._nimConnectTimer)
      ctx._nimConnectTimer = 0
    }
    const chatroom = ctx._nimChatroom
    ctx._nimChatroom = null
    ctx._nimChatRoomId = ''
    ctx.nimConnected = false
    ctx.nimConnecting = false
    if (chatroom) {
      try {
        chatroom.disconnect()
      } catch (error) {}
    }
    ctx.nimStatus = ctx.useNim
      ? 'NIM 已断开，HTTP 兜底'
      : 'NIM 未启用（HTTP 兜底）'
  }

  function setNimEnabled(ctx, enabled) {
    ctx.useNim = !!enabled
    if (ctx.useNim) {
      if (ctx.phase === 'inRoom' && ctx.chatRoomId) {
        connectNim(ctx)
      } else {
        ctx.nimStatus = '进入房间后连接 NIM'
      }
    } else {
      disconnectNim(ctx)
      ctx.nimStatus = 'NIM 未启用（HTTP 兜底）'
    }
  }

  function reconnectNim(ctx) {
    if (!ctx.useNim) return
    disconnectNim(ctx)
    if (ctx.phase === 'inRoom' && ctx.chatRoomId) {
      connectNim(ctx)
    }
  }


  Object.assign(app, {
    handleNimMessage,
    connectNim,
    disconnectNim,
    setNimEnabled,
    reconnectNim,
  })
})(window)
