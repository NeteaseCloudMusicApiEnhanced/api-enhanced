// 房间内的 HTTP 操作：心跳、状态、队列、成员、聊天、歌曲操作。
;(function (root) {
  'use strict'
  const app = root.LTFSM.demo
  const {
    store,
    api,
    log,
    setMessage,
    asArray,
    applyPlayInfo,
    applyStatus,
    extractUserSubjectId,
  } = app

  /* ============================================================
   * API 操作（房间内）
   * ============================================================ */

  function heartbeatSampleAt(data, clientSentAt, clientReceivedAt, rtt) {
    const sent = Number(data && data.heartbeatRequestSentAt) || 0
    const received = Number(data && data.heartbeatResponseReceivedAt) || 0
    if (!sent || !received || received < sent) {
      return Date.now() - (Number(rtt) || 0) / 2
    }
    const serverMs = received - sent
    const roundTrip =
      Number(rtt) || Math.max(0, clientReceivedAt - clientSentAt)
    const networkMs = Math.max(0, (roundTrip - serverMs) / 2)
    return clientReceivedAt - networkMs - serverMs / 2
  }

  async function heartbeat(ctx) {
    if (!ctx.roomId || ctx._hbInFlight) return
    const roomId = String(ctx.roomId)
    ctx._hbInFlight = true
    const clientSentAt = Date.now()
    try {
      const result = await api.call('/listentogether/multi/match/heartbeat', {
        roomId: roomId,
      })
      const clientReceivedAt = Date.now()
      if (String(ctx.roomId) !== roomId) return
      if (!result.ok) {
        ctx.heartbeatErrors += 1
        if (ctx.heartbeatErrors >= 3) {
          setMessage('心跳连续失败，可点「刷新状态」重试', 'warn')
        }
        return
      }

      const data = result.body.data || {}
      const subjectId = extractUserSubjectId(data)
      if (subjectId) ctx.userSubjectId = subjectId
      ctx.heartbeatErrors = 0
      ctx.lastHeartbeatAt = Date.now()
      if (data.nextAddSongDuration !== undefined) {
        ctx.nextAddSongDuration = Number(data.nextAddSongDuration) || 0
      }

      const previousVersion = ctx.version
      if (data.roomPlaySongInfo) {
        applyPlayInfo(
          data.roomPlaySongInfo,
          result.ms,
          heartbeatSampleAt(data, clientSentAt, clientReceivedAt, result.ms),
        )
      }
      if (data.roomInfoDTO && data.roomInfoDTO.roomClosed) {
        ctx.send('ROOM_CLOSED')
        return
      }
      if (ctx.version !== previousVersion) {
        log(
          'info',
          'version ' + previousVersion + ' → ' + ctx.version + '，同步待播/已播',
        )
        scheduleQueueRefresh(ctx)
      }
      if (!ctx.nimConnected) {
        // NIM 不可用时，心跳就是 HTTP 兜底：每次都触发成员 / 聊天更新。
        // 请求在途时由 in-flight / 队列去重，不额外节流。
        updateUserList(ctx)
        refreshChat(ctx)
      }
    } catch (error) {
      ctx.heartbeatErrors += 1
      log('warn', '心跳异常: ' + (error && error.message))
    } finally {
      ctx._hbInFlight = false
    }
  }

  function scheduleQueueRefresh(ctx) {
    if (ctx._queueTimer) clearTimeout(ctx._queueTimer)
    ctx._queueTimer = setTimeout(function () {
      ctx._queueTimer = 0
      if (ctx.phase === 'inRoom') refreshQueues(ctx)
    }, 300)
  }

  async function refreshStatus(ctx) {
    if (!ctx.roomId || ctx._statusInFlight) return
    const roomId = String(ctx.roomId)
    ctx._statusInFlight = true
    try {
      const result = await api.call('/listentogether/multi/match/status/get')
      if (String(ctx.roomId) !== roomId) return
      if (!result.ok) return
      const data = result.body.data
      const dto =
        data &&
        data.multiLtRoomSnapshot &&
        data.multiLtRoomSnapshot.multiRoomInfoDTO
      if (!dto || !dto.roomId) {
        if (ctx.phase === 'inRoom') ctx.send('ROOM_CLOSED')
        return
      }
      const previousVersion = ctx.version
      applyStatus(data, result.ms)
      if (ctx.version !== previousVersion) {
        log(
          'info',
          'version ' + previousVersion + ' → ' + ctx.version + '，同步待播/已播',
        )
        scheduleQueueRefresh(ctx)
      }
    } catch (error) {
      log('warn', '刷新状态失败: ' + (error && error.message))
    } finally {
      ctx._statusInFlight = false
    }
  }

  async function refreshQueue(ctx) {
    if (!ctx.roomId) return
    const roomId = String(ctx.roomId)
    try {
      const allRows = []
      const seenRows = new Set()
      const seenCursors = new Set()
      let cursor = ''
      let more = true
      while (more) {
        const page = { size: 50 }
        if (cursor) page.cursor = cursor
        const result = await api.call(
          '/listentogether/multi/match/wait/song/list',
          {
            roomId: roomId,
            page: JSON.stringify(page),
          },
        )
        if (String(ctx.roomId) !== roomId) return
        if (!result.ok) return
        const data = result.body.data || {}
        if (Array.isArray(data.roomTagList)) {
          ctx.roomTags = data.roomTagList.map(String).filter(Boolean)
        }
        for (const row of asArray(data.songLists)) {
          const info = row.songInfo || {}
          const key = String(info.bizId || info.resourceId || '')
          if (seenRows.has(key)) continue
          seenRows.add(key)
          allRows.push(row)
        }
        const p = data.page || {}
        more = p.more === true
        const next = p.cursor || ''
        if (!more || !next || seenCursors.has(next)) break
        seenCursors.add(next)
        cursor = next
      }

      const playingBizId = String(
        (ctx.playSong && ctx.playSong.songBizId) || '',
      )
      ctx.queue = allRows
        .filter(function (row) {
          const info = row.songInfo || {}
          return String(info.bizId || '') !== playingBizId
        })
        .map(function (row, index) {
          const info = row.songInfo || {}
          return {
            index: index + 1,
            songId: info.resourceId || 0,
            bizId: String(info.bizId || ''),
            title: info.title || '未知歌曲',
            artist: asArray(info.artistName).join('/'),
            cover: info.coverUrl || '',
            upCnt: Number(info.upCnt) || 0,
            rcmdUid: row.rcmdUid || 0,
            nickname: row.nickname || '',
          }
        })
      ctx.queueAt = Date.now()
    } catch (error) {
      log('warn', '拉取队列失败: ' + (error && error.message))
    }
  }

  async function refreshPlayed(ctx) {
    if (!ctx.roomId) return
    if (ctx._playedInFlight) return
    ctx._playedInFlight = true
    const roomId = String(ctx.roomId)
    try {
      const result = await api.call(
        '/listentogether/multi/match/played/song/list',
        {
          roomId: roomId,
          sort: 2,
          size: 50,
        },
      )
      if (String(ctx.roomId) !== roomId) return
      if (!result.ok) return
      const data = result.body.data || {}
      if (Array.isArray(data.roomTagList) && data.roomTagList.length) {
        ctx.roomTags = data.roomTagList.map(String).filter(Boolean)
      }
      ctx.played = asArray(data.songLists).map(function (row, index) {
        const info = row.songInfo || {}
        return {
          index: index + 1,
          songId: info.resourceId || 0,
          bizId: String(info.bizId || ''),
          title: info.title || '未知歌曲',
          artist: asArray(info.artistName).join('/'),
          cover: info.coverUrl || '',
          upCnt: Number(info.upCnt) || 0,
          zanCnt: Number(info.zanCnt ?? row.zanCnt) || 0,
          rcmdUid: row.rcmdUid || 0,
          nickname: row.nickname || '',
          status: Number(row.status) || 0,
          playEnd: Number(row.playEnd) || 0,
        }
      })
      ctx.played.sort(function (a, b) {
        return (Number(b.playEnd) || 0) - (Number(a.playEnd) || 0)
      })
      ctx.playedAt = Date.now()
    } catch (error) {
      log('warn', '拉取已播队列失败: ' + (error && error.message))
    } finally {
      ctx._playedInFlight = false
    }
  }

  function prependPlayed(ctx, song) {
    if (!song) return
    const info = song.songInfo || song
    const songId = Number(info.resourceId || info.songId || 0)
    if (!songId) return
    const bizId = String(info.bizId || song.bizId || songId)
    if (
      ctx.played.some(function (row) {
        return String(row.bizId) === bizId && Number(row.songId) === songId
      })
    ) {
      return
    }
    ctx.played.unshift({
      index: 1,
      songId: songId,
      bizId: bizId,
      title: info.title || info.name || '未知歌曲',
      artist: asArray(info.artistName).join('/') || info.artist || '',
      cover: info.coverUrl || info.cover || '',
      upCnt: 0,
      zanCnt: Number(info.zanCnt ?? song.zanCnt) || 0,
      rcmdUid: info.songRcmdUid || song.songRcmdUid || 0,
      nickname: '',
      status: 0,
      playEnd: Date.now(),
    })
    ctx.played.sort(function (a, b) {
      return (Number(b.playEnd) || 0) - (Number(a.playEnd) || 0)
    })
    ctx.played.forEach(function (row, index) {
      row.index = index + 1
    })
    ctx.playedAt = Date.now()
  }

  function refreshQueues(ctx) {
    refreshQueue(ctx)
    refreshPlayed(ctx)
  }

  function updateUserList(ctx) {
    if (!ctx.roomId) return Promise.resolve()
    if (ctx._membersInFlight) {
      ctx._membersQueued = true
      return Promise.resolve()
    }
    return refreshMembers(ctx)
  }

  async function refreshMembers(ctx) {
    if (!ctx.roomId) return
    if (ctx._membersInFlight) {
      ctx._membersQueued = true
      return
    }
    ctx._membersInFlight = true
    const roomId = String(ctx.roomId)
    try {
      const result = await api.call(
        '/listentogether/multi/match/room/user/list',
        { roomId: roomId },
      )
      if (String(ctx.roomId) !== roomId) return
      if (!result.ok) return
      const data = result.body.data || {}
      ctx.members = asArray(data.multiLtRoomUserDTOList).map(function (user) {
        return {
          uid: String(user.userId || user.uid || ''),
          nickname: user.nickname || '听友',
          avatar: user.avatarUrl || user.avatar || '',
          rcmdSongCount: Number(user.rcmdSongCount) || 0,
          likeCount: Number(user.likeCount) || 0,
          follow: !!user.follow,
          leave: !!user.leave,
        }
      })
      if (typeof window.LTFSM.fetchPendants === 'function') {
        try {
          const pendants = await window.LTFSM.fetchPendants(
            ctx.members.map(function (member) {
              return member.uid
            }),
          )
          ctx.members = ctx.members.map(function (member) {
            return {
              ...member,
              pendant: pendants.get(member.uid) || null,
            }
          })
        } catch (error) {}
      }
      if (Number(data.totalUserNum) > 0) {
        ctx.onlineNums = Number(data.totalUserNum)
      }
      ctx.membersAt = Date.now()
    } catch (error) {
      log('debug', '完整成员列表加载失败: ' + (error && error.message))
    } finally {
      ctx._membersInFlight = false
      if (ctx._membersQueued) {
        ctx._membersQueued = false
        refreshMembers(ctx)
      }
    }
  }

  async function refreshChat(ctx) {
    if (!ctx.roomId) return
    if (ctx._chatInFlight) return
    ctx._chatInFlight = true
    const roomId = String(ctx.roomId)
    const path = ctx.specialOperate
      ? '/listentogether/multi/special/msg/history'
      : '/listentogether/multi/match/msg/history'
    try {
      const result = await api.call(path, {
        roomId: roomId,
        direction: 0,
        size: 30,
      })
      if (String(ctx.roomId) !== roomId) return
      if (!result.ok) return
      const data = result.body.data || {}
      const myUid = String(ctx.account.userId || '')
      ctx.messages = asArray(data.records)
        .filter(function (item) {
          const only = item.onlyCanSeeUserIds
          if (!Array.isArray(only) || !only.length) return true
          return only.map(String).indexOf(myUid) >= 0
        })
        .map(function (item, index) {
          const body = item.imChatRoomMsgBody || item.msgBody || {}
          let serverExt = item.serverExt || {}
          if (typeof serverExt === 'string') {
            try {
              serverExt = JSON.parse(serverExt)
            } catch (error) {
              serverExt = {}
            }
          }
          let emoji =
            item.emoji ||
            item.clientExt?.emoji ||
            serverExt.emoji ||
            body.emoji ||
            null
          if (typeof emoji === 'string') {
            try {
              emoji = JSON.parse(emoji)
            } catch (error) {
              emoji = null
            }
          }
          const emojiUrl =
            emoji && (emoji.emojiAnimUrl || emoji.emojiImgUrl)
              ? String(emoji.emojiAnimUrl || emoji.emojiImgUrl).replace(
                  /^http:\/\//i,
                  'https://',
                )
              : ''
          const avatarUrl = String(
            item.avatarUrl || serverExt.avatarUrl || '',
          ).replace(/^http:\/\//i, 'https://')
          const sendUid = item.sendUid || serverExt.userId || 0
          const isSystem =
            Number(item.msgType) === 1 ||
            item.isSystem === true ||
            !sendUid
          return {
            id: String(
              serverExt.msgId ||
                serverExt.serverSeq ||
                item.sendTime ||
                'idx-' + index,
            ),
            sendUid: sendUid,
            nickname:
              item.nickname || serverExt.nickname || (isSystem ? '系统' : '听友'),
            text:
              body.mainStateText ||
              body.text ||
              body.msg ||
              item.text ||
              item.mainStateText ||
              '',
            avatarUrl: avatarUrl,
            emoji: emoji,
            emojiUrl: emojiUrl,
            isSystem: isSystem,
            sendTime: Number(item.sendTime) || 0,
          }
        })
        .filter(function (message) {
          return !!(message.text || message.emojiUrl)
        })
        .sort(function (a, b) {
          return a.sendTime - b.sendTime
        })
      ctx.chatAt = Date.now()
    } catch (error) {
      log('warn', '拉取聊天失败: ' + (error && error.message))
    } finally {
      ctx._chatInFlight = false
    }
  }

  async function sendChat(ctx) {
    const text = String(ctx.chatInput || '').trim()
    if (!text) return
    if (!ctx.chatRoomId) {
      setMessage('房间没有 chatRoomId，暂不能发消息', 'warn')
      return
    }
    try {
      const result = await api.call('/listentogether/multi/chat/send', {
        roomId: ctx.roomId,
        chatRoomId: ctx.chatRoomId,
        text: text,
      })
      if (!result.ok) {
        setMessage(
          '发送失败: ' + (result.body.msg || result.body.message || '未知错误'),
          'error',
        )
        return false
      }
      ctx.chatInput = ''
      setMessage('消息已发送')
      setTimeout(function () {
        if (ctx.roomId) refreshChat(ctx)
      }, 400)
      setTimeout(function () {
        if (ctx.roomId) refreshChat(ctx)
      }, 1500)
      return true
    } catch (error) {
      setMessage('发送异常: ' + (error && error.message), 'error')
      return false
    }
  }


  async function sendSticker(ctx, sticker) {
    if (!sticker || !ctx.chatRoomId || ctx.chatSending) return false
    const emoji = {
      emojiId: sticker.emojiId,
      emojiGroupId: sticker.emojiGroupId,
      emojiName: sticker.name || '表情',
      emojiImgUrl: sticker.url,
      width: sticker.width || 300,
      height: sticker.height || 300,
      format: sticker.format || 'jpg',
    }
    ctx.chatSending = true
    try {
      const result = await api.call('/listentogether/multi/chat/send', {
        roomId: ctx.roomId,
        chatRoomId: ctx.chatRoomId,
        text: `[${emoji.emojiName}]`,
        emoji,
      })
      if (!result.ok || result.body.code !== 200) {
        setMessage('表情发送失败: ' + (result.body.msg || result.body.message || '未知错误'), 'error')
        return false
      }
      setMessage('表情已发送')
      setTimeout(function () {
        if (ctx.roomId) refreshChat(ctx)
      }, 400)
      return true
    } catch (error) {
      setMessage('表情发送异常: ' + (error && error.message), 'error')
      return false
    } finally {
      ctx.chatSending = false
    }
  }

  async function loadInviteCandidates(ctx) {
    if (!ctx.roomId || ctx.inviteLoading) return
    ctx.inviteLoading = true
    ctx.inviteError = ''
    try {
      const result = await api.call('/listentogether/mutual/follows/get/v2', {
        roomId: ctx.roomId,
        songId: (ctx.playSong && ctx.playSong.songId) || '',
      })
      if (!result.ok) {
        ctx.inviteError =
          '读取邀请候选失败: ' +
          (result.body.msg || result.body.message || '未知错误')
        return
      }
      const data = result.body.data || {}
      const seen = new Set()
      const users = []
      for (const entry of asArray(data.mutualFollowLists)) {
        const user = entry.userInfo || entry.user || entry
        const uid = String(user.userId || entry.userId || '')
        if (!uid || seen.has(uid)) continue
        seen.add(uid)
        users.push({
          uid,
          nickname: user.nickname || entry.nickname || `UID ${uid}`,
          avatar: String(user.avatarUrl || entry.avatarUrl || '').replace(
            /^http:\/\//i,
            'https://',
          ),
          online: entry.online === true || user.online === true,
          inRoom: entry.inRoom === true || user.inRoom === true,
          reason: Array.isArray(entry.recommendReasons)
            ? entry.recommendReasons.filter((x) => x && x !== '在线' && x !== '离线').join(' · ')
            : entry.description || '',
        })
      }
      ctx.inviteUsers = users.sort((a, b) => Number(b.online) - Number(a.online))
      if (typeof window.LTFSM.fetchPendants === 'function') {
        try {
          const pendants = await window.LTFSM.fetchPendants(
            users.map(function (user) {
              return user.uid
            }),
          )
          ctx.inviteUsers = ctx.inviteUsers.map(function (user) {
            return {
              ...user,
              pendant: pendants.get(user.uid) || null,
            }
          })
        } catch (error) {}
      }
      if (!users.length) ctx.inviteError = '没有可邀请的互关好友'
    } catch (error) {
      ctx.inviteError = '读取邀请候选异常: ' + (error && error.message)
    } finally {
      ctx.inviteLoading = false
    }
  }

  async function inviteUser(ctx, user) {
    if (!ctx.roomId || !user || !user.uid) return
    try {
      const result = await api.call('/listentogether/multi/invite', {
        roomId: ctx.roomId,
        invitedUids: String(user.uid),
      })
      if (!result.ok || result.body.code !== 200) {
        setMessage(
          '邀请失败: ' +
            (result.body.msg || result.body.message || '未知错误'),
          'error',
        )
        return
      }
      setMessage(`已邀请 ${user.nickname}`)
    } catch (error) {
      setMessage('邀请异常: ' + (error && error.message), 'error')
    }
  }

  async function operateSong(ctx, operate, row) {
    if (ctx.phase !== 'inRoom' || !ctx.roomId) return

    const playSong = ctx.playSong || {}
    let songId = 0
    let bizId = 0
    if (operate === 1) {
      songId = Number(ctx.addSongId)
      if (!songId) {
        setMessage('请输入要添加的 songId', 'warn')
        return
      }
    } else if (operate === 4) {
      // 切歌也要带当前歌曲的 songId + bizId，不能传 0。
      songId = Number(playSong.songId) || 0
      bizId = Number(playSong.songBizId) || 0
      if (!songId || !bizId) {
        setMessage('切歌缺少当前歌曲 songId / bizId，请先刷新状态', 'warn')
        return
      }
    } else if (operate === 3 || operate === 5) {
      songId = Number(playSong.songId) || 0
      bizId = Number(playSong.songBizId) || 0
      if (!songId || !bizId) {
        setMessage('当前歌曲缺少 songId / bizId，请先刷新状态', 'warn')
        return
      }
    } else if (operate === 2 || operate === 7) {
      if (!row) {
        setMessage('请选择队列中的歌曲', 'warn')
        return
      }
      songId = Number(row.songId) || 0
      bizId = Number(row.bizId) || 0
      if (!songId || !bizId) {
        setMessage('队列歌曲缺少 songId / bizId，请先刷新队列', 'warn')
        return
      }
    } else {
      setMessage('不支持的歌曲操作: ' + operate, 'warn')
      return
    }

    const path = ctx.specialOperate
      ? '/listentogether/multi/special/song/operate'
      : '/listentogether/multi/match/song/operate'

    try {
      // 推歌（operate=1）不需要 bizId；其他操作都要带。
      const payload = {
        roomId: ctx.roomId,
        songId: songId,
        operate: operate,
      }
      if (operate !== 1) payload.bizId = bizId
      const result = await api.call(path, payload)
      if (!result.ok) {
        setMessage(
          '操作失败: ' + (result.body.msg || result.body.message || '未知错误'),
          'error',
        )
        return
      }
      const data = result.body.data || {}
      if (data.result === false) {
        setMessage('操作失败: ' + (data.failedMsg || '无权限或歌曲不存在'), 'warn')
        return
      }
      if (data.roomSongInfo) applyPlayInfo(data.roomSongInfo, result.ms)
      if (operate === 1) ctx.addSongId = ''
      setMessage(data.failedMsg || '操作成功')
      heartbeat(ctx)
      if (operate === 1 || operate === 2 || operate === 7) {
        setTimeout(function () {
          if (ctx.phase === 'inRoom') refreshQueue(ctx)
        }, 500)
      }
    } catch (error) {
      setMessage('操作异常: ' + (error && error.message), 'error')
    }
  }

  async function loadMemberInfo(ctx, uid) {
    try {
      const result = await api.call(
        '/listentogether/multi/match/room/user/info',
        {
          roomId: ctx.roomId,
          userId: uid,
          page: JSON.stringify({ size: 10 }),
        },
      )
      if (!result.ok) {
        setMessage('成员详情加载失败', 'warn')
        return
      }
      const data = result.body.data || {}
      const user = data.multiLtRoomUserDTO || {}
      const songs = asArray(data.songInfoVo && data.songInfoVo.songLists)
      ctx.memberInfo =
        (user.nickname || '听友') +
        ' / uid ' +
        uid +
        '\n推荐 ' +
        (user.rcmdSongCount || 0) +
        ' 首，获赞 ' +
        (user.likeCount || 0) +
        '\n\n' +
        songs
          .map(function (row) {
            const info = row.songInfo || {}
            return (
              (row.status === 0 ? '[待播] ' : '[已播] ') +
              (info.title || info.resourceId) +
              ' - ' +
              asArray(info.artistName).join('/')
            )
          })
          .join('\n')
    } catch (error) {
      setMessage('成员详情异常: ' + (error && error.message), 'error')
    }
  }

  async function loadRecord(ctx) {
    try {
      if (!ctx.userSubjectId) await heartbeat(ctx)
      if (!ctx.userSubjectId) {
        setMessage('缺少 userSubjectId，先刷新状态 / 立即心跳再试', 'warn')
        return
      }
      const result = await api.call('/listentogether/multi/record', {
        roomId: ctx.roomId,
        userSubjectId: ctx.userSubjectId,
      })
      if (!result.ok) {
        setMessage('听歌记录加载失败', 'warn')
        return
      }
      ctx.record = JSON.stringify(result.body.data || {}, null, 2)
    } catch (error) {
      setMessage('听歌记录异常: ' + (error && error.message), 'error')
    }
  }


  Object.assign(app, {
    heartbeat,
    scheduleQueueRefresh,
    refreshStatus,
    refreshQueue,
    refreshPlayed,
    refreshQueues,
    prependPlayed,
    updateUserList,
    refreshMembers,
    refreshChat,
    sendChat,
    sendSticker,
    loadInviteCandidates,
    inviteUser,
    operateSong,
    loadMemberInfo,
    loadRecord,
  })
})(window)
