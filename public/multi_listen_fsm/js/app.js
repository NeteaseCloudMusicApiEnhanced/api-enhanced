// FSM / 页面启动。依赖 core、room、nim、match、panels。
;(function (root) {
  'use strict'
  const app = root.LTFSM.demo
  const { store, api, log, setMessage } = app
  const { createMachine } = root.LTFSM.fsm
  const { createApp } = root.PetiteVue

  const actions = {
    createRoom(ctx) {
      return app.createRoom(ctx)
    },
    startMatch(ctx) {
      return app.startMatch(ctx)
    },
    cancelMatch(ctx) {
      return app.cancelMatch(ctx)
    },
    ackMatch(ctx, event) {
      return app.ackMatch(ctx, event)
    },
    syncStatus(ctx) {
      return app.syncStatus(ctx)
    },
    joinShare(ctx) {
      return app.joinShare(ctx)
    },
    cancelJoin(ctx) {
      return app.cancelJoin(ctx)
    },
    enterRoom(ctx, event) {
      return app.enterRoom(ctx, event)
    },
    leaveRoom(ctx) {
      app.clearSongEnd(ctx)
      app.disconnectNim(ctx)
      ctx._lastSongEndSongId = ''
      app.stopPolling(ctx)
      app.closeMatchEvents(ctx)
      app.stopAudio(ctx)
    },
    exitRoom(ctx) {
      return app.exitRoom(ctx)
    },
    exitExistingRoom(ctx) {
      return app.exitExistingRoom(ctx)
    },
    noteExisting(ctx, event) {
      return app.noteExisting(ctx, event)
    },
    resetRoom(ctx) {
      app.resetRoomData()
      setMessage('已回到空闲状态')
    },
  }


  const hasSong = function (ctx) {
    return Number(ctx.songId) > 0
  }

  const hasShare = function (ctx) {
    return !!String(ctx.shareRoomId || '').trim()
  }

  const states = {
    boot: {
      title: '启动',
      hint: '正在检查登录状态',
      on: {
        BOOTED: { target: 'idle', label: '初始化完成' },
        BOOT_FAILED: { target: 'error', label: '初始化失败' },
      },
    },
    idle: {
      title: '空闲',
      hint: '选一首歌，创建房间或进入匹配池',
      on: {
        CREATE_ROOM: {
          target: 'creating',
          label: '创建房间',
          guard: hasSong,
          actions: 'createRoom',
        },
        START_MATCH: {
          target: 'matching',
          label: '进入匹配',
          guard: hasSong,
          actions: 'startMatch',
        },
        SYNC: {
          target: 'syncing',
          label: '恢复状态',
          actions: 'syncStatus',
        },
        JOIN_SHARE: {
          target: 'joining',
          label: '通过分享链接加入',
          guard: hasShare,
          actions: 'joinShare',
        },
        ALREADY_IN_ROOM: {
          hidden: true,
          target: 'occupied',
          label: '检测到已在房间',
          actions: 'noteExisting',
        },
      },
    },
    syncing: {
      title: '同步状态',
      hint: 'POST /match/status/get',
      on: {
        ROOM_FOUND: { target: 'inRoom', label: '发现房间' },
        NO_ROOM: { target: 'idle', label: '没有房间', actions: 'resetRoom' },
        ERROR: { target: 'error', label: '出错' },
      },
    },
    creating: {
      title: '创建房间中',
      hint: 'POST /multi/room/create',
      on: {
        ROOM_READY: { target: 'inRoom', label: '创建成功' },
        ERROR: { target: 'error', label: '创建失败' },
        CANCEL: { target: 'idle', label: '取消' },
        ALREADY_IN_ROOM: {
          hidden: true,
          target: 'occupied',
          label: '已在房间中',
          actions: 'noteExisting',
        },
      },
    },
    joining: {
      title: '通过分享链接加入',
      hint: 'POST /multi/landing/info + /multi/match/ack',
      on: {
        ROOM_READY: {
          hidden: true,
          target: 'inRoom',
          label: '加入成功',
        },
        JOIN_FAILED: {
          hidden: true,
          target: 'error',
          label: '加入失败',
        },
        ALREADY_IN_ROOM: {
          hidden: true,
          target: 'occupied',
          label: '已在房间中',
          actions: 'noteExisting',
        },
        CANCEL: {
          target: 'idle',
          label: '取消加入',
          actions: 'cancelJoin',
        },
      },
    },
    matching: {
      title: '匹配中',
      hint: 'SSE 等 WAIT_ACK；35 秒超时',
      exit: ['closeMatchEvents'],
      on: {
        MATCH_READY: {
          target: 'acking',
          label: '收到 ready',
          actions: 'ackMatch',
        },
        CANCEL: {
          target: 'idle',
          label: '取消匹配',
          actions: 'cancelMatch',
        },
        TIMEOUT: {
          target: 'idle',
          label: '匹配超时',
          actions: 'cancelMatch',
        },
        ERROR: { target: 'error', label: '匹配失败' },
        ALREADY_IN_ROOM: {
          hidden: true,
          target: 'occupied',
          label: '已在房间中',
          actions: 'noteExisting',
        },
      },
    },
    acking: {
      title: '确认加入',
      hint: 'POST /match/ack',
      on: {
        ROOM_READY: { target: 'inRoom', label: '加入成功' },
        MATCH_FAILED: { target: 'idle', label: '确认失败' },
        ERROR: { target: 'error', label: '出错' },
        ALREADY_IN_ROOM: {
          hidden: true,
          target: 'occupied',
          label: '已在房间中',
          actions: 'noteExisting',
        },
      },
    },
    occupied: {
      title: '已在房间中',
      hint: '当前账号已在房间，先恢复或退出旧房',
      on: {
        RESUME: {
          target: 'syncing',
          label: '恢复房间',
          actions: 'syncStatus',
        },
        EXIT_EXISTING: {
          target: 'leaving',
          label: '退出旧房',
          actions: 'exitExistingRoom',
        },
        RESET: {
          target: 'idle',
          label: '忽略',
          actions: 'resetRoom',
        },
      },
    },
    inRoom: {
      title: '房间中',
      hint: '',
      entry: ['enterRoom'],
      exit: ['leaveRoom'],
      on: {
        LEAVE: {
          target: 'leaving',
          label: '退出房间',
          actions: 'exitRoom',
        },
        ROOM_CLOSED: {
          target: 'idle',
          label: '房间已关闭',
          actions: 'resetRoom',
        },
        ERROR: { target: 'error', label: '出错' },
      },
    },
    leaving: {
      title: '退出中',
      hint: 'POST /match/exit',
      on: {
        LEFT: { target: 'idle', label: '已退出', actions: 'resetRoom' },
        ERROR: { target: 'error', label: '退出出错' },
      },
    },
    error: {
      title: '错误',
      hint: '看看日志，然后重置',
      on: {
        RESET: { target: 'idle', label: '重置', actions: 'resetRoom' },
      },
    },
  }


  const machine = createMachine({
    initial: 'boot',
    context: store,
    states: states,
    actions: actions,
    onTransition(record) {
      store.transitions.unshift({
        seq: record.seq,
        type: record.type,
        from: record.from,
        to: record.to,
        time: new Date(record.at).toLocaleTimeString('zh-CN', {
          hour12: false,
        }),
      })
      if (store.transitions.length > 40) store.transitions.length = 40
      log('state', record.from + ' → ' + record.to + ' (' + record.type + ')')
      if (
        record.to === 'error' &&
        record.payload &&
        record.payload.message
      ) {
        setMessage('错误: ' + record.payload.message, 'error')
      }
    },
    onBlocked(event) {
      setMessage('事件 ' + event.type + ' 被守卫拦下（检查歌曲 / 当前状态）', 'warn')
    },
    onIgnored(event) {
      log('debug', '忽略事件 ' + event.type + '（状态 ' + store.phase + '）')
    },
    onError(error, event) {
      log('error', '动作异常: ' + ((error && error.message) || error))
    },
  })

  /* FSM 的 entry/exit 里用到的几个动作，放在 actions 里会更整齐，
     但它们依赖上面的 SSE 工具，所以单独挂到 actions 对象上。 */
  actions.closeMatchEvents = app.closeMatchEvents

  actions.closeMatchEvents = app.closeMatchEvents

  store.send = function (type, payload) {
    return machine.send(type, payload)
  }
  store.checkLogin = function (silent) {
    return app.checkLogin(store, silent)
  }
  store.saveCookie = function () {
    return app.saveCookie(store)
  }
  store.parseShareLink = function () {
    return app.parseShareLink(store)
  }
  store.refreshStatus = function () {
    return app.refreshStatus(store)
  }
  store.heartbeat = function () {
    return app.heartbeat(store)
  }
  store.refreshQueue = function () {
    return app.refreshQueue(store)
  }
  store.refreshPlayed = function () {
    return app.refreshPlayed(store)
  }
  store.prependPlayed = function (song) {
    return app.prependPlayed(store, song)
  }
  store.refreshMembers = function () {
    return app.refreshMembers(store)
  }
  store.refreshChat = function () {
    return app.refreshChat(store)
  }
  store.sendChat = function () {
    return app.sendChat(store)
  }
  store.sendSticker = function (sticker) {
    return app.sendSticker(store, sticker)
  }
  store.loadInviteCandidates = function () {
    return app.loadInviteCandidates(store)
  }
  store.inviteUser = function (user) {
    return app.inviteUser(store, user)
  }
  store.toggleNim = function () {
    return app.setNimEnabled(store, store.useNim)
  }
  store.setNimEnabled = function (enabled) {
    return app.setNimEnabled(store, enabled)
  }
  store.reconnectNim = function () {
    return app.reconnectNim(store)
  }
  store.operateSong = function (operate, row) {
    return app.operateSong(store, operate, row)
  }
  store.loadMemberInfo = function (uid) {
    return app.loadMemberInfo(store, uid)
  }
  store.loadRecord = function () {
    return app.loadRecord(store)
  }
  store.copyLog = function (row) {
    return app.copyLog(row)
  }
  store.copyShareLink = function () {
    return app.copyShareLink(store)
  }
  store.alignAudio = function () {
    return app.alignAudio(store)
  }
  store.reloadAudio = function () {
    return app.loadAudio(
      store,
      store.playSong && store.playSong.songId,
      app.serverProgressNow(store),
      true,
    )
  }


  Object.defineProperties(store, {
    phaseTitle: {
      get: function () {
        return (states[store.phase] && states[store.phase].title) || store.phase
      },
    },
    phaseHint: {
      get: function () {
        return (states[store.phase] && states[store.phase].hint) || ''
      },
    },
    allowedEvents: {
      get: function () {
        return machine.events()
      },
    },
    waitSeconds: {
      get: function () {
        if (!store.matchStartedAt) return 0
        return Math.max(
          0,
          Math.floor((store.now - store.matchStartedAt) / 1000),
        )
      },
    },
    cookieMask: {
      get: function () {
        const raw = store.cookieInput || ''
        if (!raw) return '（无）'
        return raw.length > 24 ? raw.slice(0, 24) + '…' : raw
      },
    },
    lobbyVisible: {
      get: function () {
        return (
          ['idle', 'creating', 'syncing', 'matching', 'acking', 'joining'].indexOf(
            store.phase,
          ) >= 0
        )
      },
    },
  })


  const panels = root.LTFSM.createPanels(store, {
    formatTime: app.formatTime,
    songTitle: app.songTitle,
  })
  Object.assign(store, panels)
  const { StatePanel, LoginPanel, LobbyPanel, RoomPanel, LogPanel } = panels

  window.LTFSM.store = store
  window.LTFSM.machine = machine
  window.LTFSM.states = states

  /* ============================================================
   * 启动
   * ============================================================ */

  async function boot() {
    setInterval(function () {
      store.now = Date.now()
    }, 1000)
    setInterval(function () {
      app.updateAudioState(store)
    }, 500)

    try {
      store.cookieInput = localStorage.getItem('cookie') || ''
    } catch (error) {
      store.cookieInput = ''
    }

    if (store.cookieInput) {
      api.syncCookie(store.cookieInput)
      log('info', '已把 localStorage.cookie 同步到浏览器（SSE 需要）')
    } else {
      log('info', 'localStorage 没有 cookie；扫码登录后请回来点「重新检查登录」')
    }

    await app.checkLogin(store, true)
    app.readShareFromLocation(store)
    store.send('BOOTED')
    setMessage(
      store.account.login
        ? '就绪：选歌后创建房间或进入匹配池'
        : '未登录：请先扫码登录，或粘贴 Cookie',
      store.account.login ? 'info' : 'warn',
    )

    // 登录后先探测一次当前账号是否已经在房间里，避免用户点创建/匹配时
    // 才收到 MULTI_ACK_ALREADY_IN_ROOM。
    if (store.account.login) {
      const existing = await app.detectExistingRoom(store)
      if (existing && store.phase === 'idle') {
        store.send('ALREADY_IN_ROOM', { info: existing })
      }
    }
    if (
      store.shareRoomId &&
      store.account.login &&
      store.phase === 'idle'
    ) {
      store.send('JOIN_SHARE')
    }
  }

  createApp({
    store: store,
    StatePanel: StatePanel,
    LoginPanel: LoginPanel,
    LobbyPanel: LobbyPanel,
    RoomPanel: RoomPanel,
    LogPanel: LogPanel,
  }).mount('#app')
  boot()
})(window)
