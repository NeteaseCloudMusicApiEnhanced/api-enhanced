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

export function md5(text) {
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

export function picIdToUrl(picId, format = 'jpg', size = 100) {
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
