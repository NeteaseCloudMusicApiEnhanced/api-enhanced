// 生成浏览器可直接加载的经典脚本，避免 Vercel 把 public 下的 ESM
// 转成 CommonJS 后在浏览器里出现 require is not defined。
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const files = [
  'public/social/pic-id.js',
  'public/social/emoji-text.js',
  'public/social/emoji.js',
  'public/social/avatar.js',
  'public/social/comment.js',
  'public/social/composer.js',
  'public/social/clipboard.js',
]

function stripModuleSyntax(source) {
  return source
    .replace(/^import[\s\S]*?from\s+['"][^'"]+['"];?\s*/gm, '')
    .replace(/^import\s+['"][^'"]+['"];?\s*/gm, '')
    .replace(/^export\s+(?=(const|let|var|function|async function|class))/gm, '')
    .replace(/^export\s*\{[^}]*\};?\s*/gm, '')
}

const chunks = files.map((file) =>
  stripModuleSyntax(fs.readFileSync(path.join(root, file), 'utf8')),
)
// emoji.js 使用 import 别名，经典脚本里补上。
chunks.splice(
  2,
  0,
  'const DOUDUO_ID_LIST = DOUDUO_EMOJI_IDS\nconst EMOJI_ID_LIST = EMOJI_EMOJI_IDS',
)
const body = chunks.join('\n\n')

const output = `/* 自动生成：node scripts/build-social-browser.js */
;(function () {
  'use strict'
${body}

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
`

fs.writeFileSync(path.join(root, 'public/social/social-browser.js'), output)
console.log('written public/social/social-browser.js', output.length)
