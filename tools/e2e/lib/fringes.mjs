/** 现画一张干涉条纹的 PNG：上半张只开一条缝，下半张两条都开。走查里当网上找来的图用。 */
import { crc32, deflateSync } from 'node:zlib'

const chunk = (type, body) => {
  const head = Buffer.alloc(8); head.writeUInt32BE(body.length); head.write(type, 4, 'latin1')
  const tail = Buffer.alloc(4); tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])))
  return Buffer.concat([head, body, tail])
}
const sinc2 = (x) => (Math.abs(x) < 1e-6 ? 1 : (Math.sin(x) / x) ** 2)
export function fringes(width = 800, height = 520, [r, g, b] = [255, 70, 50]) {
  const rows = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const two = y > height / 2
    const middle = height * (two ? 0.75 : 0.25)
    const soft = Math.exp(-(((y - middle) / (height * 0.09)) ** 2))
    for (let x = 0; x < width; x += 1) {
      const u = (x - width / 2) / width
      const light = Math.min(1, 1.25 * soft * sinc2(u * 16) * (two ? Math.cos(u * 95) ** 2 : 1))
      const at = y * (width * 3 + 1) + 1 + x * 3
      rows[at] = 8 + (r - 8) * light; rows[at + 1] = 8 + (g - 8) * light; rows[at + 2] = 12 + (b - 12) * light
    }
  }
  const size = Buffer.alloc(13); size.writeUInt32BE(width); size.writeUInt32BE(height, 4); size[8] = 8; size[9] = 2
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', size), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}
