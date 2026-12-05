// petite-vue 面板工厂：只依赖 store 和少量格式化函数。
;(function (root) {
  'use strict'
  function createPanels(store, helpers) {
    const formatTime = helpers.formatTime
    const songTitle = helpers.songTitle

  function StatePanel() {
    return {
      get title() {
        return store.phaseTitle
      },
      get hint() {
        return store.phaseHint
      },
      get events() {
        return store.allowedEvents
      },
      get history() {
        return store.transitions.slice(0, 12)
      },
    }
  }

  function LoginPanel() {
    return {
      get mask() {
        return store.cookieMask
      },
      get loggedIn() {
        return store.account.login
      },
    }
  }

  function LobbyPanel() {
    return {
      get visible() {
        return (
          ['idle', 'creating', 'syncing', 'matching', 'acking', 'joining'].indexOf(
            store.phase,
          ) >= 0
        )
      },
      get busy() {
        return ['creating', 'syncing', 'acking', 'joining'].indexOf(store.phase) >= 0
      },
      get matching() {
        return store.phase === 'matching'
      },
      get sseClass() {
        if (store.sse === 'connected') return 'ok'
        if (store.sse === 'error') return 'danger'
        if (store.sse === 'connecting' || store.sse === 'reconnecting') {
          return 'warn'
        }
        return ''
      },
      get queueTip() {
        if (store.phase === 'matching') {
          return '等待 ' + store.waitSeconds + 's / 35s'
        }
        return ''
      },
    }
  }

  function RoomPanel() {
    return {
      get queue() {
        return store.queue
      },
      get played() {
        return store.played
      },
      get members() {
        return store.members
      },
      get messages() {
        return store.messages
      },
      get currentSong() {
        return store.currentSong
      },
      get progressPercent() {
        const duration = Number(store.songDuration || store.audioDuration || 0)
        if (!duration) return 0
        const current = Number(store.serverProgress || store.playedTime || 0)
        return Math.min(100, Math.round((current / duration) * 100))
      },
      get serverTime() {
        return Number(store.serverProgress || store.playedTime || 0)
      },
      get driftText() {
        if (!store.audioReady || !store.serverProgress) return '-'
        const ms = Number(store.audioDrift) || 0
        const sign = ms >= 0 ? '+' : ''
        return sign + (ms / 1000).toFixed(1) + 's'
      },
      get driftClass() {
        if (!store.audioReady) return 'drift-muted'
        const abs = Math.abs(Number(store.audioDrift) || 0)
        if (abs > 2000) return 'drift-danger'
        if (abs > 500) return 'drift-warn'
        return 'drift-ok'
      },
      get audioStatusText() {
        if (store.audioLoading) return '正在加载音频...'
        if (store.audioError) return store.audioError
        if (store.audioAutoplayBlocked) {
          return '浏览器阻止了自动播放，请点音频控件的播放'
        }
        return ''
      },
      get currentRequester() {
        const uid = Number(
          (store.playSong && store.playSong.songRcmdUid) || 0,
        )
        if (!uid) return ''
        const member = store.members.find(function (item) {
          return String(item.uid) === String(uid)
        })
        return member ? member.nickname : 'uid ' + uid
      },
      formatTime: formatTime,
      clock: function (timestamp) {
        if (!timestamp) return '-'
        return new Date(timestamp).toLocaleTimeString('zh-CN', {
          hour12: false,
        })
      },
      songTitle: songTitle,
    }
  }

  function LogPanel() {
    return {
      get apiRows() {
        return store.apiLog
      },
      get eventRows() {
        return store.events.slice(0, 40)
      },
      get sseRows() {
        return store.sseLog
      },
      get nimRows() {
        return store.nimLog
      },
      clock: function (timestamp) {
        return new Date(timestamp).toLocaleTimeString('zh-CN', {
          hour12: false,
        })
      },
      clear() {
        store.apiLog.length = 0
        store.events.length = 0
        store.sseLog.length = 0
        store.nimLog.length = 0
        store.linkHost = ''
      },
    }
  }


    return { StatePanel, LoginPanel, LobbyPanel, RoomPanel, LogPanel }
  }
  root.LTFSM.createPanels = createPanels
})(window)
