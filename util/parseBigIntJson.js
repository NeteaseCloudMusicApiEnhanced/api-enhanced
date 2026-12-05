// 网易云很多 ID（picId/emojiId 等）超过 Number.MAX_SAFE_INTEGER。
// JSON.parse 会把 109951171993693457 舍入成 ...460，导致拿错图片。
// 这里只对 15 位以上的整数做字符串化，其余结构保持原样。
const BIG_INT_RE = /([:\[,]\s*)(-?\d{15,})(?=\s*[,\]}])/g

const parseBigIntJson = (text) => {
  if (typeof text !== 'string') return text
  return JSON.parse(text.replace(BIG_INT_RE, '$1"$2"'))
}

module.exports = parseBigIntJson
