import {
  DOUDUO_TEXT_EMOJI,
  EMOJI_TEXT_EMOJI,
  renderEmojiText,
  normalizeSticker,
} from './emoji.js'
import { normalizePendant, pickPendantImage } from './avatar.js'

export function normalizeComment(raw) {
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

export class SocialComment extends HTMLElement {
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

export class SocialSticker extends HTMLElement {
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

export class SocialText extends HTMLElement {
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
