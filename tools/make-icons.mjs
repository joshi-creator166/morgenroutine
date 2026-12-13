// Erzeugt die App-Icons als PNG, ohne Abhängigkeiten.
// Morgen: warmer Verlauf (Sonnenaufgang), weißer Kreis mit Häkchen.
// Abend:  ruhiger Nachtblau-Verlauf, weißer Mond.
// Start: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const outDir = fileURLToPath(new URL('../icons/', import.meta.url));
mkdirSync(outDir, { recursive: true });

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Jede Variante: Verlaufsfarben oben/unten und welche Punkte (0..1 Koordinaten) weiß sind.
const VARIANTS = {
  icon: {
    top: [244, 170, 104],   // hell-orange
    bottom: [224, 110, 70], // tiefes Orange
    isWhite(x, y) {
      const r = Math.hypot(x - 0.5, y - 0.5);
      const ring = r > 0.285 && r < 0.335;
      const w = 0.03; // halbe Strichbreite des Häkchens
      const check =
        distToSegment(x, y, 0.385, 0.505, 0.465, 0.585) < w ||
        distToSegment(x, y, 0.465, 0.585, 0.625, 0.42) < w;
      return ring || check;
    },
  },
  abend: {
    top: [110, 106, 176],  // Lavendel
    bottom: [40, 44, 88],  // Nachtblau
    isWhite(x, y) {
      const inMoon = Math.hypot(x - 0.48, y - 0.52) < 0.26;
      const inCut = Math.hypot(x - 0.6, y - 0.4) < 0.21;
      return inMoon && !inCut;
    },
  },
};

function render(size, { top, bottom, isWhite }) {
  const SS = 4; // Kantenglättung durch Mehrfachabtastung
  const rows = [];
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 3); // Filterbyte 0 + RGB
    for (let px = 0; px < size; px++) {
      let white = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          if (isWhite((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size)) white++;
        }
      }
      const a = white / (SS * SS);
      const t = py / (size - 1);
      for (let c = 0; c < 3; c++) {
        const bg = top[c] + (bottom[c] - top[c]) * t;
        row[1 + px * 3 + c] = Math.round(bg + (255 - bg) * a);
      }
    }
    rows.push(row);
  }
  return png(size, Buffer.concat(rows));
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // Bittiefe
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, variant] of Object.entries(VARIANTS)) {
  for (const size of [180, 192, 512]) {
    writeFileSync(`${outDir}${name}-${size}.png`, render(size, variant));
    console.log(`icons/${name}-${size}.png`);
  }
}
