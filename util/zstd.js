const zlib = require('zlib')
const { decompress: fzstdDecompress } = require('fzstd')

// Node 22.15+ 自带 zstd。更早的版本（CI 含 18）用 fzstd 解压，压缩则退回到
// raw block 帧：内容原样存储，任何 zstd 解码器都能读，只是没有压缩率。
const hasNative = typeof zlib.zstdCompressSync === 'function'

const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
const EMPTY_LAST_BLOCK = Buffer.from([0x01, 0x00, 0x00])
const WINDOW_DESCRIPTOR = 0x50 // windowLog 20
const BLOCK_MAX = 0x20000 // zstd 单块上限 128 KiB

const compressRawFrame = (input) => {
  const parts = [MAGIC, Buffer.from([0x00, WINDOW_DESCRIPTOR])]
  let offset = 0
  do {
    const block = input.subarray(offset, offset + BLOCK_MAX)
    const last = offset + BLOCK_MAX >= input.length
    const header = Buffer.alloc(3)
    header.writeUIntLE((block.length << 3) | (last ? 1 : 0), 0, 3)
    parts.push(header, block)
    offset += BLOCK_MAX
  } while (offset < input.length)
  return Buffer.concat(parts)
}

const compress = (input) => {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input)
  return hasNative ? zlib.zstdCompressSync(buf) : compressRawFrame(buf)
}

const decompress = (input) => {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input)
  if (hasNative) {
    // 服务端流式 zstd 只 flush 未 end，缺 Last_Block=1，
    // Node 24.19+（nodejs/node#64593）默认 ZSTD_e_end 会报 unexpected end of file。
    return zlib.zstdDecompressSync(buf, {
      finishFlush: zlib.constants.ZSTD_e_flush,
    })
  }
  try {
    return Buffer.from(fzstdDecompress(buf))
  } catch (err) {
    if (err.code !== 5) throw err
    return Buffer.from(fzstdDecompress(Buffer.concat([buf, EMPTY_LAST_BLOCK])))
  }
}

module.exports = {
  compress,
  decompress,
}
