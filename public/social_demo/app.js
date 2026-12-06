const {
  defineSocialComponents,
  DOUDUO_TEXT_EMOJI,
  EMOJI_TEXT_EMOJI,
  fetchPendants,
  normalizeComment,
  normalizeSticker,
  copyText,
} = window.SocialUI || {}

if (!window.SocialUI) {
  throw new Error('social-browser.js 未加载')
}

defineSocialComponents()

const songInput = document.getElementById('song-id')
const loadButton = document.getElementById('load-comments')
const statusEl = document.getElementById('status')
const countEl = document.getElementById('comment-count')
const commentsEl = document.getElementById('comments')
const composer = document.getElementById('composer')
const platformSelect = document.getElementById('pendant-platform')
const loadMoreButton = document.getElementById('load-more')
const sortButtons = [...document.querySelectorAll('[data-sort]')]
const resourceTypeSelect = document.getElementById('resource-type')
const loadSentinel = document.getElementById('load-sentinel')
const shareInput = document.getElementById('share-link')
const parseShareButton = document.getElementById('parse-share')
const replyBanner = document.getElementById('reply-banner')
const replyBannerText = document.getElementById('reply-banner-text')
const cancelReplyButton = document.getElementById('cancel-reply')

let songId = Number(songInput.value) || 186016
let resourceType = Number(resourceTypeSelect.value) || 0
let emojiMap = Object.create(null)
let pendantPlatform = 'pc'
let sortType = 2
let pageNo = 0
let cursor = ''
let hasMore = false
let seenIds = new Set()
let loadingComments = false
let replyTarget = null
let currentUserId = ''

const RESOURCE_LABELS = {
  0: '歌曲',
  1: 'MV',
  2: '歌单',
  3: '专辑',
  4: '电台节目',
  5: '视频',
  6: '动态',
  7: '电台',
}

function setStatus(text, error = false) {
  statusEl.textContent = text || ''
  statusEl.classList.toggle('error', error)
}

async function getJson(url, options) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
  })
  const json = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(json.message || `HTTP ${response.status}`)
  }
  return json
}

function parseNeteaseShare(text) {
  const raw = String(text || '').trim()
  if (!raw) return null
  const urlText = raw.match(/https?:\/\/[^\s"'<>]+/i)?.[0]
  if (!urlText) return null
  let url
  try {
    url = new URL(urlText)
  } catch (error) {
    return null
  }
  const hash = url.hash || ''
  const hashQuery = new URLSearchParams(hash.split('?')[1] || '')
  const path = `${url.pathname}${hash}`.toLowerCase()
  const getParam = (...keys) => {
    for (const key of keys) {
      const value = url.searchParams.get(key) || hashQuery.get(key)
      if (value && /^\d+$/.test(value)) return value
    }
    return ''
  }
  let type = null
  if (/\/song(?:\/|$|\?)/.test(path)) type = 0
  else if (/\/album(?:\/|$|\?)/.test(path)) type = 3
  else if (/\/playlist(?:\/|$|\?)/.test(path) || /toplist/.test(path))
    type = 2
  else if (/\/mv(?:\/|$|\?)/.test(path)) type = 1
  else if (/\/video(?:\/|$|\?)/.test(path)) type = 5
  else if (/\/program(?:\/|$|\?)/.test(path)) type = 4
  else if (/\/djradio(?:\/|$|\?)/.test(path) || /\/radio(?:\/|$|\?)/.test(path))
    type = 7
  else if (/\/event(?:\/|$|\?)/.test(path) || /\/dynamic(?:\/|$|\?)/.test(path))
    type = 6
  if (type === null) return null
  let id = getParam(
    'id',
    'songid',
    'albumId',
    'playlistId',
    'mvId',
    'programId',
    'radioId',
    'eventId',
  )
  if (!id) {
    const match = path.match(
      /\/(?:song|album|playlist|mv|video|program|djradio|radio|event)\/(\d+)/,
    )
    if (match) id = match[1]
  }
  if (!id) return null
  return { type, id }
}

function applyShareLink() {
  const parsed = parseNeteaseShare(shareInput.value)
  if (!parsed) {
    setStatus(
      '没有识别出资源。请粘贴完整分享链接（短链请先打开复制原链接）',
      true,
    )
    return
  }
  resourceTypeSelect.value = String(parsed.type)
  songInput.value = parsed.id
  setStatus(`识别为 ${RESOURCE_LABELS[parsed.type]}，ID ${parsed.id}`)
  loadComments(true)
}

function setReplyTarget(comment) {
  if (!comment?.id) return
  replyTarget = comment
  if (replyBannerText) {
    replyBannerText.textContent = `回复 @${comment.nickname || '听友'}：${comment.content.slice(0, 30)}`
  }
  if (replyBanner) replyBanner.hidden = false
  composer.setAttribute('placeholder', `回复 @${comment.nickname || '听友'}…`)
  composer.focusInput()
}

function clearReplyTarget() {
  replyTarget = null
  if (replyBanner) replyBanner.hidden = true
  if (replyBannerText) replyBannerText.textContent = ''
  composer.setAttribute('placeholder', '写条评论…')
}

async function deleteComment(host, comment) {
  if (!host || !comment?.id || host._deleteBusy) return
  if (!window.confirm('删除这条评论？')) return
  host._deleteBusy = true
  try {
    const params = new URLSearchParams({
      type: String(resourceType),
      id: String(songId),
      cid: comment.id,
    })
    const json = await getJson(`/comment/delete?${params.toString()}`, {
      method: 'POST',
    })
    if (json.code !== 200) throw new Error(json.message || '删除失败')
    setStatus('评论已删除')
    await loadComments(true)
  } catch (error) {
    host._deleteBusy = false
    setStatus('删除失败：' + (error.message || error), true)
  }
}

async function toggleCommentLike(host, comment) {
  if (!host || !comment?.id || host._likeBusy) return
  host._likeBusy = true
  const previous = comment
  const nextLiked = !comment.liked
  const next = {
    ...comment,
    liked: nextLiked,
    likedCount: Math.max(
      0,
      Number(comment.likedCount) + (nextLiked ? 1 : -1),
    ),
  }
  host.comment = next
  try {
    const params = new URLSearchParams({
      type: String(resourceType),
      id: String(songId),
      cid: comment.id,
      t: nextLiked ? '1' : '0',
    })
    if (resourceType === 6 && comment.threadId) {
      params.set('threadId', comment.threadId)
    }
    const json = await getJson(`/comment/like?${params.toString()}`, {
      method: 'POST',
    })
    if (json.code !== 200) throw new Error(json.message || '点赞失败')
  } catch (error) {
    host.comment = previous
    setStatus('点赞失败：' + (error.message || error), true)
  } finally {
    host._likeBusy = false
  }
}

function renderComment(raw) {
  const comment = normalizeComment(raw)
  if (!comment || !comment.content) return null
  const el = document.createElement('social-comment')
  el.emojiMap = emojiMap
  el.pendantPlatform = pendantPlatform
  el.canDelete =
    !!currentUserId && String(comment.userId) === String(currentUserId)
  el.comment = comment
  return el
}

function createCommentThread(raw, nested = false) {
  const comment = normalizeComment(raw)
  const el = renderComment(raw)
  if (!comment || !el) return null
  if (nested) el.setAttribute('compact', '')
  const wrap = document.createElement('div')
  wrap.className = nested ? 'comment-thread__reply' : 'comment-thread'
  wrap.appendChild(el)
  const childrenBox = document.createElement('div')
  childrenBox.className = 'comment-thread__children'
  wrap.appendChild(childrenBox)
  if (!nested && comment.replyCount > 0) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'reply-toggle'
    button.textContent = `展开 ${comment.replyCount} 条回复`
    const box = document.createElement('div')
    box.className = 'comment-thread__replies'
    box.hidden = true
    let loaded = false
    button.addEventListener('click', async () => {
      if (loaded) {
        box.hidden = !box.hidden
        button.textContent = box.hidden
          ? `展开 ${comment.replyCount} 条回复`
          : `收起 ${comment.replyCount} 条回复`
        return
      }
      loaded = true
      button.disabled = true
      button.textContent = '加载回复…'
      try {
        const params = new URLSearchParams({
          parentCommentId: comment.id,
          type: String(resourceType),
          id: String(songId),
          limit: '20',
          offset: '0',
        })
        const json = await getJson(`/comment/floor?${params.toString()}`)
        const rows = json.data?.comments || []
        const threads = []
        const byId = new Map()
        for (const row of rows) {
          const thread = createCommentThread(row, true)
          if (!thread) continue
          const parent = thread.comment.parentId
          threads.push({ thread, parent })
          byId.set(thread.comment.id, thread)
        }
        for (const { thread, parent } of threads) {
          if (parent && parent !== comment.id && byId.has(parent)) {
            byId.get(parent).childrenBox.appendChild(thread.wrap)
          } else {
            box.appendChild(thread.wrap)
          }
        }
        const count = threads.length
        button.textContent = count
          ? `收起 ${count} 条回复`
          : '暂无回复'
        button.disabled = false
        box.hidden = false
      } catch (error) {
        loaded = false
        button.disabled = false
        button.textContent = `加载失败，点击重试`
      }
    })
    wrap.appendChild(button)
    wrap.appendChild(box)
  }
  return { wrap, comment, el, childrenBox }
}

async function loadComments(reset = true) {
  if (loadingComments) return
  if (reset) {
    clearReplyTarget()
    songId = Number(songInput.value) || 0
    resourceType = Number(resourceTypeSelect.value) || 0
    if (!songId) {
      setStatus('请输入资源 ID', true)
      return
    }
    pageNo = 0
    cursor = ''
    hasMore = false
    seenIds = new Set()
    commentsEl.textContent = ''
    countEl.textContent = ''
  }
  if (pageNo > 0 && !hasMore) return
  loadingComments = true
  pageNo += 1
  loadButton.disabled = true
  if (loadMoreButton) loadMoreButton.disabled = true
  setStatus(
    pageNo === 1
      ? sortType === 3
        ? '正在读取最新评论…'
        : '正在读取热门评论…'
      : '正在加载更多…',
  )
  try {
    const params = new URLSearchParams({
      type: String(resourceType),
      id: String(songId),
      sortType: String(sortType),
      pageSize: '20',
      pageNo: String(pageNo),
    })
    if (sortType === 3 && pageNo > 1 && cursor) {
      params.set('cursor', cursor)
    }
    const json = await getJson(`/comment/new?${params.toString()}`)
    if (json.code !== 200) throw new Error(json.message || '读取失败')
    const data = json.data || {}
    const rows = Array.isArray(data.comments) ? data.comments : []
    const targets = []
    let rendered = 0
    for (const row of rows) {
      const thread = createCommentThread(row)
      if (!thread) continue
      const { comment, el, wrap } = thread
      const key =
        comment.id || `${comment.userId}:${comment.time}:${comment.content}`
      if (seenIds.has(key)) continue
      seenIds.add(key)
      cursor = String(comment.time || cursor)
      commentsEl.appendChild(wrap)
      if (comment.userId) targets.push({ el, uid: comment.userId })
      rendered += 1
    }
    if (targets.length) {
      fetchPendants(targets.map((item) => item.uid))
        .then((pendants) => {
          targets.forEach(({ el, uid }) => {
            const pendant = pendants.get(uid)
            if (pendant) el.pendant = pendant
          })
        })
        .catch(() => {})
    }
    hasMore =
      typeof data.hasMore === 'boolean' ? data.hasMore : rows.length >= 20
    const total = Number(data.totalCount) || 0
    countEl.textContent = total ? `共 ${total} 条` : `${seenIds.size} 条`
    setStatus(
      rendered
        ? `第 ${pageNo} 页，当前 ${seenIds.size} 条；[表情名] 由 social-comment 渲染`
        : '没有更多评论了',
    )
  } catch (error) {
    setStatus('评论读取失败：' + (error.message || error), true)
    if (pageNo > 0) pageNo -= 1
  } finally {
    loadingComments = false
    loadButton.disabled = false
    if (loadMoreButton) {
      loadMoreButton.disabled = false
      loadMoreButton.hidden = !hasMore
    }
    queueAutoLoad()
  }
}

function queueAutoLoad() {
  if (!hasMore || loadingComments || !loadSentinel) return
  if (
    loadSentinel.getBoundingClientRect().top <
    window.innerHeight + 320
  ) {
    setTimeout(() => loadComments(false), 0)
  }
}

async function loadEmojiCatalog() {
  const dynamicGroups = []
  try {
    const json = await getJson(
      '/social/emoji/bff/home/groups?scene=comment',
    )
    const categories = json?.data?.emojiGroups || []
    for (const category of categories) {
      try {
        const detail = await getJson(
          `/social/emoji/bff/home/detail?groupId=${encodeURIComponent(
            category.id,
          )}&type=0&scene=comment`,
        )
        const emojis = (detail?.data?.emojis || [])
          .map((raw) => normalizeSticker(raw))
          .filter(Boolean)
        if (!emojis.length) continue
        const iconRaw = category.tabIconId || category.showIconId
        const icon = iconRaw
          ? normalizeSticker({
              emojiName: category.name,
              picId: iconRaw,
              format: 'jpg',
            })?.url
          : ''
        dynamicGroups.push({
          name: category.name || '表情',
          icon: icon || '',
          emojis,
        })
      } catch (error) {}
    }
  } catch (error) {}
  if (!dynamicGroups.length) {
    setStatus('动态表情分组需要登录；本地 emoji / 多多西西仍可用')
  }
  const doudou = {
    name: '多多西西',
    icon: '/social/duoduo/dxemoji.png',
    emojis: Object.entries(DOUDUO_TEXT_EMOJI).map(([name, url]) => ({
      emojiName: name,
      emojiImgUrl: url,
    })),
  }
  const textGroup = {
    name: 'emoji',
    icon: '/social/duoduo/emoji.png',
    emojis: Object.entries(EMOJI_TEXT_EMOJI).map(([name, url]) => ({
      emojiName: name,
      emojiImgUrl: url,
    })),
  }
  Object.entries(DOUDUO_TEXT_EMOJI).forEach(([name, url]) => {
    emojiMap[name] = { name, url }
  })
  Object.entries(EMOJI_TEXT_EMOJI).forEach(([name, url]) => {
    emojiMap[name] = { name, url }
  })
  dynamicGroups.forEach((group) => {
    group.emojis.forEach((emoji) => {
      emojiMap[emoji.name] = emoji
    })
  })
  composer.emojiGroups = [textGroup, doudou, ...dynamicGroups]
  composer.emojiMap = emojiMap
  commentsEl.querySelectorAll('social-comment').forEach((el) => {
    el.emojiMap = emojiMap
  })
}

async function searchUsers(keyword) {
  const query = String(keyword || '').trim()
  if (!query) return []
  const json = await getJson(
    `/search?keywords=${encodeURIComponent(query)}&type=1002&limit=8`,
  )
  const result = json.result || json.data?.result || json.data || {}
  const rows =
    result.userprofiles ||
    result.userProfiles ||
    result.users ||
    result.userList ||
    []
  return rows
    .map((user) => ({
      userId: String(user.userId || user.id || ''),
      nickname: String(user.nickname || user.userName || '听友'),
      avatarUrl: String(user.avatarUrl || user.avatar || ''),
    }))
    .filter((user) => user.nickname)
}

async function submitComment(text) {
  if (!text.trim()) return
  composer.disabled = true
  const target = replyTarget
  setStatus(target ? '正在发送回复…' : '正在发送评论…')
  try {
    const params = new URLSearchParams({
      type: String(resourceType),
      id: String(songId),
      content: text,
    })
    if (target) params.set('cid', target.id)
    const json = await getJson(
      `${target ? '/comment/reply' : '/comment/add'}?${params.toString()}`,
      { method: 'POST' },
    )
    if (json.code !== 200) throw new Error(json.message || '发送失败')
    composer.value = ''
    if (target) clearReplyTarget()
    setStatus(target ? '回复已发送' : '评论已发送')
    await loadComments(true)
  } catch (error) {
    setStatus((target ? '回复失败：' : '发送失败：') + (error.message || error), true)
  } finally {
    composer.disabled = false
  }
}

composer.searchUsers = searchUsers
composer.addEventListener('social-submit', (event) => {
  submitComment(event.detail.text)
})
commentsEl.addEventListener('social-comment-like', (event) => {
  toggleCommentLike(event.target, event.detail?.comment)
})
commentsEl.addEventListener('social-comment-reply', (event) => {
  if (event.detail?.comment) setReplyTarget(event.detail.comment)
})
commentsEl.addEventListener('social-comment-delete', (event) => {
  deleteComment(event.target, event.detail?.comment)
})
commentsEl.addEventListener('social-comment-copy', async (event) => {
  const ok = await copyText(event.detail?.text)
  setStatus(ok ? '评论已复制' : '复制失败，请长按手动复制', !ok)
  if (ok && navigator.vibrate) navigator.vibrate(12)
})
cancelReplyButton.addEventListener('click', clearReplyTarget)
loadButton.addEventListener('click', () => loadComments(true))
loadMoreButton?.addEventListener('click', () => loadComments(false))
sortButtons.forEach((button) => {
  button.addEventListener('click', () => {
    sortType = Number(button.dataset.sort) || 2
    sortButtons.forEach((item) => {
      item.classList.toggle('is-active', item === button)
    })
    loadComments(true)
  })
})
platformSelect.addEventListener('change', () => {
  pendantPlatform = platformSelect.value
  commentsEl.querySelectorAll('social-comment').forEach((el) => {
    el.pendantPlatform = pendantPlatform
  })
})
songInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') loadComments()
})
resourceTypeSelect.addEventListener('change', () => loadComments(true))
parseShareButton.addEventListener('click', applyShareLink)
shareInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    applyShareLink()
  }
})

if (loadSentinel && 'IntersectionObserver' in window) {
  const loadObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        loadComments(false)
      }
    },
    { rootMargin: '320px 0px' },
  )
  loadObserver.observe(loadSentinel)
}

async function loadCurrentUser() {
  try {
    const json = await getJson('/login/status')
    currentUserId = String(json.data?.profile?.userId || '')
  } catch (error) {}
}

async function boot() {
  await loadCurrentUser()
  await loadEmojiCatalog().catch(() => {})
  await loadComments()
}

boot()
