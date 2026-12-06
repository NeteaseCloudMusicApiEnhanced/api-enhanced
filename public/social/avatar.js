export function normalizePendant(raw) {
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

export function pickPendantImage(pendant, platform = 'pc') {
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

export async function fetchPendants(uids) {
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

export class SocialAvatar extends HTMLElement {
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
