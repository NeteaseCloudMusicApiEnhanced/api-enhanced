import { renderEmojiText, normalizeSticker } from './emoji.js'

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

export class SocialComposer extends HTMLElement {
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
