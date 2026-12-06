/* 自动生成：node scripts/build-social-browser.js */
;(function () {
  'use strict'
/**
 * 极简 MD5 + 网易云 picId → CDN URL。
 * 输入只有数字字符串，不处理大文件；图片 ID 必须保持字符串。
 */

const SHIFT = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4,
  11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6,
  10, 15, 21,
]

const K = Array.from({ length: 64 }, (_, i) =>
  Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0,
)

function rotl(value, bits) {
  return ((value << bits) | (value >>> (32 - bits))) >>> 0
}

function md5(text) {
  const bytes = new TextEncoder().encode(String(text))
  const bitLength = bytes.length * 8
  const total = (((bytes.length + 8) >>> 6) + 1) * 64
  const buffer = new Uint8Array(total)
  buffer.set(bytes)
  buffer[bytes.length] = 0x80
  const view = new DataView(buffer.buffer)
  view.setUint32(total - 8, bitLength >>> 0, true)
  view.setUint32(total - 4, Math.floor(bitLength / 0x100000000), true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  for (let offset = 0; offset < total; offset += 64) {
    const M = new Uint32Array(16)
    for (let i = 0; i < 16; i++)
      M[i] = view.getUint32(offset + i * 4, true)

    let A = a0
    let B = b0
    let C = c0
    let D = d0
    for (let i = 0; i < 64; i++) {
      let F
      let g
      if (i < 16) {
        F = (B & C) | (~B & D)
        g = i
      } else if (i < 32) {
        F = (D & B) | (~D & C)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        F = B ^ C ^ D
        g = (3 * i + 5) % 16
      } else {
        F = C ^ (B | ~D)
        g = (7 * i) % 16
      }
      F = (F + A + K[i] + M[g]) >>> 0
      A = D
      D = C
      C = B
      B = (B + rotl(F, SHIFT[i])) >>> 0
    }
    a0 = (a0 + A) >>> 0
    b0 = (b0 + B) >>> 0
    c0 = (c0 + C) >>> 0
    d0 = (d0 + D) >>> 0
  }

  const words = [a0, b0, c0, d0]
  let out = ''
  for (const word of words) {
    for (let i = 0; i < 4; i++)
      out += ((word >>> (i * 8)) & 0xff).toString(16).padStart(2, '0')
  }
  return out
}

function picIdToUrl(picId, format = 'jpg', size = 100) {
  const id = String(picId || '').trim()
  if (!/^\d+$/.test(id)) return ''
  const magic = '3go8&$8*3*3h0k(2)2'
  let xored = ''
  for (let i = 0; i < id.length; i++) {
    xored += String.fromCharCode(
      id.charCodeAt(i) ^ magic.charCodeAt(i % magic.length),
    )
  }
  const hash = md5(xored)
  let binary = ''
  for (let i = 0; i < hash.length; i += 2) {
    binary += String.fromCharCode(parseInt(hash.slice(i, i + 2), 16))
  }
  const encoded = btoa(binary).replace(/\//g, '_').replace(/\+/g, '-')
  const ext = /^(jpg|jpeg|png|gif|webp)$/i.test(format)
    ? format.toLowerCase()
    : 'jpg'
  return `https://p3.music.126.net/${encoded}/${id}.${ext}?param=${size}y-1`
}


// Generated from @music/social-rn-chat/src/emoji-panel/data/CommonEmojis.ts in the APK sourcemap.
// 评论文字表情是独立 emojiId，统一由 pic-id.js 转官方 CDN。
const EMOJI_EMOJI_IDS = [
  {
    "name": "大笑",
    "id": "109951163626288227"
  },
  {
    "name": "可爱",
    "id": "109951163626292590"
  },
  {
    "name": "憨笑",
    "id": "109951163626287772"
  },
  {
    "name": "色",
    "id": "109951163626282488"
  },
  {
    "name": "亲亲",
    "id": "109951163626285344"
  },
  {
    "name": "惊恐",
    "id": "109951163626283490"
  },
  {
    "name": "流泪",
    "id": "109951163626284414"
  },
  {
    "name": "亲",
    "id": "109951163626290631"
  },
  {
    "name": "呆",
    "id": "109951163626287355"
  },
  {
    "name": "哀伤",
    "id": "109951163626285834"
  },
  {
    "name": "呲牙",
    "id": "109951163626292580"
  },
  {
    "name": "吐舌",
    "id": "109951163626283909"
  },
  {
    "name": "撇嘴",
    "id": "109951163626290628"
  },
  {
    "name": "怒",
    "id": "109951163626282485"
  },
  {
    "name": "奸笑",
    "id": "109951163626294536"
  },
  {
    "name": "汗",
    "id": "109951163626295545"
  },
  {
    "name": "痛苦",
    "id": "109951163626281966"
  },
  {
    "name": "惶恐",
    "id": "109951163626285341"
  },
  {
    "name": "生病",
    "id": "109951163626293558"
  },
  {
    "name": "口罩",
    "id": "109951163626288731"
  },
  {
    "name": "大哭",
    "id": "109951163626286820"
  },
  {
    "name": "晕",
    "id": "109951163626293560"
  },
  {
    "name": "发怒",
    "id": "109951163626288724"
  },
  {
    "name": "开心",
    "id": "109951163626291598"
  },
  {
    "name": "鬼脸",
    "id": "109951163626291602"
  },
  {
    "name": "皱眉",
    "id": "109951163626281977"
  },
  {
    "name": "流感",
    "id": "109951163626284872"
  },
  {
    "name": "爱心",
    "id": "109951163626286814"
  },
  {
    "name": "心碎",
    "id": "109951163626285338"
  },
  {
    "name": "钟情",
    "id": "109951163626295031"
  },
  {
    "name": "星星",
    "id": "109951163626284864"
  },
  {
    "name": "生气",
    "id": "109951163626290124"
  },
  {
    "name": "便便",
    "id": "109951163626287776"
  },
  {
    "name": "强",
    "id": "109951163626289189"
  },
  {
    "name": "弱",
    "id": "109951163626289199"
  },
  {
    "name": "拜",
    "id": "109951163626288212"
  },
  {
    "name": "牵手",
    "id": "109951163626289693"
  },
  {
    "name": "跳舞",
    "id": "109951163626292089"
  },
  {
    "name": "禁止",
    "id": "109951163626293561"
  },
  {
    "name": "这边",
    "id": "109951163626291590"
  },
  {
    "name": "爱意",
    "id": "109951163626292575"
  },
  {
    "name": "示爱",
    "id": "109951163626284417"
  },
  {
    "name": "嘴唇",
    "id": "109951163626283914"
  },
  {
    "name": "狗",
    "id": "109951163626291126"
  },
  {
    "name": "猫",
    "id": "109951163626283916"
  },
  {
    "name": "猪",
    "id": "109951163626294532"
  },
  {
    "name": "兔子",
    "id": "109951163626290633"
  },
  {
    "name": "小鸡",
    "id": "109951163626294542"
  },
  {
    "name": "公鸡",
    "id": "109951163626294064"
  },
  {
    "name": "幽灵",
    "id": "109951163626294055"
  },
  {
    "name": "圣诞",
    "id": "109951163626287360"
  },
  {
    "name": "外星",
    "id": "109951163626285830"
  },
  {
    "name": "钻石",
    "id": "109951163626295544"
  },
  {
    "name": "礼物",
    "id": "109951163626289683"
  },
  {
    "name": "男孩",
    "id": "109951163626290620"
  },
  {
    "name": "女孩",
    "id": "109951163626294052"
  },
  {
    "name": "蛋糕",
    "id": "109951163626292081"
  },
  {
    "name": "18",
    "id": "109951163626287765"
  },
  {
    "name": "圈",
    "id": "109951163626290623"
  },
  {
    "name": "叉",
    "id": "109951163626286350"
  }
]

const DOUDUO_EMOJI_IDS = [
  {
    "name": "多多大笑",
    "id": "109951163626285326"
  },
  {
    "name": "多多耍酷",
    "id": "109951163626286808"
  },
  {
    "name": "多多比耶",
    "id": "109951163626291112"
  },
  {
    "name": "多多大哭",
    "id": "109951163626288209"
  },
  {
    "name": "多多瞌睡",
    "id": "109951163626285332"
  },
  {
    "name": "多多难过",
    "id": "109951163626282475"
  },
  {
    "name": "多多笑哭",
    "id": "109951163626295026"
  },
  {
    "name": "多多可怜",
    "id": "109951163626289680"
  },
  {
    "name": "多多无语",
    "id": "109951163626291589"
  },
  {
    "name": "多多捂脸",
    "id": "109951163626287335"
  },
  {
    "name": "多多亲吻",
    "id": "109951163626285824"
  },
  {
    "name": "多多调皮",
    "id": "109951163626288207"
  },
  {
    "name": "西西心动",
    "id": "109951163626284860"
  },
  {
    "name": "西西发怒",
    "id": "109951163626291586"
  },
  {
    "name": "西西惊讶",
    "id": "109951163626290613"
  },
  {
    "name": "西西奸笑",
    "id": "109951163626285329"
  },
  {
    "name": "西西晕了",
    "id": "109951163626294527"
  },
  {
    "name": "西西机智",
    "id": "109951163626295022"
  },
  {
    "name": "西西惊吓",
    "id": "109951163626292571"
  },
  {
    "name": "西西流汗",
    "id": "109951163626281959"
  },
  {
    "name": "西西呕吐",
    "id": "109951163626287760"
  },
  {
    "name": "西西再见",
    "id": "109951163626290116"
  },
  {
    "name": "西西疑问",
    "id": "109951163626285827"
  }
]


const DOUDUO_ID_LIST = DOUDUO_EMOJI_IDS
const EMOJI_ID_LIST = EMOJI_EMOJI_IDS

const EMOJI_RE = /\[([^\[\]]{1,32})\]/g

function normalizeSticker(raw) {
  if (!raw) return null
  const item = raw.emoji || raw.sticker || raw
  const name = String(item.emojiName || item.name || '表情').trim() || '表情'
  let url = String(
    item.emojiImgUrl ||
      item.emojiAnimUrl ||
      item.imgUrl ||
      item.url ||
      '',
  ).trim()
  if (!url && item.picId) {
    url = picIdToUrl(item.picId, item.format || 'jpg', 100)
  }
  if (url.startsWith('//')) url = 'https:' + url
  if (!/^https?:\/\//i.test(url) && !url.startsWith('/')) return null
  return {
    emojiId: String(item.emojiId || item.id || ''),
    emojiGroupId: String(item.emojiGroupId || item.groupId || ''),
    name,
    url,
    width: Number(item.width) || 0,
    height: Number(item.height) || 0,
    format: String(item.format || ''),
  }
}

const EMOJI_FALLBACK = {
  大笑: '😄',
  可爱: '😊',
  憨笑: '😁',
  色: '😍',
  亲亲: '😘',
  亲: '😚',
  惊恐: '😱',
  流泪: '😭',
  呆: '😳',
  哀伤: '😔',
  呲牙: '😁',
  吐舌: '😛',
  撇嘴: '😒',
  怒: '😠',
  奸笑: '😏',
  汗: '😅',
  痛苦: '😣',
  惶恐: '😨',
  生病: '😷',
  口罩: '😷',
  大哭: '😭',
  晕: '😵',
  发怒: '😡',
  开心: '😆',
  鬼脸: '😜',
  皱眉: '😟',
  流感: '🤒',
  爱心: '❤️',
  心碎: '💔',
  钟情: '😍',
  星星: '⭐',
  生气: '😤',
  便便: '💩',
  强: '👍',
  弱: '👎',
  拜: '🙏',
  牵手: '🤝',
  跳舞: '💃',
  禁止: '🚫',
  这边: '👉',
  爱意: '💕',
  示爱: '😘',
  嘴唇: '👄',
  狗: '🐶',
  猫: '🐱',
  猪: '🐷',
  兔子: '🐰',
  小鸡: '🐤',
  公鸡: '🐓',
  幽灵: '👻',
  圣诞: '🎅',
  外星: '👽',
  钻石: '💎',
  礼物: '🎁',
  男孩: '👦',
  女孩: '👧',
  蛋糕: '🎂',
  圈: '⭕',
  叉: '❌',
}

// 多多/西西是网易云自己的吉祥物，APK 的「多多西西」文字表情组使用
// @music/social-rn-chat 的本地表情表（EmojiUtils/CommonEmojis），下面是
// 从 APK sourcemap 反查到的 emojiId → 官方 CDN 图，不是 4001 大贴纸。
const buildEmojiMap = (list) =>
  Object.fromEntries(
    list.map(({ name, id }) => [name, picIdToUrl(id, 'jpg', 100)]),
  )

const DOUDUO_TEXT_EMOJI = buildEmojiMap(DOUDUO_ID_LIST)
const EMOJI_TEXT_EMOJI = buildEmojiMap(EMOJI_ID_LIST)

function normalizeEmojiMap(source) {
  const map = Object.create(null)
  if (!source) return map
  if (Array.isArray(source)) {
    source.forEach((item) => {
      const emoji = normalizeSticker(item)
      if (emoji) map[emoji.name] = emoji
    })
    return map
  }
  if (source instanceof Map) {
    source.forEach((value, key) => {
      const emoji = normalizeSticker(value)
      if (emoji) map[String(key)] = emoji
    })
    return map
  }
  Object.keys(source).forEach((key) => {
    const emoji = normalizeSticker(source[key])
    if (emoji) map[key] = emoji
  })
  return map
}

function renderEmojiText(text, emojiMap) {
  const fragment = document.createDocumentFragment()
  const value = String(text || '')
  const map = normalizeEmojiMap(emojiMap)
  let last = 0
  let match
  EMOJI_RE.lastIndex = 0
  while ((match = EMOJI_RE.exec(value))) {
    if (match.index > last) {
      fragment.appendChild(document.createTextNode(value.slice(last, match.index)))
    }
    const emoji = map[match[1]]
    if (emoji) {
      const img = document.createElement('img')
      img.className = 'social-emoji-inline'
      img.src = emoji.url
      img.alt = `[${emoji.name}]`
      img.title = `[${emoji.name}]`
      img.loading = 'lazy'
      fragment.appendChild(img)
    } else if (DOUDUO_TEXT_EMOJI[match[1]]) {
      const img = document.createElement('img')
      img.className = 'social-emoji-inline social-doudou-inline'
      img.src = DOUDUO_TEXT_EMOJI[match[1]]
      img.alt = `[${match[1]}]`
      img.title = match[1]
      fragment.appendChild(img)
    } else if (EMOJI_FALLBACK[match[1]]) {
      fragment.appendChild(
        document.createTextNode(EMOJI_FALLBACK[match[1]]),
      )
    } else {
      fragment.appendChild(document.createTextNode(match[0]))
    }
    last = match.index + match[0].length
  }
  if (last < value.length) {
    fragment.appendChild(document.createTextNode(value.slice(last)))
  }
  return fragment
}



function normalizePendant(raw) {
  if (!raw) return null
  const https = (value) =>
    String(value || '').trim().replace(/^http:\/\//i, 'https://')
  const image = https(
    raw.imagePCUrl ||
      raw.image ||
      raw.imageAndroid ||
      raw.imageIos ||
      raw.loopImagePCUrl ||
      '',
  )
  if (!/^https?:\/\//i.test(image)) return null
  return {
    id: String(raw.id || ''),
    name: String(raw.name || '头像框'),
    image,
    imagePc: https(raw.imagePCUrl),
    imageAndroid: https(raw.imageAndroid),
    imageIos: https(raw.imageIos),
    loopImage: https(raw.loopImagePCUrl),
  }
}

function pickPendantImage(pendant, platform = 'pc') {
  if (!pendant) return ''
  if (platform === 'android') return pendant.imageAndroid || pendant.image
  if (platform === 'ios') return pendant.imageIos || pendant.image
  return pendant.imagePc || pendant.image
}

// 网易云旧版 / APK 内置表情在评论里常以 [名称] 出现，图片目录没有时
// 回退到 Unicode。名称取自 webplayer 的 emoji 映射表（webplayer 自己用
// emoji_<id>.png，同一批名称）。
const pendantCache = new Map()
let pendantCacheAt = 0
const PENDANT_TTL = 10 * 60 * 1000

async function fetchPendants(uids) {
  const list = [...new Set((uids || []).map(String).filter(Boolean))]
  const result = new Map()
  if (!list.length) return result
  if (Date.now() - pendantCacheAt > PENDANT_TTL) pendantCache.clear()
  const missing = []
  list.forEach((uid) => {
    if (pendantCache.has(uid)) result.set(uid, pendantCache.get(uid))
    else missing.push(uid)
  })
  for (let i = 0; i < missing.length; i += 100) {
    const batch = missing.slice(i, i + 100)
    try {
      const response = await fetch(
        `/pendant/app/user/batch/get?userIds=${encodeURIComponent(
          batch.join(','),
        )}`,
        { credentials: 'same-origin' },
      )
      if (!response.ok) continue
      const json = await response.json()
      if (json?.code !== 200 || !json.data) continue
      for (const [uid, raw] of Object.entries(json.data)) {
        const pendant = normalizePendant(raw)
        pendantCache.set(uid, pendant)
        if (pendant) result.set(uid, pendant)
      }
    } catch (e) {
      // 头像框失败不影响评论本身。
    }
  }
  pendantCacheAt = Date.now()
  return result
}


const AVATAR_STYLE = `
  [hidden] { display: none !important; }
  :host {
    --social-avatar-size: 60px;
    display: inline-block;
    width: var(--social-avatar-size);
    height: var(--social-avatar-size);
    flex: 0 0 auto;
    vertical-align: middle;
  }
  * { box-sizing: border-box; }
  .wrap {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
  }
  .avatar {
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(var(--social-avatar-size) * 2 / 3);
    height: calc(var(--social-avatar-size) * 2 / 3);
    transform: translate(-50%, -50%);
    border-radius: 50%;
    object-fit: cover;
    background: var(--colorBlack12, rgba(0, 0, 0, .12));
    box-shadow: 0 0 1px 1px var(--colorBlack11, rgba(0, 0, 0, .11));
  }
  .fallback {
    position: absolute;
    left: 50%;
    top: 50%;
    display: grid;
    width: calc(var(--social-avatar-size) * 2 / 3);
    height: calc(var(--social-avatar-size) * 2 / 3);
    transform: translate(-50%, -50%);
    place-items: center;
    border-radius: 50%;
    background: var(--social-avatar-fallback-bg, rgba(127, 127, 127, .14));
    color: var(--muted, #93a0b8);
    font: 600 12px/1 system-ui, sans-serif;
  }
  .pendant {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    object-fit: contain;
  }
  .user-type {
    position: absolute;
    right: 0;
    bottom: 0;
    display: block;
    width: 20%;
    height: 20%;
    overflow: hidden;
    border-radius: 50%;
    pointer-events: none;
  }
  .user-type img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`

class SocialAvatar extends HTMLElement {
  static get observedAttributes() {
    return ['src', 'name', 'size', 'user-type']
  }

  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this._pendant = null
    this._platform = 'pc'
    this._userType = ''
    this.shadowRoot.innerHTML = `
      <style>${AVATAR_STYLE}</style>
      <span class="wrap">
        <img class="avatar" alt="" hidden />
        <span class="fallback" hidden></span>
        <span class="pendant-wrap">
          <img class="pendant" alt="" hidden />
        </span>
        <span class="user-type" hidden>
          <img alt="" />
        </span>
      </span>
    `
  }

  connectedCallback() {
    this.render()
  }

  attributeChangedCallback() {
    this.render()
  }

  set src(value) {
    this.setAttribute('src', String(value || ''))
  }

  get src() {
    return this.getAttribute('src') || ''
  }

  set name(value) {
    this.setAttribute('name', String(value || ''))
  }

  get name() {
    return this.getAttribute('name') || ''
  }

  set pendant(value) {
    this._pendant = normalizePendant(value)
    this.render()
  }

  get pendant() {
    return this._pendant
  }

  set pendantPlatform(value) {
    this._platform = ['pc', 'android', 'ios'].includes(value) ? value : 'pc'
    this.render()
  }

  set userType(value) {
    this._userType =
      typeof value === 'string' ? value : value?.icon || value?.url || ''
    this.render()
  }

  get userType() {
    return this._userType
  }

  render() {
    if (!this.shadowRoot) return
    const avatar = this.shadowRoot.querySelector('.avatar')
    const fallback = this.shadowRoot.querySelector('.fallback')
    const pendant = this.shadowRoot.querySelector('.pendant')
    const userType = this.shadowRoot.querySelector('.user-type')
    const userTypeImg = userType.querySelector('img')
    const size = Number(this.getAttribute('size')) || 0
    if (size > 0) this.style.setProperty('--social-avatar-size', `${size}px`)
    avatar.onerror = () => {
      avatar.hidden = true
      fallback.hidden = false
      fallback.textContent = (this.name || '?').slice(0, 1)
    }
    if (this.src) {
      avatar.hidden = false
      fallback.hidden = true
      avatar.src = this.src
      avatar.alt = this.name
    } else {
      avatar.hidden = true
      fallback.hidden = false
      fallback.textContent = (this.name || '?').slice(0, 1)
    }
    if (this._pendant) {
      this.setAttribute('frame', '')
      pendant.hidden = true
      pendant.src = pickPendantImage(this._pendant, this._platform)
      pendant.alt = this._pendant.name
      pendant.onload = () => {
        pendant.hidden = false
      }
      pendant.onerror = () => {
        pendant.hidden = true
      }
    } else {
      this.removeAttribute('frame')
      pendant.hidden = true
      pendant.removeAttribute('src')
    }
    const typeIcon = this._userType || this.getAttribute('user-type') || ''
    if (typeIcon) {
      userType.hidden = false
      userTypeImg.src = String(typeIcon).replace(/^http:\/\//i, 'https://')
    } else {
      userType.hidden = true
      userTypeImg.removeAttribute('src')
    }
  }
}


function normalizeComment(raw) {
  if (!raw) return null
  const user = raw.user || raw.userInfo || {}
  const beReplied = Array.isArray(raw.beReplied) ? raw.beReplied[0] : null
  return {
    id: String(raw.commentId || raw.id || ''),
    threadId: String(raw.threadId || raw.threadIdStr || ''),
    parentId: String(raw.parentCommentId || raw.parentId || ''),
    content: String(raw.content || raw.text || ''),
    time: Number(raw.time || raw.createTime || 0),
    likedCount: Number(raw.likedCount || raw.likeCount || 0) || 0,
    liked: raw.liked === true,
    replyCount: Number(raw.replyCount || 0) || 0,
    nickname: String(user.nickname || raw.nickname || '听友'),
    userId: String(user.userId || raw.userId || ''),
    avatarUrl: String(user.avatarUrl || raw.avatarUrl || ''),
    beReplied: beReplied
      ? {
          nickname: String(
            (beReplied.user && beReplied.user.nickname) || '听友',
          ),
          content: String(beReplied.content || ''),
        }
      : null,
  }
}

const COMMENT_STYLE = `
  :host {
    --social-fg: var(--text, #e9edf6);
    --social-muted: var(--muted, #93a0b8);
    --social-line: var(--line, rgba(255, 255, 255, .1));
    --social-surface: var(--panel, rgba(255, 255, 255, .04));
    --social-accent: var(--accent, #ff5a7a);
    display: block;
    color: var(--social-fg);
    font: 13px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  * { box-sizing: border-box; }
  .card {
    display: flex;
    gap: 10px;
    padding: 11px 12px;
    border: 1px solid var(--social-line);
    border-radius: 12px;
    background: var(--social-surface);
  }
  :host([compact]) .card {
    gap: 8px;
    padding: 7px 9px;
    border-color: transparent;
    background: transparent;
  }
  :host([compact]) .avatar-wrap {
    width: 40px;
    height: 40px;
    --social-avatar-size: 40px;
  }
  .avatar-wrap {
    position: relative;
    display: block;
    width: var(--social-avatar-size, 60px);
    height: var(--social-avatar-size, 60px);
    flex: 0 0 auto;
  }
  .avatar {
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(var(--social-avatar-size, 60px) * 2 / 3);
    height: calc(var(--social-avatar-size, 60px) * 2 / 3);
    border-radius: 50%;
    object-fit: cover;
    transform: translate(-50%, -50%);
    background: var(--colorBlack12, rgba(0, 0, 0, .12));
    box-shadow: 0 0 1px 1px var(--colorBlack11, rgba(0, 0, 0, .11));
  }
  .fallback {
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(var(--social-avatar-size, 60px) * 2 / 3);
    height: calc(var(--social-avatar-size, 60px) * 2 / 3);
    display: grid;
    place-items: center;
    transform: translate(-50%, -50%);
    color: var(--social-muted);
    font-weight: 700;
  }
  .pendant {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
  }
  .body { min-width: 0; flex: 1; }
  .head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }
  .name {
    overflow: hidden;
    color: var(--social-muted);
    font-size: 11.5px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .time {
    margin-left: auto;
    color: var(--social-muted);
    font-size: 10.5px;
    white-space: nowrap;
  }
  .content {
    margin-top: 3px;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
  .quote {
    margin-top: 5px;
    padding: 5px 7px;
    border-left: 2px solid var(--social-line);
    color: var(--social-muted);
    font-size: 11.5px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .quote b { color: var(--social-fg); font-weight: 500; }
  .social-emoji-inline {
    display: inline-block;
    width: auto;
    height: 20px;
    margin: 0 1px;
    padding: 1px;
    object-fit: contain;
    vertical-align: -4px;
  }
  .meta {
    display: flex;
    gap: 14px;
    margin-top: 5px;
    color: var(--social-muted);
    font-size: 10.5px;
  }
  .meta button {
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .meta button:hover { color: var(--social-fg); }
  .meta .liked { color: var(--social-accent); }
  .meta .copy { color: var(--social-muted); }
  .meta .delete { margin-left: auto; }
  .meta .delete:hover { color: var(--social-accent); }
`

class SocialComment extends HTMLElement {
  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this._comment = null
    this._emojiMap = {}
    this._pendant = null
    this._pendantPlatform = 'pc'
    this._canDelete = false
    this.shadowRoot.innerHTML = `
      <style>${COMMENT_STYLE}</style>
      <div class="card" part="card">
        <span class="avatar-wrap" part="avatar-wrap">
          <img class="avatar" part="avatar" alt="" hidden />
          <span class="avatar fallback" part="avatar-fallback" hidden></span>
          <img class="pendant" part="pendant" alt="" hidden />
        </span>
        <div class="body">
          <div class="head">
            <span class="name" part="name"></span>
            <time class="time" part="time"></time>
          </div>
          <div class="content" part="content"></div>
          <div class="quote" part="quote" hidden></div>
          <div class="meta" part="meta">
            <button class="like" part="like" type="button"></button>
            <button class="reply" part="reply" type="button"></button>
            <button class="copy" part="copy" type="button" title="复制评论">复制</button>
            <button class="delete" part="delete" type="button" hidden>删除</button>
          </div>
        </div>
      </div>
    `
    this.shadowRoot.querySelector('.like').addEventListener('click', () => {
      if (!this._comment) return
      this.dispatchEvent(
        new CustomEvent('social-comment-like', {
          bubbles: true,
          composed: true,
          detail: { comment: this._comment },
        }),
      )
    })
    this.shadowRoot.querySelector('.reply').addEventListener('click', () => {
      if (!this._comment) return
      this.dispatchEvent(
        new CustomEvent('social-comment-reply', {
          bubbles: true,
          composed: true,
          detail: { comment: this._comment },
        }),
      )
    })
    this.shadowRoot.querySelector('.copy').addEventListener('click', () => {
      this.copy()
    })
    this._bindLongPress()
    this.shadowRoot.querySelector('.delete').addEventListener('click', () => {
      if (!this._comment || !this._canDelete) return
      this.dispatchEvent(
        new CustomEvent('social-comment-delete', {
          bubbles: true,
          composed: true,
          detail: { comment: this._comment },
        }),
      )
    })
  }

  copy() {
    if (!this._comment?.content) return
    this.dispatchEvent(
      new CustomEvent('social-comment-copy', {
        bubbles: true,
        composed: true,
        detail: {
          comment: this._comment,
          text: this._comment.content,
        },
      }),
    )
  }

  _bindLongPress() {
    const target = this.shadowRoot.querySelector('.content')
    let timer = 0
    let x = 0
    let y = 0
    let fired = false
    const clear = () => {
      if (timer) clearTimeout(timer)
      timer = 0
    }
    target.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') return
      x = event.clientX
      y = event.clientY
      fired = false
      clear()
      timer = setTimeout(() => {
        fired = true
        this.copy()
      }, 520)
    })
    target.addEventListener('pointermove', (event) => {
      if (!timer) return
      if (Math.abs(event.clientX - x) > 10 || Math.abs(event.clientY - y) > 10) {
        clear()
      }
    })
    target.addEventListener('pointerup', clear)
    target.addEventListener('pointercancel', clear)
    target.addEventListener('pointerleave', clear)
    target.addEventListener('contextmenu', (event) => {
      if (fired) event.preventDefault()
    })
  }

  set comment(value) {
    this._comment = normalizeComment(value)
    this.render()
  }

  get comment() {
    return this._comment
  }

  set emojiMap(value) {
    this._emojiMap = value || {}
    this.render()
  }

  get emojiMap() {
    return this._emojiMap
  }

  set pendant(value) {
    this._pendant = normalizePendant(value)
    this.render()
  }

  get pendant() {
    return this._pendant
  }

  set canDelete(value) {
    this._canDelete = !!value
    this.render()
  }

  get canDelete() {
    return this._canDelete
  }

  set pendantPlatform(value) {
    this._pendantPlatform = ['pc', 'android', 'ios'].includes(value)
      ? value
      : 'pc'
    this.render()
  }

  get pendantPlatform() {
    return this._pendantPlatform
  }

  connectedCallback() {
    this.render()
  }

  render() {
    if (!this.shadowRoot) return
    const comment = this._comment
    const root = this.shadowRoot
    const avatar = root.querySelector('.avatar')
    const fallback = root.querySelector('.fallback')
    const pendant = root.querySelector('.pendant')
    const content = root.querySelector('.content')
    const quote = root.querySelector('.quote')
    if (!comment) {
      root.querySelector('.card').hidden = true
      return
    }
    root.querySelector('.card').hidden = false
    root.querySelector('.name').textContent = comment.nickname
    root.querySelector('.time').textContent = formatCommentTime(comment.time)
    root.querySelector('.like').textContent = `赞 ${comment.likedCount}`
    root.querySelector('.like').classList.toggle('liked', comment.liked)
    root.querySelector('.reply').textContent = '回复'
    root.querySelector('.delete').hidden = !this._canDelete
    if (comment.avatarUrl) {
      avatar.hidden = false
      fallback.hidden = true
      avatar.src = comment.avatarUrl
      avatar.alt = comment.nickname
    } else {
      avatar.hidden = true
      fallback.hidden = false
      fallback.textContent = comment.nickname.slice(0, 1)
    }
    if (this._pendant) {
      pendant.hidden = true
      pendant.src = pickPendantImage(this._pendant, this._pendantPlatform)
      pendant.alt = this._pendant.name
      pendant.onload = () => {
        pendant.hidden = false
      }
      pendant.onerror = () => {
        pendant.hidden = true
      }
    } else {
      pendant.hidden = true
      pendant.removeAttribute('src')
      pendant.onload = null
      pendant.onerror = null
    }
    content.textContent = ''
    content.appendChild(renderEmojiText(comment.content, this._emojiMap))
    if (comment.beReplied) {
      quote.hidden = false
      quote.textContent = ''
      const name = document.createElement('b')
      name.textContent = comment.beReplied.nickname + '：'
      quote.appendChild(name)
      quote.appendChild(
        renderEmojiText(comment.beReplied.content, this._emojiMap),
      )
    } else {
      quote.hidden = true
    }
  }
}

const STICKER_STYLE = `
  :host {
    --social-line: var(--line, rgba(255, 255, 255, .1));
    display: inline-flex;
  }
  * { box-sizing: border-box; }
  button {
    display: grid;
    place-items: center;
    width: var(--social-sticker-size, 44px);
    height: var(--social-sticker-size, 44px);
    padding: 3px;
    border: 1px solid transparent;
    border-radius: 9px;
    background: transparent;
    cursor: pointer;
  }
  button:hover, button:focus-visible {
    border-color: var(--social-line);
    background: rgba(255, 255, 255, .06);
    outline: none;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
`

class SocialSticker extends HTMLElement {
  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this._sticker = null
    this.shadowRoot.innerHTML = `
      <style>${STICKER_STYLE}</style>
      <button part="button" type="button">
        <img part="image" alt="" hidden />
      </button>
    `
    this.shadowRoot
      .querySelector('button')
      .addEventListener('click', () => {
        if (!this._sticker) return
        this.dispatchEvent(
          new CustomEvent('social-sticker-select', {
            bubbles: true,
            composed: true,
            detail: { sticker: this._sticker },
          }),
        )
      })
  }

  set sticker(value) {
    this._sticker = normalizeSticker(value)
    this.render()
  }

  get sticker() {
    return this._sticker
  }

  connectedCallback() {
    this.render()
  }

  render() {
    if (!this.shadowRoot) return
    const image = this.shadowRoot.querySelector('img')
    if (!this._sticker) {
      image.hidden = true
      this.shadowRoot.querySelector('button').title = ''
      return
    }
    image.hidden = false
    image.src = this._sticker.url
    image.alt = this._sticker.name
    this.shadowRoot.querySelector('button').title = this._sticker.name
  }
}

class SocialText extends HTMLElement {
  static get observedAttributes() {
    return ['text']
  }

  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this._emojiMap = { ...EMOJI_TEXT_EMOJI, ...DOUDUO_TEXT_EMOJI }
    this.shadowRoot.innerHTML =
      '<style>:host{display:inline}.social-emoji-inline{display:inline-block;width:auto;height:20px;margin:0 1px;padding:1px;object-fit:contain;vertical-align:-4px}</style><span></span>'
  }

  connectedCallback() {
    this.render()
  }

  attributeChangedCallback() {
    this.render()
  }

  set text(value) {
    this.setAttribute('text', String(value == null ? '' : value))
  }

  get text() {
    return this.getAttribute('text') || ''
  }

  set emojiMap(value) {
    this._emojiMap = value || {}
    this.render()
  }

  render() {
    const target = this.shadowRoot.querySelector('span')
    if (!target) return
    target.textContent = ''
    target.appendChild(renderEmojiText(this.text, this._emojiMap))
  }
}

function formatCommentTime(time) {
  const value = Number(time) || 0
  if (!value) return ''
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  const now = Date.now()
  const delta = Math.max(0, now - value)
  if (delta < 60 * 1000) return '刚刚'
  if (delta < 60 * 60 * 1000) return `${Math.floor(delta / 60000)} 分钟前`
  if (delta < 24 * 60 * 60 * 1000)
    return `${Math.floor(delta / 3600000)} 小时前`
  return `${date.getMonth() + 1}-${date.getDate()} ${String(
    date.getHours(),
  ).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}


const COMPOSER_STYLE = `
  :host {
    --social-fg: var(--text, #e9edf6);
    --social-muted: var(--muted, #93a0b8);
    --social-line: var(--line, rgba(255, 255, 255, .12));
    --social-bg: var(--panel, rgba(255, 255, 255, .04));
    --social-accent: var(--accent, #ff5a7a);
    display: block;
    color: var(--social-fg);
    font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  * { box-sizing: border-box; }
  .wrap { position: relative; }
  textarea {
    display: block;
    width: 100%;
    height: 40px;
    min-height: 40px;
    max-height: 40px;
    padding: 9px 12px;
    resize: none;
    border: 1px solid var(--social-line);
    border-radius: 10px;
    outline: none;
    background: var(--social-bg);
    color: var(--social-fg);
    font: inherit;
  }
  textarea:focus { border-color: var(--social-accent); }
  textarea::placeholder { color: var(--social-muted); }
  .preview {
    display: none;
    min-height: 40px;
    max-height: 90px;
    margin-top: 6px;
    padding: 9px 12px;
    overflow-y: auto;
    border: 1px solid var(--social-line);
    border-radius: 10px;
    background: var(--social-bg);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  :host([preview]) .preview { display: block; }
  .social-emoji-inline {
    display: inline-block;
    width: auto;
    height: 20px;
    margin: 0 1px;
    padding: 1px;
    object-fit: contain;
    vertical-align: -4px;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 6px;
  }
  .icon-btn {
    min-width: 28px;
    min-height: 28px;
    padding: 0 7px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--social-muted);
    cursor: pointer;
  }
  .icon-btn:hover { background: rgba(255, 255, 255, .07); color: var(--social-fg); }
  .count { margin-left: auto; color: var(--social-muted); font-size: 10.5px; }
  .submit {
    min-height: 28px;
    padding: 0 12px;
    border: 0;
    border-radius: 999px;
    background: var(--social-accent);
    color: #fff;
    cursor: pointer;
    font-size: 12px;
  }
  .submit:disabled { opacity: .45; cursor: default; }
  .popover {
    position: absolute;
    left: 0;
    bottom: calc(100% + 8px);
    z-index: 20;
    width: min(380px, 100%);
    max-height: 230px;
    overflow-y: auto;
    padding: 7px;
    border: 1px solid var(--social-line);
    border-radius: 10px;
    background: var(--panel, #171c27);
    box-shadow: 0 16px 40px rgba(0, 0, 0, .4);
  }
  .popover[hidden] { display: none !important; }
  .popover[data-panel='emoji'] {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .emoji-title {
    flex: 0 0 auto;
    padding: 1px 5px 7px;
    border-bottom: 1px solid var(--social-line);
    color: var(--social-fg);
    font-size: 11.5px;
    font-weight: 600;
  }
  .emoji-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding: 7px 2px 2px 0;
  }
  .emoji-tabs {
    display: flex;
    gap: 4px;
    flex: 0 0 auto;
    padding-top: 7px;
    margin-top: 7px;
    overflow-x: auto;
    border-top: 1px solid var(--social-line);
  }
  .emoji-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 30px;
    min-height: 28px;
    padding: 2px 5px;
    border: 1px solid transparent;
    border-radius: 7px;
    background: transparent;
    color: var(--social-muted);
    font: inherit;
    font-size: 11px;
    white-space: nowrap;
    cursor: pointer;
  }
  .emoji-tab img { width: 20px; height: 20px; object-fit: contain; }
  .emoji-tab.is-active {
    border-color: var(--social-line);
    background: rgba(255, 255, 255, .07);
    color: var(--social-fg);
  }
  .emoji-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(38px, 1fr));
    gap: 3px;
  }
  .emoji-button {
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1;
    padding: 2px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    cursor: pointer;
  }
  .emoji-button:hover { background: rgba(255, 255, 255, .08); }
  .emoji-button img { width: 100%; height: 100%; object-fit: contain; }
  .mention-button {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
    padding: 6px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--social-fg);
    text-align: left;
    cursor: pointer;
  }
  .mention-button:hover { background: rgba(127, 127, 127, .14); }
  .mention-button img {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    object-fit: cover;
  }
  .mention-button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  @media (max-width: 560px) {
    textarea {
      height: 44px;
      min-height: 44px;
      max-height: 44px;
      font-size: 16px;
    }
    .preview { font-size: 16px; }
    .popover {
      width: 100%;
      max-height: min(46vh, 330px);
    }
    .emoji-grid {
      grid-template-columns: repeat(auto-fill, minmax(42px, 1fr));
    }
    .icon-btn { min-width: 34px; min-height: 34px; }
    .submit { min-height: 34px; }
  }
`

class SocialComposer extends HTMLElement {
  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this._emojiGroups = []
    this._stickerGroups = []
    this._activeEmojiGroup = 0
    this._searchUsers = null
    this._mentionTimer = 0
    this._mentionItems = []
    this.shadowRoot.innerHTML = `
      <style>${COMPOSER_STYLE}</style>
      <div class="wrap">
        <textarea part="textarea" maxlength="300"></textarea>
        <div class="preview" part="preview" hidden></div>
        <div class="bar">
          <button class="icon-btn" type="button" data-action="emoji" title="文字表情" part="emoji-button">☺</button>
          <button class="icon-btn" type="button" data-action="mention" title="@ 用户" part="mention-button">@</button>
          <span class="count" part="count"></span>
          <button class="submit" type="button" data-action="submit" part="submit">发送</button>
        </div>
        <div class="popover" data-panel="emoji" part="emoji-popover" hidden></div>
        <div class="popover" data-panel="mention" part="mention-popover" hidden></div>
      </div>
    `
    this._textarea = this.shadowRoot.querySelector('textarea')
    this._preview = this.shadowRoot.querySelector('.preview')
    this._count = this.shadowRoot.querySelector('.count')
    this._emojiPanel = this.shadowRoot.querySelector('[data-panel="emoji"]')
    this._mentionPanel = this.shadowRoot.querySelector(
      '[data-panel="mention"]',
    )
    this._textarea.addEventListener('input', () => {
      this.sync()
      this.maybeMention()
    })
    this._textarea.addEventListener('keydown', (event) => {
      if (event.isComposing) return
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        this.submit()
      }
    })
    this.shadowRoot.querySelector('[data-action="emoji"]').addEventListener(
      'click',
      () => this.togglePanel('emoji'),
    )
    this.shadowRoot.querySelector('[data-action="mention"]').addEventListener(
      'click',
      () => this.togglePanel('mention'),
    )
    this.shadowRoot.querySelector('[data-action="submit"]').addEventListener(
      'click',
      () => this.submit(),
    )
  }

  static get observedAttributes() {
    return ['placeholder', 'maxlength', 'submit-label', 'preview']
  }

  connectedCallback() {
    this.sync()
    this.renderEmojiPanel()
  }

  attributeChangedCallback() {
    this.sync()
  }

  set emojiGroups(value) {
    this._emojiGroups = Array.isArray(value) ? value : []
    this._activeEmojiGroup = 0
    this.renderEmojiPanel()
  }

  get emojiGroups() {
    return this._emojiGroups
  }

  set stickerGroups(value) {
    this._stickerGroups = Array.isArray(value) ? value : []
    this.renderEmojiPanel()
  }

  get stickerGroups() {
    return this._stickerGroups
  }

  set searchUsers(fn) {
    this._searchUsers = typeof fn === 'function' ? fn : null
  }

  get searchUsers() {
    return this._searchUsers
  }

  get value() {
    return this._textarea.value
  }

  set value(text) {
    this._textarea.value = String(text || '')
    this.sync()
  }

  set disabled(value) {
    const disabled = !!value
    this._textarea.disabled = disabled
    this.shadowRoot.querySelectorAll('button').forEach((button) => {
      button.disabled = disabled
    })
  }

  get disabled() {
    return !!this._textarea.disabled
  }

  clear() {
    this._textarea.value = ''
    this.sync()
  }

  focusInput() {
    this._textarea.focus()
  }

  sync() {
    if (!this._textarea) return
    const placeholder =
      this.getAttribute('placeholder') || '写条评论…'
    const max = Number(this.getAttribute('maxlength')) || 300
    this._textarea.placeholder = placeholder
    this._textarea.maxLength = max
    this.shadowRoot.querySelector('[data-action="submit"]').textContent =
      this.getAttribute('submit-label') || '发送'
    this._count.textContent = `${this._textarea.value.length}/${max}`
    this.shadowRoot.querySelector('[data-action="submit"]').disabled =
      !this._textarea.value.trim()
    this._preview.hidden = !this.hasAttribute('preview')
    this._preview.textContent = ''
    this._preview.appendChild(
      renderEmojiText(this._textarea.value, this._emojiMap || {}),
    )
  }

  set emojiMap(value) {
    this._emojiMap = value || {}
    this.sync()
  }

  get emojiMap() {
    return this._emojiMap
  }

  renderEmojiPanel() {
    if (!this._emojiPanel) return
    this._emojiPanel.textContent = ''
    const groups = [...this._emojiGroups, ...this._stickerGroups]
    if (this._activeEmojiGroup >= groups.length) this._activeEmojiGroup = 0
    const active = groups[this._activeEmojiGroup]
    const activeName = Array.isArray(active)
      ? '文字表情'
      : active?.name || '文字表情'
    const title = document.createElement('div')
    title.className = 'emoji-title'
    title.textContent = activeName
    this._emojiPanel.appendChild(title)

    const body = document.createElement('div')
    body.className = 'emoji-body'
    const emojis = Array.isArray(active)
      ? active
      : (active && active.emojis) || []
    const grid = document.createElement('div')
    grid.className = 'emoji-grid'
    emojis.forEach((raw) => {
      const emoji = normalizeSticker(raw)
      if (!emoji) return
      const button = document.createElement('button')
      button.className = 'emoji-button'
      button.type = 'button'
      button.title = emoji.name
      button.dataset.emoji = emoji.name
      const img = document.createElement('img')
      img.src = emoji.url
      img.alt = emoji.name
      button.appendChild(img)
      button.addEventListener('click', () => {
        if (active?.kind === 'sticker') {
          this.dispatchEvent(
            new CustomEvent('social-sticker-select', {
              bubbles: true,
              composed: true,
              detail: { sticker: emoji },
            }),
          )
        } else {
          this.insertText(`[${emoji.name}]`)
        }
        this.closePanels()
      })
      grid.appendChild(button)
    })
    if (grid.children.length) body.appendChild(grid)
    else {
      const empty = document.createElement('div')
      empty.className = 'count'
      empty.textContent = '暂无可用文字表情'
      body.appendChild(empty)
    }
    this._emojiPanel.appendChild(body)

    const tabs = document.createElement('div')
    tabs.className = 'emoji-tabs'
    groups.forEach((group, index) => {
      const tab = document.createElement('button')
      tab.type = 'button'
      tab.title = group.name || `表情 ${index + 1}`
      tab.setAttribute('aria-label', tab.title)
      tab.className =
        'emoji-tab' + (index === this._activeEmojiGroup ? ' is-active' : '')
      if (group.icon) {
        const icon = document.createElement('img')
        icon.src = group.icon
        icon.alt = ''
        tab.appendChild(icon)
      } else {
        tab.textContent = (group.name || '?').slice(0, 1)
      }
      tab.addEventListener('click', () => {
        this._activeEmojiGroup = index
        this.renderEmojiPanel()
      })
      tabs.appendChild(tab)
    })
    this._emojiPanel.appendChild(tabs)
  }

  togglePanel(name) {
    const panel =
      name === 'emoji' ? this._emojiPanel : this._mentionPanel
    if (!panel) return
    const willOpen = panel.hidden
    this.closePanels()
    if (!willOpen) return
    panel.hidden = false
    if (name === 'mention') this.searchMention('')
  }

  closePanels() {
    if (this._emojiPanel) this._emojiPanel.hidden = true
    if (this._mentionPanel) this._mentionPanel.hidden = true
  }

  insertText(text) {
    const start = this._textarea.selectionStart ?? this._textarea.value.length
    const end = this._textarea.selectionEnd ?? start
    const value = this._textarea.value
    this._textarea.value =
      value.slice(0, start) + text + value.slice(end)
    const caret = start + text.length
    this._textarea.setSelectionRange(caret, caret)
    this._textarea.focus()
    this.sync()
    this.dispatchEvent(
      new CustomEvent('social-change', {
        bubbles: true,
        composed: true,
        detail: { value: this.value },
      }),
    )
  }

  mentionQuery() {
    const caret = this._textarea.selectionStart ?? this._textarea.value.length
    const before = this._textarea.value.slice(0, caret)
    const match = before.match(/@([^\s@]{0,24})$/)
    return match ? match[1] : null
  }

  maybeMention() {
    const query = this.mentionQuery()
    if (query === null) {
      this.closePanels()
      return
    }
    clearTimeout(this._mentionTimer)
    this._mentionTimer = setTimeout(() => this.searchMention(query), 180)
  }

  async searchMention(query) {
    if (!this._searchUsers) {
      this._mentionPanel.hidden = false
      this._mentionPanel.textContent = '未配置用户搜索'
      return
    }
    try {
      const list = await this._searchUsers(query)
      this._mentionItems = Array.isArray(list) ? list : []
      this._mentionPanel.hidden = false
      this._mentionPanel.textContent = ''
      if (!this._mentionItems.length) {
        const empty = document.createElement('div')
        empty.className = 'count'
        empty.textContent = '没有找到用户'
        this._mentionPanel.appendChild(empty)
        return
      }
      this._mentionItems.forEach((user) => {
        const button = document.createElement('button')
        button.className = 'mention-button'
        button.type = 'button'
        if (user.avatarUrl) {
          const img = document.createElement('img')
          img.src = user.avatarUrl
          img.alt = ''
          button.appendChild(img)
        }
        const name = document.createElement('span')
        name.textContent = user.nickname || '听友'
        button.appendChild(name)
        button.addEventListener('click', () => {
          this.replaceMention(user.nickname || '听友')
          this.closePanels()
        })
        this._mentionPanel.appendChild(button)
      })
    } catch (e) {
      this._mentionPanel.hidden = false
      this._mentionPanel.textContent = '搜索用户失败'
    }
  }

  replaceMention(name) {
    const caret = this._textarea.selectionStart ?? this._textarea.value.length
    const before = this._textarea.value.slice(0, caret)
    const match = before.match(/@([^\s@]{0,24})$/)
    if (!match) {
      this.insertText(`@${name} `)
      return
    }
    const start = caret - match[0].length
    const after = this._textarea.value.slice(caret)
    this._textarea.value = `${before.slice(0, start)}@${name} ${after}`
    const pos = start + name.length + 2
    this._textarea.setSelectionRange(pos, pos)
    this._textarea.focus()
    this.sync()
  }

  submit() {
    const text = this.value.trim()
    if (!text) return
    this.dispatchEvent(
      new CustomEvent('social-submit', {
        bubbles: true,
        composed: true,
        detail: { text },
      }),
    )
  }
}


/**
 * 复制文本：优先 Clipboard API，失败时回退到临时 textarea。
 * 移动端 Safari / 非安全上下文都走回退。
 */
async function copyText(text) {
  const value = String(text == null ? '' : text)
  if (!value) return false
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch (e) {}
  try {
    const input = document.createElement('textarea')
    input.value = value
    input.setAttribute('readonly', '')
    input.style.position = 'fixed'
    input.style.left = '-9999px'
    input.style.top = '0'
    input.style.opacity = '0'
    document.body.appendChild(input)
    input.select()
    input.setSelectionRange(0, input.value.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(input)
    return ok
  } catch (e) {
    return false
  }
}


  function defineSocialComponents() {
    if (customElements.get('social-comment')) return
    customElements.define('social-comment', SocialComment)
    customElements.define('social-sticker', SocialSticker)
    customElements.define('social-text', SocialText)
    customElements.define('social-avatar', SocialAvatar)
    customElements.define('social-composer', SocialComposer)
  }

  window.SocialUI = {
    SocialComment,
    SocialSticker,
    SocialText,
    SocialAvatar,
    SocialComposer,
    defineSocialComponents,
    normalizeSticker,
    normalizeEmojiMap,
    normalizeComment,
    normalizePendant,
    pickPendantImage,
    fetchPendants,
    renderEmojiText,
    copyText,
    DOUDUO_TEXT_EMOJI,
    EMOJI_TEXT_EMOJI,
  }
})()
