import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const ICONS_DIR = path.join(ROOT_DIR, 'client', 'public', 'icons');

const BG_COLOR = [0x8b, 0x1e, 0x3f]; // #8B1E3F burgundy
const BG_DARK = [0x6e, 0x15, 0x30]; // #6E1530 subtle academic edge
const FG_COLOR = [0xfa, 0xf8, 0xf4]; // #FAF8F4 warm ivory
const FRAME_COLOR = [0xdf, 0xbc, 0xc8]; // #DFBCC8 subtle warm-rose border

// CRC32 table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function insideRoundedRect(nx, ny, halfW, halfH, r) {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  if (ax > halfW || ay > halfH) return false;
  const ix = halfW - r;
  const iy = halfH - r;
  if (ax <= ix || ay <= iy) return true;
  const dx = ax - ix;
  const dy = ay - iy;
  return dx * dx + dy * dy <= r * r;
}

// Signed distance to segment (x1,y1)-(x2,y2)
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Editorial serif Cyrillic «Я» in normalized glyph space [-1, 1] x [-1, 1]
function isInsideYaGlyph(gx, gy) {
  // Right vertical stem: x in [0.16, 0.36], y in [-0.72, 0.72]
  if (gx >= 0.16 && gx <= 0.36 && gy >= -0.72 && gy <= 0.72) {
    return true;
  }

  // Top serif on right stem (flush with upper bowl top at -0.74)
  if (gx >= 0.14 && gx <= 0.48 && gy >= -0.74 && gy <= -0.63) {
    return true;
  }

  // Bottom serif on right stem
  if (gx >= 0.04 && gx <= 0.49 && gy >= 0.64 && gy <= 0.75) {
    return true;
  }

  // Upper bowl (left side of «Я»): ellipse centered at (0.16, -0.30)
  // Outer radii rx=0.58, ry=0.44; Inner cutout rx=0.35, ry=0.28
  if (gx <= 0.24 && gy >= -0.76 && gy <= 0.16) {
    const cx = 0.18;
    const cy = -0.30;
    const ox = (gx - cx) / 0.60;
    const oy = (gy - cy) / 0.44;
    const ix = (gx - cx) / 0.36;
    const iy = (gy - cy) / 0.26;
    const inOuter = ox * ox + oy * oy <= 1.0;
    const inInner = ix * ix + iy * iy <= 1.0;
    if (inOuter && !inInner) {
      return true;
    }
  }

  // Horizontal connector closing top & bottom of bowl cleanly into stem
  if (gx >= 0.06 && gx <= 0.32 && gy >= -0.74 && gy <= -0.58) return true;
  if (gx >= -0.02 && gx <= 0.28 && gy >= -0.02 && gy <= 0.13) return true;

  // Diagonal curved left leg of «Я» from (0.04, 0.05) to (-0.38, 0.69)
  const legDist = distToSegment(gx, gy, 0.04, 0.04, -0.36, 0.68);
  const legHalfWidth = 0.105 + Math.max(0, (gy - 0.04) * 0.015);
  if (gy >= 0.02 && gy <= 0.74 && legDist <= legHalfWidth) {
    return true;
  }

  // Bottom-left serif foot on leg
  if (gx >= -0.52 && gx <= -0.18 && gy >= 0.64 && gy <= 0.75) {
    return true;
  }

  return false;
}

function renderIcon({ size, rounded, maskable }) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = size <= 48 ? 6 : 4;
  // Maskable icons must keep artwork comfortably inside the inner 80% safe circle
  const glyphScale = maskable ? 0.44 : 0.60;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = x + (sx + 0.5) / samples;
          const py = y + (sy + 0.5) / samples;
          const nx = (px / size) * 2 - 1; // [-1, 1]
          const ny = (py / size) * 2 - 1; // [-1, 1]

          const inBg = rounded ? insideRoundedRect(nx, ny, 0.96, 0.96, 0.36) : true;
          if (!inBg) continue;

          // Subtle radial depth on burgundy paper background
          const radial = Math.min(1, Math.hypot(nx, ny) / 1.35);
          const shade = radial * 0.24;
          let r = BG_COLOR[0] * (1 - shade) + BG_DARK[0] * shade;
          let g = BG_COLOR[1] * (1 - shade) + BG_DARK[1] * shade;
          let b = BG_COLOR[2] * (1 - shade) + BG_DARK[2] * shade;

          // Subtle editorial inner border line for large non-maskable icons
          if (!maskable && size >= 128) {
            const outerFrame = insideRoundedRect(nx, ny, 0.85, 0.85, 0.26);
            const innerFrame = insideRoundedRect(nx, ny, 0.825, 0.825, 0.235);
            if (outerFrame && !innerFrame) {
              r = r * 0.72 + FRAME_COLOR[0] * 0.28;
              g = g * 0.72 + FRAME_COLOR[1] * 0.28;
              b = b * 0.72 + FRAME_COLOR[2] * 0.28;
            }
          }

          // Glyph coordinates
          const gx = nx / glyphScale;
          const gy = ny / glyphScale;
          if (isInsideYaGlyph(gx, gy)) {
            r = FG_COLOR[0];
            g = FG_COLOR[1];
            b = FG_COLOR[2];
          }

          rAcc += r;
          gAcc += g;
          bAcc += b;
          aAcc += 255;
        }
      }

      const idx = (y * size + x) * 4;
      if (aAcc > 0) {
        const cov = aAcc / (255 * samples * samples);
        rgba[idx] = Math.round(rAcc / (aAcc / 255));
        rgba[idx + 1] = Math.round(gAcc / (aAcc / 255));
        rgba[idx + 2] = Math.round(bAcc / (aAcc / 255));
        rgba[idx + 3] = Math.round(Math.min(255, cov * 255));
      } else {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      }
    }
  }

  return encodePng(size, size, rgba);
}

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Русский ЕГЭ • Архив ФИПИ">
  <defs>
    <radialGradient id="bg" cx="35%" cy="28%" r="78%">
      <stop offset="0%" stop-color="#9A2347"/>
      <stop offset="100%" stop-color="#741734"/>
    </radialGradient>
  </defs>
  <rect x="12" y="12" width="488" height="488" rx="108" fill="url(#bg)"/>
  <rect x="40" y="40" width="432" height="432" rx="84" fill="none" stroke="#DFBCC8" stroke-opacity="0.32" stroke-width="6"/>
  <text
    x="256"
    y="356"
    text-anchor="middle"
    font-family="'PT Serif', Georgia, 'Times New Roman', serif"
    font-size="312"
    font-weight="700"
    fill="#FAF8F4"
  >Я</text>
</svg>
`;

fs.mkdirSync(ICONS_DIR, { recursive: true });

const specs = [
  { file: 'favicon-32.png', size: 32, rounded: true, maskable: false },
  { file: 'apple-touch-icon.png', size: 180, rounded: false, maskable: false },
  { file: 'icon-192.png', size: 192, rounded: true, maskable: false },
  { file: 'icon-512.png', size: 512, rounded: true, maskable: false },
  { file: 'icon-maskable-512.png', size: 512, rounded: false, maskable: true },
];

for (const spec of specs) {
  const png = renderIcon(spec);
  const outPath = path.join(ICONS_DIR, spec.file);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${spec.file} (${spec.size}x${spec.size}, ${png.length} bytes)`);
}

fs.writeFileSync(path.join(ICONS_DIR, 'favicon.svg'), FAVICON_SVG, 'utf8');
console.log('Generated favicon.svg');
