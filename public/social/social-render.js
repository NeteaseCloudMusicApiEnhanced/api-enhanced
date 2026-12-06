import {
  SocialComment,
  SocialSticker,
  SocialText,
  normalizeComment,
} from './comment.js'
import { SocialComposer } from './composer.js'
import { SocialAvatar } from './avatar.js'

export * from './emoji.js'
export * from './avatar.js'
export {
  SocialAvatar,
  SocialComment,
  SocialSticker,
  SocialText,
  SocialComposer,
  normalizeComment,
}

export function defineSocialComponents() {
  if (!customElements.get('social-comment')) {
    customElements.define('social-comment', SocialComment)
    customElements.define('social-sticker', SocialSticker)
    customElements.define('social-composer', SocialComposer)
    customElements.define('social-text', SocialText)
    customElements.define('social-avatar', SocialAvatar)
  }
}

export function createCommentElement(comment) {
  defineSocialComponents()
  const el = document.createElement('social-comment')
  el.comment = comment
  return el
}

export function createStickerElement(sticker) {
  defineSocialComponents()
  const el = document.createElement('social-sticker')
  el.sticker = sticker
  return el
}
