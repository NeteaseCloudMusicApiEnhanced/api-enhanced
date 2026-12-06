// 核心状态 / 工具 / 播放同步。挂到 window.LTFSM.demo，供后续模块共享。
;(function (root) {
  'use strict'
  const LTFSM = (root.LTFSM = root.LTFSM || {})
  const app = (LTFSM.demo = LTFSM.demo || {})
  const { reactive } = root.PetiteVue
  const api = LTFSM.api
  let logSeq = 0

  const store = reactive({
    /* ---------- 页面 / 登录 ---------- */
    phase: 'boot',
    message: '初始化...',
    messageLevel: 'info',
    now: Date.now(),
    cookieInput: '',
    account: {
      login: false,
      userId: 0,
      nickname: '',
      avatar: '',
    },

    /* ---------- 大厅 ---------- */
    songId: '347230',
    createType: 2,
    sse: 'off',
    matchStartedAt: 0,
    matchMessage: '',
    shareInput: '',
    shareRoomId: '',
    shareInviterUid: '',
    shareInfo: null,
    shareStatus: '',
    shareError: '',
    copiedShare: false,
    userSubjectId: '',

    /* ---------- 房间快照 ---------- */
    room: null,
    roomId: '',
    chatRoomId: '',
    roomType: '',
    roomBizType: 0,
    existingRoomId: '',
    existingRoomType: '',
    existingRoomBizType: 0,
    roomClosed: false,
    roomTags: [],
    onlineNums: 0,
    hintText: '',
    permission: {},
    specialOperate: false,
    nextAddSongDuration: 0,
    version: 0,
    playedTime: 0,
    songDuration: 0,
    zanCnt: 0,
    playSong: null,
    nextSongs: [],
    currentSong: null,

    /* ---------- 本机播放 / 服务端进度 ---------- */
    audioFollow: true,
    useNim: false,
    nimStatus: '未启用',
    nimConnected: false,
    nimConnecting: false,
    audioCurrentTime: 0,
    audioDuration: 0,
    audioPaused: true,
    audioReady: false,
    audioLoading: false,
    audioError: '',
    audioAutoplayBlocked: false,
    audioRate: 1,
    audioDrift: 0,
    serverPlayedTime: 0,
    serverSampledAt: 0,
    serverLatency: 0,
    serverProgress: 0,

    /* ---------- 队列 / 成员 / 聊天 ---------- */
    queue: [],
    played: [],
    members: [],
    memberInfo: '',
    messages: [],
    chatInput: '',
    addSongId: '',
    record: '',

    /* ---------- 调试 ---------- */
    apiLog: [],
    copiedLogId: 0,
    sseLog: [],
    nimLog: [],
    linkHost: '',
    events: [],
    transitions: [],
    lastHeartbeatAt: 0,
    heartbeatErrors: 0,
    queueAt: 0,
    playedAt: 0,
    membersAt: 0,
    chatAt: 0,

    /* ---------- 内部状态（不显示在模板里） ---------- */
    _timers: {},
    _matchEventSource: null,
    _matchSession: '',
    _matchTimer: 0,
    _matchPending: false,
    _matchInFlight: false,
    _readyRoomId: '',
    _hbInFlight: false,
    _statusInFlight: false,
    _queueTimer: 0,
    _detailSongId: '',
    _audioSongId: '',
    _audioLoadToken: 0,
    _audioRetryAt: 0,
    _nimChatroom: null,
    _nimChatRoomId: '',
    _nimGeneration: 0,
    _nimConnectTimer: 0,
    _nimSdkPromise: null,
    _chatInFlight: false,
    _membersInFlight: false,
    _membersQueued: false,
    _matchSent: false,
    _playedInFlight: false,
    _songEndTimer: 0,
    _lastSongEndSongId: '',
  })

  api.init({
    onCall(entry) {
      store.apiLog.unshift(entry)
      if (store.apiLog.length > 30) store.apiLog.length = 30
      if (!entry.ok) {
        log(
          'warn',
          entry.path +
            ' 失败: ' +
            (entry.error || entry.code || entry.status || 'unknown'),
        )
      }
    },
  })

  /* ============================================================
   * 小工具
   * ============================================================ */

  function nextId() {
    return ++logSeq
  }

  function log(level, text) {
    store.events.unshift({
      id: ++logSeq,
      at: Date.now(),
      level: level,
      text: String(text),
    })
    if (store.events.length > 80) store.events.length = 80
  }

  function setMessage(text, level) {
    store.message = String(text || '')
    store.messageLevel = level || 'info'
    if (store.message) log(store.messageLevel, store.message)
  }

  let copiedTimer = 0

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text)
    }
    return new Promise(function (resolve, reject) {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.top = '-1000px'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      let ok = false
      try {
        ok = document.execCommand('copy')
      } catch (error) {}
      document.body.removeChild(area)
      if (ok) resolve()
      else reject(new Error('当前浏览器不允许复制'))
    })
  }

  function copyLog(row) {
    const text = String((row && row.pretty) || '')
    if (!text) {
      setMessage('这条记录没有可复制内容', 'warn')
      return
    }
    copyText(text)
      .then(function () {
        store.copiedLogId = row.id
        setMessage('已复制请求记录')
        if (copiedTimer) clearTimeout(copiedTimer)
        copiedTimer = setTimeout(function () {
          store.copiedLogId = 0
        }, 1200)
      })
      .catch(function (error) {
        setMessage('复制失败: ' + ((error && error.message) || error), 'error')
    })
  }

  function shareLink(ctx) {
    const roomId = String(ctx.roomId || '')
    if (!roomId) return ''
    const inviterUid = String(
      (ctx.account && ctx.account.userId) ||
        (ctx.room &&
          ctx.room.multiRoomInfoDTO &&
          ctx.room.multiRoomInfoDTO.creatorId) ||
        0,
    )
    return (
      'https://st.music.163.com/listen-together/multishare/?roomId=' +
      encodeURIComponent(roomId) +
      '&inviterUid=' +
      encodeURIComponent(inviterUid)
    )
  }

  async function copyShareLink(ctx) {
    const link = shareLink(ctx)
    if (!link) {
      setMessage('进入房间后才能复制分享链接', 'warn')
      return
    }
    try {
      await copyText(link)
      ctx.copiedShare = true
      if (ctx._shareCopyTimer) clearTimeout(ctx._shareCopyTimer)
      ctx._shareCopyTimer = setTimeout(function () {
        ctx.copiedShare = false
        ctx._shareCopyTimer = 0
      }, 1500)
      setMessage('分享链接已复制')
    } catch (error) {
      setMessage('复制失败: ' + (error && error.message), 'error')
    }
  }

  function formatTime(ms) {
    const seconds = Math.max(0, Math.floor(Number(ms || 0) / 1000))
    const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
    const ss = String(seconds % 60).padStart(2, '0')
    return mm + ':' + ss
  }

  function asArray(value) {
    return Array.isArray(value) ? value : []
  }

  function songTitle(song) {
    if (!song) return ''
    return song.title || song.name || String(song.songId || '')
  }

  /* ============================================================
   * 快照 / 播放状态
   * ============================================================ */

  function applyPlayInfo(playInfo, latency, sampledAt) {
    if (!playInfo || !playInfo.playSong) return

    const version = Number(playInfo.version || 0)
    const previousVersion = Number(store.version || 0)
    if (version && previousVersion && version < previousVersion) {
      log('warn', '忽略旧播放版本 ' + version + ' < ' + previousVersion)
      return
    }
    if (version) store.version = version

    const previousSong = store.playSong
    const previousSongId = String((previousSong || {}).songId || '')
    store.playSong = playInfo.playSong
    if (playInfo.nextSongs !== undefined) {
      store.nextSongs = asArray(playInfo.nextSongs)
    }
    store.serverPlayedTime = Number(playInfo.playedTime || 0)
    store.serverLatency = Number(latency) || 0
    // 优先使用心跳服务端时间戳估算样本时间；没有则退回 rtt/2。
    store.serverSampledAt =
      Number(sampledAt) || Date.now() - store.serverLatency / 2
    store.playedTime = store.serverPlayedTime
    if (playInfo.songDuration !== undefined) {
      store.songDuration = Number(playInfo.songDuration || 0)
    }
    if (playInfo.playingSongZanCnt !== undefined) {
      store.zanCnt = Number(playInfo.playingSongZanCnt || 0)
    }

    const nextSongId = String(store.playSong.songId || '')
    if (nextSongId !== previousSongId) {
      store._lastSongEndSongId = ''
      store._hardSeekSongId = ''
      store._hardSeekAt = 0
      if (previousSongId) {
        log('info', '切歌 ' + previousSongId + ' → ' + nextSongId)
        app.prependPlayed?.(store, previousSong)
        app.refreshQueue(store)
      }
    }
    if (nextSongId !== previousSongId && nextSongId !== store._detailSongId) {
      store._detailSongId = nextSongId
      store.currentSong = null
      fetchSongDetail(store)
    }

    // 歌曲变了就换源；同曲但上次没拿到 URL（版权/网络）则重试。
    const audio = getAudioElement(store)
    if (nextSongId !== previousSongId) store._audioRetryAt = 0
    const needsLoad =
      nextSongId &&
      Date.now() > Number(store._audioRetryAt || 0) &&
      (!audio || !audio.getAttribute('src') || store._audioSongId !== nextSongId)
    if (needsLoad) {
      if (audio && store._audioSongId !== nextSongId) {
        try {
          audio.pause()
        } catch (error) {}
      }
      loadAudio(store, nextSongId, serverProgressNow(store))
    }
    scheduleSongEnd(store)
  }

  function applyStatus(data, latency) {
    const payload = data || {}
    const snapshot = payload.multiLtRoomSnapshot || null
    const dto = (snapshot && snapshot.multiRoomInfoDTO) || {}
    const permission = payload.multiRoomPermission || {}

    store.permission = permission
    store.specialOperate = !!permission.specialOperate
    if (payload.nextAddSongDuration !== undefined) {
      store.nextAddSongDuration = Number(payload.nextAddSongDuration) || 0
    }

    store.room = snapshot
    if (dto.roomId) store.roomId = String(dto.roomId)
    if (dto.chatRoomId) store.chatRoomId = String(dto.chatRoomId)
    if (dto.roomType) store.roomType = String(dto.roomType)
    if (dto.roomBizType !== undefined) store.roomBizType = Number(dto.roomBizType) || 0
    store.roomClosed = !!dto.roomClosed
    const statusTags = asArray(snapshot && snapshot.roomTagList)
    if (statusTags.length) store.roomTags = statusTags
    store.hintText = (snapshot && snapshot.multiLtRoomUserAgg && snapshot.multiLtRoomUserAgg.text) || ''

    const agg = (snapshot && snapshot.multiLtRoomUserAgg) || {}
    store.onlineNums = Number(agg.onlineNums) || 0
    if (asArray(agg.onlineUserInfos).length) {
      store.members = agg.onlineUserInfos.map(function (user) {
        return {
          uid: String(user.uid || user.userId || ''),
          nickname: user.nickname || '听友',
          avatar: user.avatar || user.avatarUrl || '',
          rcmdSongCount: 0,
          likeCount: 0,
        }
      })
    }

    const playInfo =
      (snapshot && snapshot.roomPlaySongInfo) || payload.roomPlaySongInfo
    if (playInfo) applyPlayInfo(playInfo, latency)
    const subjectId = extractUserSubjectId(payload)
    if (subjectId) store.userSubjectId = subjectId
  }

  function extractUserSubjectId(data) {
    if (!data) return ''
    const snapshot = data.multiLtRoomSnapshot || data.snapshot || data
    const dto =
      (snapshot && snapshot.multiRoomInfoDTO) ||
      data.roomInfoDTO ||
      data.roomInfo ||
      {}
    const endUrl = dto.roomEndOrpheus || data.roomEndOrpheus || ''
    if (endUrl) {
      try {
        const id = new URL(endUrl).searchParams.get('userSubjectId')
        if (id) return String(id)
      } catch (error) {
        /* roomEndOrpheus 可能是相对地址，忽略 */
      }
    }
    const playInfo =
      (snapshot && snapshot.roomPlaySongInfo) ||
      data.roomPlaySongInfo ||
      {}
    const relationId = playInfo.playSong && playInfo.playSong.songRelationId
    return relationId ? String(relationId) : ''
  }

  function resetRoomData() {
    clearSongEnd(store)
    app.disconnectNim(store)
    app.stopPolling(store)
    stopAudio(store)
    store._lastSongEndSongId = ''
    store.room = null
    store.roomId = ''
    store.chatRoomId = ''
    store.roomType = ''
    store.roomBizType = 0
    store.existingRoomId = ''
    store.existingRoomType = ''
    store.existingRoomBizType = 0
    store.roomClosed = false
    store.roomTags = []
    store.onlineNums = 0
    store.hintText = ''
    store.permission = {}
    store.specialOperate = false
    store.nextAddSongDuration = 0
    store.version = 0
    store.userSubjectId = ''
    store.playedTime = 0
    store.songDuration = 0
    store.zanCnt = 0
    store.playSong = null
    store.nextSongs = []
    store.currentSong = null
    store.queue = []
    store.played = []
    store.members = []
    store.memberInfo = ''
    store.messages = []
    store.chatInput = ''
    store.addSongId = ''
    store.record = ''
    store.lastHeartbeatAt = 0
    store.heartbeatErrors = 0
    store.queueAt = 0
    store.playedAt = 0
    store.membersAt = 0
    store.chatAt = 0
    store._detailSongId = ''
    store._chatInFlight = false
    store._membersInFlight = false
    store._membersQueued = false
    store._matchSent = false
    store._playedInFlight = false
    store._readyRoomId = ''
    store.matchStartedAt = 0
    store.sse = 'off'
    store.nimStatus = store.useNim ? 'NIM 已断开' : '未启用'
  }

  async function fetchSongDetail(ctx) {
    const songId = (ctx.playSong && ctx.playSong.songId) || 0
    if (!songId) return
    try {
      const result = await api.call('/song/detail', { ids: String(songId) })
      const songs = result.body.songs || (result.body.data && result.body.data.songs)
      const song = asArray(songs)[0]
      if (!song) return
      if (String((ctx.playSong || {}).songId || '') !== String(songId)) return
      ctx.currentSong = {
        name: song.name || song.title || '',
        artist: asArray(song.ar)
          .map(function (artist) {
            return artist.name
          })
          .join('/'),
        cover: (song.al && song.al.picUrl) || '',
        duration: Number(song.dt) || 0,
      }
    } catch (error) {
      log('warn', '拉取歌曲详情失败: ' + (error && error.message))
    }
  }

  /* ============================================================
   * 本机播放：/song/url/v1 + 与服务端 playedTime 对齐
   * ============================================================ */

  function bindAudio(ctx, audio) {
    if (!audio || audio._ltBound) return
    audio._ltBound = true
    audio.addEventListener('play', function () {
      ctx.audioPaused = false
      ctx.audioAutoplayBlocked = false
    })
    audio.addEventListener('pause', function () {
      ctx.audioPaused = true
      if (audio.playbackRate !== 1) audio.playbackRate = 1
      ctx.audioRate = 1
    })
    audio.addEventListener('ended', function () {
      ctx.audioPaused = true
    })
    audio.addEventListener('error', function () {
      if (!audio.getAttribute('src')) return
      ctx.audioError = '音频加载失败（可能是版权 / 网络 / URL 过期）'
      log('warn', ctx.audioError)
    })
  }

  function getAudioElement(ctx) {
    const audio = document.getElementById('player')
    if (audio) bindAudio(ctx, audio)
    return audio
  }

  async function waitForAudio(ctx) {
    for (let i = 0; i < 20; i++) {
      const audio = getAudioElement(ctx)
      if (audio) return audio
      await new Promise(function (resolve) {
        setTimeout(resolve, 50)
      })
    }
    return null
  }

  /**
   * playedTime 是服务端采样值。收到响应时样本大约已经过去了 latency/2，
   * 之后按真实时间外推；显示和纠偏都用这个“当前服务端进度”。
   */
  function serverProgressNow(ctx) {
    const base = Number(ctx.serverPlayedTime || 0)
    const sampledAt = Number(ctx.serverSampledAt || 0)
    if (!sampledAt) return base
    const duration = Number(ctx.songDuration || ctx.audioDuration || 0)
    let value = base + Math.max(0, Date.now() - sampledAt)
    if (duration > 0) value = Math.min(duration, value)
    return Math.max(0, value)
  }

  function stopAudio(ctx) {
    const audio = getAudioElement(ctx)
    if (audio) {
      try {
        audio.pause()
      } catch (error) {}
      try {
        audio.removeAttribute('src')
        audio.load()
      } catch (error) {}
    }
    ctx._audioSongId = ''
    ctx._audioLoadToken += 1
    ctx._audioRetryAt = 0
    ctx.audioCurrentTime = 0
    ctx.audioDuration = 0
    ctx.audioPaused = true
    ctx.audioReady = false
    ctx.audioLoading = false
    ctx.audioError = ''
    ctx.audioAutoplayBlocked = false
    ctx.audioRate = 1
    ctx.audioDrift = 0
    ctx.serverPlayedTime = 0
    ctx.serverSampledAt = 0
    ctx.serverLatency = 0
    ctx.serverProgress = 0
  }

  async function loadAudio(ctx, songId, seekMs, force) {
    const id = String(songId || '')
    if (!id) return
    const current = getAudioElement(ctx)
    if (!force && ctx._audioSongId === id && current && current.getAttribute('src')) return

    const token = (ctx._audioLoadToken = (ctx._audioLoadToken || 0) + 1)
    ctx._audioSongId = id
    ctx.audioLoading = true
    ctx.audioError = ''
    ctx.audioAutoplayBlocked = false
    try {
      // 这个接口要 os=pc 才是正常码率，不能用默认的 Android 伪装。
      let result = await api.call(
        '/song/url/v1',
        { id: id, level: 'standard', cookie: 'os=pc' },
        { timeout: 15000 },
      )
      if (token !== ctx._audioLoadToken) return
      let item = (result.body.data || [])[0] || {}
      if (!result.ok || !item.url) {
        // 有些环境 xeapi key 不可用，退回老的 /song/url。
        const fallback = await api.call(
          '/song/url',
          { id: id, br: 128000, cookie: 'os=pc' },
          { timeout: 15000 },
        )
        if (token !== ctx._audioLoadToken) return
        const fallbackItem = (fallback.body.data || [])[0] || {}
        if (fallback.ok && fallbackItem.url) {
          result = fallback
          item = fallbackItem
        }
      }
      if (!result.ok || !item.url) {
        throw new Error(
          result.body.msg ||
            result.body.message ||
            '没有可播放地址（可能需要 VIP / 登录）',
        )
      }
      if (String((ctx.playSong || {}).songId || '') !== id) return
      ctx._audioRetryAt = 0

      const audio = await waitForAudio(ctx)
      if (token !== ctx._audioLoadToken) return
      if (!audio) throw new Error('播放器还未挂载')

      let audioUrl = String(item.url || '')
      if (
        window.location.protocol === 'https:' &&
        /^http:\/\//i.test(audioUrl)
      ) {
        audioUrl = audioUrl.replace(/^http:/i, 'https:')
      }
      audio.src = audioUrl
      audio.load()
      let applied = false
      const applySeek = function () {
        if (applied || token !== ctx._audioLoadToken) return
        applied = true
        const duration = Number.isFinite(audio.duration)
          ? audio.duration * 1000
          : 0
        let target = Math.max(0, serverProgressNow(ctx))
        if (!target) target = Math.max(0, Number(seekMs) || 0)
        if (duration > 0) target = Math.min(target, Math.max(0, duration - 1000))
        try {
          audio.currentTime = target / 1000
        } catch (error) {}
        ctx.audioReady = true
        let playing = null
        try {
          playing = audio.play()
        } catch (error) {
          ctx.audioAutoplayBlocked = true
        }
        if (playing && typeof playing.catch === 'function') {
          playing.catch(function () {
            ctx.audioAutoplayBlocked = true
            setMessage('浏览器阻止了自动播放，请点音频控件的播放', 'warn')
          })
        }
      }
      if (audio.readyState >= 1) applySeek()
      else {
        audio.addEventListener('loadedmetadata', applySeek, { once: true })
        audio.addEventListener('canplay', applySeek, { once: true })
      }
    } catch (error) {
      if (token === ctx._audioLoadToken) {
        ctx.audioError = error.message
        ctx._audioRetryAt = Date.now() + 15000
        setMessage('加载音频失败: ' + error.message, 'error')
      }
    } finally {
      if (token === ctx._audioLoadToken) ctx.audioLoading = false
    }
  }

  function alignAudio(ctx) {
    const audio = getAudioElement(ctx)
    if (!audio || !audio.getAttribute('src')) {
      loadAudio(
        ctx,
        ctx.playSong && ctx.playSong.songId,
        serverProgressNow(ctx),
        true,
      )
      return
    }
    try {
      audio.currentTime = serverProgressNow(ctx) / 1000
    } catch (error) {}
    audio.playbackRate = 1
    ctx.audioRate = 1
    ctx.audioDrift = 0
    setMessage('已把本机进度对齐到服务端')
    if (audio.paused) {
      let playing = null
      try {
        playing = audio.play()
      } catch (error) {
        ctx.audioAutoplayBlocked = true
      }
      if (playing && typeof playing.catch === 'function') {
        playing.catch(function () {
          ctx.audioAutoplayBlocked = true
        })
      }
    }
  }

  function updateAudioState(ctx) {
    const audio = getAudioElement(ctx)
    const serverMs = serverProgressNow(ctx)
    ctx.serverProgress = serverMs
    if (!audio) return

    const localMs = Number.isFinite(audio.currentTime)
      ? audio.currentTime * 1000
      : 0
    const mediaDuration =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration * 1000
        : 0
    ctx.audioCurrentTime = localMs
    ctx.audioDuration = mediaDuration || Number(ctx.songDuration || 0)
    ctx.audioPaused = audio.paused
    ctx.audioReady =
      !!audio.getAttribute('src') &&
      (audio.readyState >= 1 || mediaDuration > 0)

    if (!audio.getAttribute('src') || ctx.phase !== 'inRoom' || !serverMs) {
      ctx.audioDrift = 0
      return
    }

    const drift = localMs - serverMs
    ctx.audioDrift = drift

    if (!ctx.audioFollow || audio.paused || audio.readyState < 3 || audio.seeking) {
      if (audio.playbackRate !== 1) audio.playbackRate = 1
      ctx.audioRate = 1
      ctx._followActive = false
      return
    }

    const abs = Math.abs(drift)
    // 用滞回避免在阈值附近 1x / 倍速来回跳：>0.5s 才开始，
    // 已经在校正时直到 <0.15s 才停。
    const FOLLOW_START_MS = 300
    const FOLLOW_STOP_MS = 120
    if (abs > 1000) {
      // 偏差太大，直接 seek；同一个 song 的重复硬 seek 加冷却，避免
      // currentTime/timeupdate 之间互相触发。
      const songKey = String((ctx.playSong && ctx.playSong.songId) || '')
      const now = Date.now()
      if (
        ctx._hardSeekSongId === songKey &&
        now - (ctx._hardSeekAt || 0) < 1200
      ) {
        ctx._followActive = false
        if (audio.playbackRate !== 1) audio.playbackRate = 1
        ctx.audioRate = 1
        return
      }
      ctx._hardSeekSongId = songKey
      ctx._hardSeekAt = now
      try {
        audio.currentTime = serverMs / 1000
      } catch (error) {}
      audio.playbackRate = 1
      ctx.audioRate = 1
      ctx.audioDrift = 0
      ctx.audioCurrentTime = serverMs
      ctx._followActive = false
      ctx._lastFollowRate = 1
      ctx._followLogAt = Date.now()
      log(
        'info',
        '自动跟随: 偏差 ' +
          (drift / 1000).toFixed(1) +
          's，硬 seek 到 ' +
          (serverMs / 1000).toFixed(1) +
          's',
      )
      return
    }

    const wasActive = !!ctx._followActive
    if (!wasActive && abs > FOLLOW_START_MS) {
      ctx._followActive = true
    } else if (wasActive && abs < FOLLOW_STOP_MS) {
      ctx._followActive = false
    }

    if (ctx._followActive) {
      const target = Math.max(0.5, Math.min(2, 1 - drift / 1500))
      const current = Number(audio.playbackRate) || 1
      const step = Math.max(-0.03, Math.min(0.03, target - current))
      let rate = Math.round((current + step) * 100) / 100
      if (Math.abs(rate - 1) < 0.02) rate = 1
      if (Math.abs(rate - current) < 0.005) rate = current
      audio.playbackRate = rate
      ctx.audioRate = rate
      const now = Date.now()
      const lastRate = Number(ctx._lastFollowRate || 1)
      if (
        !wasActive ||
        (Math.abs(rate - lastRate) >= 0.01 &&
          (!ctx._followLogAt || now - ctx._followLogAt >= 3000))
      ) {
        ctx._lastFollowRate = rate
        ctx._followLogAt = now
        log(
          'info',
          '自动跟随: 偏差 ' +
            (drift / 1000).toFixed(1) +
            's，' +
            (wasActive ? '倍速 ' : '开始变速 ') +
            rate.toFixed(3),
        )
      }
    } else {
      if (audio.playbackRate !== 1 || ctx.audioRate !== 1) {
        log(
          'info',
          '自动跟随: 偏差 ' +
            (drift / 1000).toFixed(1) +
            's，恢复 1x',
        )
        ctx._lastFollowRate = 1
        ctx._followLogAt = Date.now()
      }
      if (audio.playbackRate !== 1) audio.playbackRate = 1
      ctx.audioRate = 1
    }
  }

  function clearSongEnd(ctx) {
    if (ctx._songEndTimer) clearTimeout(ctx._songEndTimer)
    ctx._songEndTimer = 0
  }

  function triggerSongEnd(ctx, songId) {
    if (ctx.phase !== 'inRoom') return
    if (ctx._lastSongEndSongId === songId) return
    ctx._lastSongEndSongId = songId
    clearSongEnd(ctx)
    log('info', '歌曲结束 → 心跳 + 同步待播/已播')
    const retryHeartbeat = (attempt) => {
      app.heartbeat(ctx).then(function () {
        if (
          ctx.phase !== 'inRoom' ||
          String((ctx.playSong && ctx.playSong.songId) || '') !== songId
        ) {
          return
        }
        if (attempt < 2) {
          setTimeout(
            () => retryHeartbeat(attempt + 1),
            attempt === 0 ? 700 : 1100,
          )
        }
      })
    }
    retryHeartbeat(0)
    app.refreshQueues(ctx)
    app.refreshStatus(ctx)
  }

  /**
   * 服务端 playedTime 到达 songDuration 时立即同步队列，不等下一次心跳。
   * 每次拿到新的播放样本都会重算并重启，切歌/退房时清掉。
   */
  function scheduleSongEnd(ctx) {
    const songId = String((ctx.playSong && ctx.playSong.songId) || '')
    const duration = Number(ctx.songDuration || 0)
    if (!songId || !duration || ctx.phase !== 'inRoom' || !ctx.roomId) {
      clearSongEnd(ctx)
      return
    }
    const remain = duration - serverProgressNow(ctx)
    if (remain > 10 * 60 * 1000) {
      clearSongEnd(ctx)
      return
    }
    clearSongEnd(ctx)
    const delay = Math.max(250, remain + 250)
    ctx._songEndTimer = setTimeout(function () {
      ctx._songEndTimer = 0
      if (ctx.phase !== 'inRoom') return
      if (String((ctx.playSong && ctx.playSong.songId) || '') !== songId) {
        return
      }
      triggerSongEnd(ctx, songId)
    }, delay)
  }


  app.store = store
  Object.assign(app, {
    api,
    log,
    nextId,
    setMessage,
    copyText,
    copyLog,
    shareLink,
    copyShareLink,
    formatTime,
    asArray,
    songTitle,
    applyPlayInfo,
    applyStatus,
    extractUserSubjectId,
    resetRoomData,
    fetchSongDetail,
    bindAudio,
    getAudioElement,
    waitForAudio,
    serverProgressNow,
    stopAudio,
    loadAudio,
    alignAudio,
    updateAudioState,
    clearSongEnd,
    triggerSongEnd,
    scheduleSongEnd,
  })
})(window)
