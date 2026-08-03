/**
 * Generates the PWA icon set (ticket 05) into `public/icons/` with no image
 * dependencies — it rasterises a small "mountain" glyph and encodes PNGs using
 * only Node's built-in zlib. Re-run with `node scripts/generate-icons.mjs`
 * whenever the mark changes; the outputs are committed so the build needs no
 * generation step.
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

// Brand accent (matches --accent / theme-color) and a light peak.
const BG = [31, 111, 235];
const PEAK = [231, 235, 240];

/** CRC32 for PNG chunks. */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typed = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typed));
  return Buffer.concat([len, typed, crc]);
}

function encodePng(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  // Prefix each row with filter byte 0.
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Draw the icon. `inset` is the fraction of padding around the glyph — larger
 * for the maskable variant so the mountain stays inside the safe zone when the
 * launcher crops it to a circle.
 */
function draw(size, inset) {
  const px = Buffer.alloc(size * size * 4);
  const pad = size * inset;
  const span = size - pad * 2;
  // Two overlapping triangular peaks within the glyph box.
  const baseY = pad + span * 0.82;
  const peaks = [
    { cx: pad + span * 0.4, topY: pad + span * 0.2, halfW: span * 0.34 },
    { cx: pad + span * 0.66, topY: pad + span * 0.4, halfW: span * 0.26 },
  ];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let color = BG;
      for (const p of peaks) {
        if (y < p.topY || y > baseY) continue;
        const t = (y - p.topY) / (baseY - p.topY); // 0 at apex..1 at base
        const halfAtY = p.halfW * t;
        if (x >= p.cx - halfAtY && x <= p.cx + halfAtY) {
          color = PEAK;
          break;
        }
      }
      const i = (y * size + x) * 4;
      px[i] = color[0];
      px[i + 1] = color[1];
      px[i + 2] = color[2];
      px[i + 3] = 255;
    }
  }
  return px;
}

mkdirSync(OUT, { recursive: true });
const targets = [
  { name: "icon-192.png", size: 192, inset: 0.12 },
  { name: "icon-512.png", size: 512, inset: 0.12 },
  { name: "icon-maskable-512.png", size: 512, inset: 0.22 },
  { name: "apple-touch-icon.png", size: 180, inset: 0.12 },
];
for (const t of targets) {
  writeFileSync(join(OUT, t.name), encodePng(t.size, draw(t.size, t.inset)));
  console.log("wrote", t.name);
}
