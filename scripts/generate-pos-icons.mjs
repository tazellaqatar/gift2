// Generates the cashier PWA icons without any image dependency.
//
// The repo has no rasteriser (no sharp, no ImageMagick) and the icons must be
// reproducible in CI, so this script draws the mark pixel by pixel at 4x and
// downsamples it into PNGs using only node:zlib. Run it after changing the
// mark:
//
//   node scripts/generate-pos-icons.mjs
//
// Output: web/public/pos/icon-192.png, icon-512.png, icon-maskable-512.png,
// apple-touch-icon.png.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT_DIR = join('web', 'public', 'pos');
const SUPERSAMPLE = 4;

const MINT = [0x72, 0xc2, 0xb8];
const INK = [0x1c, 0x1c, 0x1c];
const CREAM = [0xff, 0xf8, 0xec];

// ---------------------------------------------------------------------------
// PNG encoding
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) {
    c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // adaptive filtering
  ihdr[12] = 0; // no interlace

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Shapes (normalised 0..1 coordinates)
// ---------------------------------------------------------------------------
function inRoundRect(u, v, x0, y0, x1, y1, radius) {
  if (u < x0 || u > x1 || v < y0 || v > y1) return false;
  const rx = Math.min(radius, (x1 - x0) / 2);
  const ry = Math.min(radius, (y1 - y0) / 2);
  const cx = Math.min(Math.max(u, x0 + rx), x1 - rx);
  const cy = Math.min(Math.max(v, y0 + ry), y1 - ry);
  const dx = u - cx;
  const dy = v - cy;
  // rx === ry for the radii used here.
  return dx * dx + dy * dy <= rx * rx + 1e-9;
}

function inCircle(u, v, cx, cy, r) {
  const dx = u - cx;
  const dy = v - cy;
  return dx * dx + dy * dy <= r * r;
}

// The mark: a gift box with a cream ribbon and bow.
function markColor(u, v) {
  // The ribbon and bow sit on top of the box, so they are tested first.
  if (inRoundRect(u, v, 0.455, 0.355, 0.545, 0.725, 0.012)) return CREAM; // ribbon
  if (inCircle(u, v, 0.415, 0.312, 0.078)) return CREAM; // bow left
  if (inCircle(u, v, 0.585, 0.312, 0.078)) return CREAM; // bow right
  if (inRoundRect(u, v, 0.24, 0.36, 0.76, 0.47, 0.025)) return INK; // lid
  if (inRoundRect(u, v, 0.285, 0.47, 0.715, 0.725, 0.02)) return INK; // body
  if (inCircle(u, v, 0.5, 0.325, 0.032)) return INK; // knot
  return null;
}

function render(size, { roundedCorners, glyphScale }) {
  const big = size * SUPERSAMPLE;
  const samples = new Float64Array(big * big * 4);

  for (let y = 0; y < big; y += 1) {
    for (let x = 0; x < big; x += 1) {
      const u = (x + 0.5) / big;
      const v = (y + 0.5) / big;
      const index = (y * big + x) * 4;

      const insideBackground = roundedCorners
        ? inRoundRect(u, v, 0, 0, 1, 1, 0.22)
        : true;
      if (!insideBackground) continue;

      let color = MINT;
      const gu = 0.5 + (u - 0.5) / glyphScale;
      const gv = 0.5 + (v - 0.5) / glyphScale;
      const glyph = markColor(gu, gv);
      if (glyph) color = glyph;

      samples[index] = color[0];
      samples[index + 1] = color[1];
      samples[index + 2] = color[2];
      samples[index + 3] = 255;
    }
  }

  const rgba = Buffer.alloc(size * size * 4);
  const block = SUPERSAMPLE * SUPERSAMPLE;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SUPERSAMPLE; sy += 1) {
        for (let sx = 0; sx < SUPERSAMPLE; sx += 1) {
          const index = ((y * SUPERSAMPLE + sy) * big + (x * SUPERSAMPLE + sx)) * 4;
          const alpha = samples[index + 3];
          r += samples[index] * alpha;
          g += samples[index + 1] * alpha;
          b += samples[index + 2] * alpha;
          a += alpha;
        }
      }
      const out = (y * size + x) * 4;
      if (a > 0) {
        rgba[out] = Math.round(r / a);
        rgba[out + 1] = Math.round(g / a);
        rgba[out + 2] = Math.round(b / a);
      }
      rgba[out + 3] = Math.round(a / block);
    }
  }

  return encodePng(size, size, rgba);
}

mkdirSync(OUT_DIR, { recursive: true });

const targets = [
  ['icon-192.png', render(192, { roundedCorners: true, glyphScale: 1 })],
  ['icon-512.png', render(512, { roundedCorners: true, glyphScale: 1 })],
  // Maskable icons are cropped to a circle by the launcher, so the glyph is
  // kept well inside the safe zone and the background is full bleed.
  ['icon-maskable-512.png', render(512, { roundedCorners: false, glyphScale: 0.72 })],
  // iOS adds its own mask and does not support transparency.
  ['apple-touch-icon.png', render(180, { roundedCorners: false, glyphScale: 0.82 })],
];

for (const [name, buffer] of targets) {
  const path = join(OUT_DIR, name);
  writeFileSync(path, buffer);
  console.log(`wrote ${path} (${buffer.length} bytes)`);
}
