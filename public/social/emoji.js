import { picIdToUrl } from './pic-id.js'
import {
  DOUDUO_EMOJI_IDS as DOUDUO_ID_LIST,
  EMOJI_EMOJI_IDS as EMOJI_ID_LIST,
} from './emoji-text.js'

const EMOJI_RE = /\[([^\[\]]{1,32})\]/g

export function normalizeSticker(raw) {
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

export const DOUDUO_TEXT_EMOJI = buildEmojiMap(DOUDUO_ID_LIST)
export const EMOJI_TEXT_EMOJI = buildEmojiMap(EMOJI_ID_LIST)

export function normalizeEmojiMap(source) {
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

export function renderEmojiText(text, emojiMap) {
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

