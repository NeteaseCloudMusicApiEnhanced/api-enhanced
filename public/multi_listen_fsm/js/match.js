// 匹配 SSE / 房间生命周期 / 轮询 / 登录。
;(function (root) {
  'use strict'
  const app = root.LTFSM.demo
  const {
    store,
    api,
    log,
    nextId,
    setMessage,
    applyStatus,
    heartbeat,
    refreshStatus,
    refreshChat,
    refreshMembers,
    refreshQueues,
    connectNim,
  } = app

  /* ============================================================
   * 匹配 SSE
   * ============================================================ */

  function closeMatchEvents(ctx) {
    if (ctx._matchEventSource) {
      try {
        ctx._matchEventSource.close()
      } catch (error) {
        /* ignore */
      }
      ctx._matchEventSource = null
    }
    if (ctx._matchTimer) {
      clearTimeout(ctx._matchTimer)
      ctx._matchTimer = 0
    }
    if (ctx.sse === 'connected') ctx.sse = 'closed'
    else if (ctx.sse === 'connecting' || ctx.sse === 'reconnecting') {
      ctx.sse = 'off'
    }
    ctx._matchPending = false
  }

  function openMatchEvents(ctx) {
    // closeMatchEvents 会清掉 _matchPending；这里先保存再恢复，
    // 否则 startMatch 刚设置的 pending 会被自己清掉，connected 后不会发 match。
    const pending = ctx._matchPending
    closeMatchEvents(ctx)
    ctx._matchPending = pending
    ctx.sse = 'connecting'
    ctx._matchSession =
      Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
    log('debug', 'SSE session=' + ctx._matchSession)
    ctx._matchEventSource = api.openMatchEvents({
      onOpen() {
        log('debug', 'SSE HTTP 连接已建立，等待 connected 事件')
      },
      onEvent(event) {
        handleMatchEvent(ctx, event)
      },
      onError() {
        if (ctx.phase === 'matching' && ctx._matchSent) {
          ctx._matchPending = true
        }
        if (ctx.sse === 'connected') {
          ctx.sse = 'reconnecting'
          log('warn', 'SSE 断开，EventSource 会自动重连')
        } else {
          ctx.sse = 'error'
          setMessage(
            'SSE 连接失败：确认浏览器已带登录 Cookie（见左侧登录面板）',
            'error',
          )
        }
      },
    }, ctx._matchSession)
    if (ctx._matchEventSource && ctx._matchEventSource.url) {
      log('debug', 'SSE url=' + ctx._matchEventSource.url)
    }
  }

  function armMatchTimeout(ctx) {
    if (ctx._matchTimer) clearTimeout(ctx._matchTimer)
    ctx._matchTimer = setTimeout(function () {
      if (ctx.phase === 'matching') ctx.send('TIMEOUT')
    }, 35000)
  }

  function sseSummary(event) {
    if (event.type === 'ready') return 'roomId=' + (event.roomId || '')
    if (event.type === 'connected') {
      return event.linkHost ? 'linkHost=' + event.linkHost : ''
    }
    if (event.type === 'failed') return event.reason || ''
    if (event.type === 'error') return event.message || ''
    if (event.type === 'closed') return event.reason || ''
    return ''
  }

  function handleMatchEvent(ctx, event) {
    if (!event || !event.type) return
    ctx.sseLog.unshift({
      id: nextId(),
      at: Date.now(),
      type: event.type,
      summary: sseSummary(event),
      pretty: JSON.stringify(event, null, 2),
    })
    if (ctx.sseLog.length > 30) ctx.sseLog.length = 30
    if (event.type !== 'connected') {
      log('info', 'SSE ' + event.type + (event.roomId ? ' roomId=' + event.roomId : ''))
    }

    if (event.type === 'connected') {
      ctx.sse = 'connected'
      ctx.linkHost = event.linkHost || ''
      setMessage(
        'SSE 已连接' +
          (ctx.linkHost ? '（' + ctx.linkHost + '）' : '') +
          '，正在进入匹配池...',
      )
      if (
        ctx._matchPending ||
        (ctx.phase === 'matching' && ctx._matchSent)
      ) {
        ctx._matchPending = true
        beginMatch(ctx)
      }
      return
    }
    if (event.type === 'closed') {
      if (ctx.phase === 'matching' && ctx._matchSent) {
        ctx._matchPending = true
        ctx.sse = 'reconnecting'
        setMessage('匹配通知断开，重连后重新进入匹配池...', 'warn')
      }
      return
    }
    if (event.type === 'ready') {
      const roomId = String(event.roomId || '')
      if (!roomId) return
      if (ctx._readyRoomId === roomId) {
        log('debug', '忽略重复的 ready roomId=' + roomId)
        return
      }
      ctx._readyRoomId = roomId
      if (ctx._matchTimer) {
        clearTimeout(ctx._matchTimer)
        ctx._matchTimer = 0
      }
      ctx.send('MATCH_READY', { roomId: roomId, inviterUid: 0 })
      return
    }
    if (event.type === 'failed' || event.type === 'error') {
      ctx.send('ERROR', {
        message: event.reason || event.message || '匹配失败',
      })
      return
    }
    if (event.type === 'timeout') {
      ctx.send('TIMEOUT')
    }
  }

  async function beginMatch(ctx) {
    if (ctx._matchInFlight) return
    if (ctx.phase !== 'matching') return
    // 硬性要求：没收到服务端 connected 事件前，不能进匹配池。
    // 只看 EventSource.onopen 不够——服务端 flushHeaders 早于 mini NIM
    // 登录完成，太早调用 /multi/match 可能错过 WAIT_ACK。
    if (ctx.sse !== 'connected') {
      log('warn', 'SSE 尚未 connected，暂不发送 /multi/match')
      return
    }
    ctx._matchInFlight = true
    ctx._matchPending = false
    try {
      setMessage('进入匹配池...')
      const result = await api.call('/listentogether/multi/match', {
        songId: Number(ctx.songId) || 0,
      })
      const data = result.body.data
      const existing = existingRoomFromData(data)
      if (existing) {
        ctx.send('ALREADY_IN_ROOM', { info: existing })
        return
      }
      if (!result.ok) {
        throw new Error(
          result.body.msg || result.body.message || '进入匹配池失败',
        )
      }
      if (data && data.success === false) {
        throw new Error(
          data.failedType || data.failedMessage || '进入匹配池失败',
        )
      }
      ctx._matchSent = true
      if (ctx.phase === 'matching') {
        setMessage('已进入匹配池，等待 WAIT_ACK（最长 35s）')
      }
    } catch (error) {
      if (ctx.phase === 'matching') {
        ctx.send('ERROR', { message: error.message })
      }
    } finally {
      ctx._matchInFlight = false
      if (
        ctx._matchPending &&
        ctx.phase === 'matching' &&
        ctx.sse === 'connected'
      ) {
        beginMatch(ctx)
      }
    }
  }

  /* ============================================================
   * 轮询
   * ============================================================ */

  function startPolling(ctx) {
    stopPolling(ctx)
    if (ctx.phase !== 'inRoom' || !ctx.roomId) return
    ctx._timers.heartbeat = setInterval(function () {
      if (ctx.phase === 'inRoom') heartbeat(ctx)
    }, 4000)
    ctx._timers.status = setInterval(function () {
      if (ctx.phase === 'inRoom') refreshStatus(ctx)
    }, 30000)
    heartbeat(ctx)
    ctx._timers.statusOnce = setTimeout(function () {
      ctx._timers.statusOnce = 0
      if (ctx.phase === 'inRoom') refreshStatus(ctx)
    }, 1200)
  }

  function stopPolling(ctx) {
    if (ctx._timers.heartbeat) {
      clearInterval(ctx._timers.heartbeat)
      ctx._timers.heartbeat = 0
    }
    if (ctx._timers.status) {
      clearInterval(ctx._timers.status)
      ctx._timers.status = 0
    }
    if (ctx._timers.statusOnce) {
      clearTimeout(ctx._timers.statusOnce)
      ctx._timers.statusOnce = 0
    }
    if (ctx._queueTimer) {
      clearTimeout(ctx._queueTimer)
      ctx._queueTimer = 0
    }
  }

  /* ============================================================
   * 登录
   * ============================================================ */

  async function checkLogin(ctx, silent) {
    const raw = api.readCookie() || ctx.cookieInput
    if (raw) api.syncCookie(raw)
    try {
      const result = await api.call('/login/status', { ua: 'pc' })
      const data = (result.body && result.body.data) || {}
      if (data.code === 200 && data.profile) {
        ctx.account.login = true
        ctx.account.userId = data.profile.userId
        ctx.account.nickname = data.profile.nickname || ''
        ctx.account.avatar = data.profile.avatarUrl || ''
        if (!silent) setMessage('登录状态正常：' + ctx.account.nickname)
        log('info', '已登录 uid=' + ctx.account.userId)
      } else {
        ctx.account.login = false
        if (!silent) {
          setMessage('未登录：请扫码登录，或粘贴 Cookie 后重试', 'warn')
        }
      }
    } catch (error) {
      ctx.account.login = false
      if (!silent) setMessage('登录状态检查失败: ' + error.message, 'error')
    }
  }

  async function saveCookie(ctx) {
    const raw = String(ctx.cookieInput || '').trim()
    if (!raw) {
      setMessage('Cookie 为空', 'warn')
      return
    }
    try {
      localStorage.setItem('cookie', raw)
    } catch (error) {
      /* ignore */
    }
    api.syncCookie(raw)
    setMessage('Cookie 已保存到 localStorage 并同步到浏览器')
    await checkLogin(ctx)
  }

  /* ============================================================
   * “已经在房间里”检测
   * ============================================================ */

  function existingRoomFromData(data) {
    if (!data || !data.existRoomId) return null
    return {
      roomId: String(data.existRoomId),
      roomType: data.existRoomType || '',
      roomBizType: Number(data.multiRoomBizType) || 0,
    }
  }

  function rememberExistingRoom(ctx, info) {
    if (!info) return
    ctx.existingRoomId = String(info.roomId || '')
    ctx.existingRoomType = String(info.roomType || '')
    ctx.existingRoomBizType = Number(info.roomBizType) || 0
  }

  function noteExisting(ctx, event) {
    const info = (event.payload && event.payload.info) || {}
    rememberExistingRoom(ctx, info)
    setMessage(
      '当前账号已在房间 ' +
        (ctx.existingRoomId || '?') +
        '（' +
        (ctx.existingRoomType || '未知类型') +
        '）中；请先恢复房间或退出旧房',
      'warn',
    )
  }

  async function detectExistingRoom(ctx) {
    try {
      const result = await api.call('/listentogether/multi/match/status/get')
      if (!result.ok) return null
      const data = result.body.data || {}
      const dto =
        data.multiLtRoomSnapshot &&
        data.multiLtRoomSnapshot.multiRoomInfoDTO
      if (!dto || !dto.roomId) return null
      const info = {
        roomId: String(dto.roomId),
        roomType: dto.roomType || '',
        roomBizType: Number(dto.roomBizType) || 0,
      }
      rememberExistingRoom(ctx, info)
      return info
    } catch (error) {
      log('warn', '检测当前房间失败: ' + (error && error.message))
      return null
    }
  }

  function parseShareParams(raw) {
    const text = String(raw || '').trim()
    if (!text) return null
    const urlMatch = text.match(/https?:\/\/[^\s]+/i)
    const link = urlMatch ? urlMatch[0] : text
    try {
      const url = new URL(link, location.href)
      const query = url.searchParams
      const hash = new URLSearchParams((url.hash || '').replace(/^#/, ''))
      const roomId =
        query.get('roomId') ||
        hash.get('roomId') ||
        query.get('roomid') ||
        ''
      const inviterUid =
        query.get('inviterUid') ||
        query.get('inviterId') ||
        hash.get('inviterUid') ||
        hash.get('inviterId') ||
        ''
      if (roomId) {
        return {
          roomId: String(roomId),
          inviterUid: String(inviterUid || 0),
        }
      }
    } catch (error) {
      /* 不是完整 URL，继续尝试裸 roomId */
    }
    const bare = text.match(/([0-9a-f]{16,}_[0-9]+)/i)
    if (bare) return { roomId: bare[1], inviterUid: '0' }
    return null
  }

  function readShareFromLocation(ctx) {
    const parsed = parseShareParams(location.href)
    if (!parsed) return null
    ctx.shareInput = location.href
    ctx.shareRoomId = parsed.roomId
    ctx.shareInviterUid = parsed.inviterUid
    ctx.shareStatus = '已从 URL 解析'
    ctx.shareError = ''
    return parsed
  }

  async function parseShareLink(ctx) {
    const raw = String(ctx.shareInput || '').trim()
    if (!raw) {
      ctx.shareError = '请先粘贴分享链接或 roomId'
      return null
    }
    ctx.shareError = ''
    ctx.shareStatus = '解析中...'
    let parsed = parseShareParams(raw)
    if (!parsed) {
      try {
        const result = await api.call('/share/resolve', { url: raw })
        if (!result.ok) {
          throw new Error(
            result.body.msg || result.body.message || '分享链接解析失败',
          )
        }
        const data = result.body.data || {}
        if (data.roomId) {
          parsed = {
            roomId: String(data.roomId),
            inviterUid: String(data.inviterUid || data.inviterId || 0),
          }
        }
      } catch (error) {
        ctx.shareStatus = '解析失败'
        ctx.shareError = error.message || String(error)
        return null
      }
    }
    if (!parsed) {
      ctx.shareStatus = '解析失败'
      ctx.shareError = '链接里没有 roomId'
      return null
    }
    ctx.shareRoomId = parsed.roomId
    ctx.shareInviterUid = parsed.inviterUid
    ctx.shareStatus = '已解析，可加入'
    return parsed
  }

  async function joinShare(ctx) {
    if (ctx.phase !== 'joining') return
    let roomId = String(ctx.shareRoomId || '').trim()
    let inviterUid = String(ctx.shareInviterUid || '0').trim()
    if (!roomId) {
      const parsed = await parseShareLink(ctx)
      if (!parsed) {
        ctx.send('JOIN_FAILED', {
          message: ctx.shareError || '没有解析到分享房间',
        })
        return
      }
      roomId = parsed.roomId
      inviterUid = parsed.inviterUid
    }
    ctx.shareStatus = '读取邀请信息...'
    ctx.shareError = ''
    try {
      const landing = await api.call(
        '/listentogether/multi/landing/info',
        {
          roomId: roomId,
          inviterUid: Number(inviterUid) || 0,
        },
      )
      if (ctx.phase !== 'joining') return
      if (landing.ok) {
        ctx.shareInfo = landing.body.data || {}
        ctx.shareStatus = '邀请信息已读取，正在加入...'
      } else {
        log(
          'warn',
          '分享房间预览失败: ' +
            (landing.body.msg || landing.body.message || landing.error || ''),
        )
        ctx.shareStatus = '预览失败，直接尝试加入...'
      }

      const result = await api.call('/listentogether/multi/match/ack', {
        roomId: roomId,
        inviterUid: Number(inviterUid) || 0,
        agree: true,
      })
      if (ctx.phase !== 'joining') return
      const data = result.body.data
      const existing = existingRoomFromData(data)
      if (existing) {
        ctx.send('ALREADY_IN_ROOM', { info: existing })
        return
      }
      if (!result.ok) {
        throw new Error(
          result.body.msg || result.body.message || '加入分享房间失败',
        )
      }
      if (data && data.success === false) {
        throw new Error(data.failedType || data.failedMessage || '加入失败')
      }
      const dto =
        data &&
        data.multiLtRoomSnapshot &&
        data.multiLtRoomSnapshot.multiRoomInfoDTO
      if (!dto || !dto.roomId) throw new Error('加入返回缺少房间快照')
      ctx.shareStatus = '加入成功'
      setMessage('已通过分享链接加入 ' + dto.roomId)
      ctx.send('ROOM_READY', { data: data, latency: result.ms })
    } catch (error) {
      if (ctx.phase !== 'joining') return
      ctx.shareStatus = '加入失败'
      ctx.shareError = error.message || String(error)
      ctx.send('JOIN_FAILED', { message: ctx.shareError })
    }
  }

  function cancelJoin(ctx) {
    ctx.shareStatus = '已取消'
    setMessage('已取消通过分享链接加入')
  }

  async function createRoom(ctx) {
    try {
      setMessage('检测当前账号是否已在房间中...')
      const existing = await detectExistingRoom(ctx)
      if (ctx.phase !== 'creating') return
      if (existing) {
        ctx.send('ALREADY_IN_ROOM', { info: existing })
        return
      }

      setMessage('创建房间中...')
      const result = await api.call('/listentogether/multi/room/create', {
        type: Number(ctx.createType) || 2,
        songId: Number(ctx.songId) || 0,
        groupIds: '[]',
        inviteUids: '[]',
        newCreate: true,
      })
      const data = result.body.data
      const existingFromResponse = existingRoomFromData(data)
      if (existingFromResponse) {
        ctx.send('ALREADY_IN_ROOM', { info: existingFromResponse })
        return
      }
      if (!result.ok) {
        throw new Error(
          result.body.msg || result.body.message || '创建房间失败',
        )
      }
      if (data && data.success === false) {
        throw new Error(data.failedType || data.failedMessage || '创建房间失败')
      }
      const dto =
        data &&
        data.multiLtRoomSnapshot &&
        data.multiLtRoomSnapshot.multiRoomInfoDTO
      if (!dto || !dto.roomId) {
        throw new Error(
          '创建返回缺少房间快照（' +
            ((data && data.failedType) || '未知原因') +
            '）',
        )
      }
      ctx.send('ROOM_READY', { data: data, latency: result.ms })
    } catch (error) {
      ctx.send('ERROR', { message: error.message })
    }
  }

  async function startMatch(ctx) {
    ctx.matchStartedAt = Date.now()
    ctx._readyRoomId = ''
    ctx._matchPending = true
    ctx._matchSent = false
    setMessage('检测当前账号是否已在房间中...')
    const existing = await detectExistingRoom(ctx)
    if (ctx.phase !== 'matching') return
    if (existing) {
      ctx.send('ALREADY_IN_ROOM', { info: existing })
      return
    }
    openMatchEvents(ctx)
    armMatchTimeout(ctx)
    setMessage('正在连接匹配事件；收到 SSE connected 后才调用 /multi/match')
  }

  async function cancelMatch(ctx) {
    ctx._matchPending = false
    ctx._matchSent = false
    try {
      await api.call('/listentogether/multi/match/cancel')
    } catch (error) {
      /* ignore */
    }
    setMessage('已取消匹配')
  }

  async function ackMatch(ctx, event) {
    const roomId = String((event.payload && event.payload.roomId) || '')
    if (!roomId) {
      ctx.send('ERROR', { message: 'ready 事件缺少 roomId' })
      return
    }
    try {
      setMessage('收到房间 ' + roomId + '，正在确认加入...')
      const result = await api.call('/listentogether/multi/match/ack', {
        roomId: roomId,
        inviterUid: 0,
        agree: true,
      })
      const data = result.body.data
      const existing = existingRoomFromData(data)
      if (existing) {
        ctx.send('ALREADY_IN_ROOM', { info: existing })
        return
      }
      if (!result.ok) {
        throw new Error(result.body.msg || result.body.message || 'ack 失败')
      }
      if (data && data.success === false) {
        throw new Error(data.failedType || data.failedMessage || 'ack 失败')
      }
      const dto =
        data &&
        data.multiLtRoomSnapshot &&
        data.multiLtRoomSnapshot.multiRoomInfoDTO
      if (!dto || !dto.roomId) throw new Error('ack 返回缺少房间快照')
      if (ctx.phase === 'acking') ctx.send('ROOM_READY', { data: data, latency: result.ms })
    } catch (error) {
      if (ctx.phase === 'acking') {
        ctx.send('MATCH_FAILED', { message: error.message })
      }
      setMessage('确认加入失败: ' + error.message, 'error')
    }
  }

  async function syncStatus(ctx) {
    try {
      setMessage('读取当前房间状态...')
      const result = await api.call('/listentogether/multi/match/status/get')
      if (!result.ok) {
        throw new Error(
          result.body.msg || result.body.message || 'status/get 失败',
        )
      }
      const data = result.body.data
      const dto =
        data &&
        data.multiLtRoomSnapshot &&
        data.multiLtRoomSnapshot.multiRoomInfoDTO
      if (ctx.phase !== 'syncing') return
      if (dto && dto.roomId) ctx.send('ROOM_FOUND', { data: data, latency: result.ms })
      else ctx.send('NO_ROOM')
    } catch (error) {
      if (ctx.phase === 'syncing') {
        ctx.send('ERROR', { message: error.message })
      }
    }
  }

  function enterRoom(ctx, event) {
    const data = event.payload && event.payload.data
    if (data) applyStatus(data, event.payload && event.payload.latency)
    if (!ctx.roomId) {
      setMessage('进入房间失败：快照里没有 roomId', 'error')
      ctx.send('ROOM_CLOSED')
      return
    }
    ctx.sse = 'off'
    ctx.lastHeartbeatAt = 0
    ctx.heartbeatErrors = 0
    setMessage('已进入房间 ' + ctx.roomId)
    startPolling(ctx)
    refreshQueues(ctx)
    refreshMembers(ctx)
    refreshChat(ctx)
    if (ctx.useNim) {
      connectNim(ctx)
    } else {
      ctx.nimStatus = 'NIM 未启用（HTTP 兜底）'
    }
  }

  async function exitRoom(ctx) {
    try {
      await api.call('/listentogether/multi/match/exit', {
        roomId: ctx.roomId,
      })
    } catch (error) {
      log('warn', '退出房间接口异常: ' + (error && error.message))
    }
    if (ctx.phase === 'leaving') ctx.send('LEFT')
  }

  async function exitExistingRoom(ctx) {
    const roomId = String(ctx.existingRoomId || ctx.roomId || '')
    if (roomId) {
      try {
        await api.call('/listentogether/multi/match/exit', {
          roomId: roomId,
        })
      } catch (error) {
        log('warn', '退出旧房间接口异常: ' + (error && error.message))
      }
    }
    if (ctx.phase === 'leaving') ctx.send('LEFT')
  }


  Object.assign(app, {
    closeMatchEvents,
    openMatchEvents,
    armMatchTimeout,
    sseSummary,
    handleMatchEvent,
    beginMatch,
    startPolling,
    stopPolling,
    checkLogin,
    saveCookie,
    existingRoomFromData,
    rememberExistingRoom,
    noteExisting,
    detectExistingRoom,
    parseShareParams,
    readShareFromLocation,
    parseShareLink,
    joinShare,
    cancelJoin,
    createRoom,
    startMatch,
    cancelMatch,
    ackMatch,
    syncStatus,
    enterRoom,
    exitRoom,
    exitExistingRoom,
  })
})(window)
