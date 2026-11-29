// Generates icons/icon{16,48,128}.png (green shield with a check). Run: node make-icons.js
const fs = require('fs'), zlib = require('zlib'), path = require('path');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, px) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// Shape in a 0..1 unit square
function inShield(x, y) {
  if (y < 0.06 || y > 0.96) return false;
  const top = 0.06 + 0.08 * (1 - Math.abs(x - 0.5) / 0.4);           // pointed top
  if (y < top) return false;
  if (y < 0.5) return x > 0.1 && x < 0.9;
  const t = (y - 0.5) / 0.46;                                         // taper to the bottom point
  const half = 0.4 * Math.sqrt(Math.max(0, 1 - t * t));
  return Math.abs(x - 0.5) < half;
}
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function inCheck(x, y, w) {
  return distToSeg(x, y, 0.3, 0.5, 0.45, 0.65) < w || distToSeg(x, y, 0.45, 0.65, 0.72, 0.36) < w;
}

[16, 48, 128].forEach(size => {
  const px = Buffer.alloc(size * size * 4), S = 4;               // 4x4 supersampling
  const w = size <= 16 ? 0.085 : 0.065;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let shield = 0, check = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const u = (x + (sx + 0.5) / S) / size, v = (y + (sy + 0.5) / S) / size;
      if (inShield(u, v)) { shield++; if (inCheck(u, v, w)) check++; }
    }
    const a = shield / (S * S), c = shield ? check / shield : 0;
    const i = (y * size + x) * 4;
    px[i] = Math.round(31 * (1 - c) + 255 * c);
    px[i + 1] = Math.round(138 * (1 - c) + 255 * c);
    px[i + 2] = Math.round(87 * (1 - c) + 255 * c);
    px[i + 3] = Math.round(a * 255);
  }
  fs.mkdirSync(path.join(__dirname, 'icons'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'icons', `icon${size}.png`), png(size, px));
});
console.log('icons written');
