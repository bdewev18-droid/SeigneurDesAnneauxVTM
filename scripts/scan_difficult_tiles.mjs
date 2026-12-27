#!/usr/bin/env node
/**
 * Scans all 83 Journey tiles for the printed Difficult Terrain (Sol accidenté)
 * hexagonal medallion (bright golden-amber crag inside dark-brown hexagon with light border).
 * Prints ranked candidates so we can verify and update src/data/specialTilesManifest.ts.
 */
import fs from 'fs';
import { execFileSync } from 'child_process';

const txt = fs.readFileSync('src/data/tileAssetsManifest.ts', 'utf8');
const start = txt.indexOf('{', txt.indexOf('BUILTIN_TILE_ASSETS'));
const end = txt.lastIndexOf('};');
const data = JSON.parse(txt.slice(start, end + 1));

const results = [];

for (const [key, tile] of Object.entries(data)) {
  if (key.startsWith('C')) continue;
  const imgPath = 'public/' + tile.src.replace(/^\.\//, '');
  if (!fs.existsSync(imgPath)) continue;

  const [iw, ih] = execFileSync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height', '-of', 'csv=p=0', imgPath,
  ]).toString().trim().split(',').map(Number);

  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', imgPath, '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1'],
    { maxBuffer: 32 * 1024 * 1024 }
  );

  // Medallion radius scales with tile resolution (tile.w is ~300-600px, iw is ~600-1000px; on 210A iw~800, badge diameter ~34px -> R~17px)
  const scale = iw / tile.w;
  const rInner = Math.max(4, Math.round(6.5 * scale));   // golden crag center
  const rMid   = Math.max(7, Math.round(12.5 * scale));  // dark-brown hex body
  const rRing  = Math.max(10, Math.round(16.5 * scale)); // light-grey hex border

  let bestScore = 0;
  let bestPos = null;
  const step = Math.max(3, Math.round(3 * scale));

  for (let y = rRing + 4; y < ih - rRing - 4; y += step) {
    for (let x = rRing + 4; x < iw - rRing - 4; x += step) {
      const cIdx = (y * iw + x) * 4;
      if (raw[cIdx + 3] < 220) continue;
      // Quick prefilter: center pixel must be warm golden/orange
      const cr = raw[cIdx], cg = raw[cIdx + 1], cb = raw[cIdx + 2];
      if (cr < 140 || cg < 95 || cb > 110 || cr - cb < 55) continue;

      // 1) Inner core: golden/amber pixels
      let goldCnt = 0, innerTot = 0;
      for (let dy = -rInner; dy <= rInner; dy += 2) {
        for (let dx = -rInner; dx <= rInner; dx += 2) {
          if (dx * dx + dy * dy > rInner * rInner) continue;
          const idx = ((y + dy) * iw + (x + dx)) * 4;
          const r = raw[idx], g = raw[idx + 1], b = raw[idx + 2];
          innerTot++;
          if (r > 135 && g > 88 && b < 115 && (r - b) > 50) goldCnt++;
        }
      }
      const goldRatio = goldCnt / Math.max(1, innerTot);
      if (goldRatio < 0.32) continue;

      // 2) Mid annulus (rInner..rMid): dark brown surround
      let darkCnt = 0, midTot = 0;
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const px = Math.round(x + Math.cos(ang) * rMid);
        const py = Math.round(y + Math.sin(ang) * rMid);
        const idx = (py * iw + px) * 4;
        const r = raw[idx], g = raw[idx + 1], b = raw[idx + 2];
        const lum = (r + g + b) / 3;
        midTot++;
        if (lum < 95 && r >= b - 8) darkCnt++;
      }
      const darkRatio = darkCnt / Math.max(1, midTot);
      if (darkRatio < 0.55) continue;

      // 3) Outer hex border ring (rRing +/- 2px): light grey/beige border
      let borderCnt = 0, ringTot = 0;
      for (let a = 0; a < 18; a++) {
        const ang = (a / 18) * Math.PI * 2;
        let maxL = 0;
        for (let dr = -2; dr <= 3; dr++) {
          const px = Math.round(x + Math.cos(ang) * (rRing + dr));
          const py = Math.round(y + Math.sin(ang) * (rRing + dr));
          if (px < 0 || px >= iw || py < 0 || py >= ih) continue;
          const idx = (py * iw + px) * 4;
          const r = raw[idx], g = raw[idx + 1], b = raw[idx + 2];
          const lum = (r + g + b) / 3;
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (lum > maxL && sat < 55) maxL = lum;
        }
        ringTot++;
        if (maxL > 130) borderCnt++;
      }
      const borderRatio = borderCnt / Math.max(1, ringTot);
      const score = goldRatio * 0.35 + darkRatio * 0.35 + borderRatio * 0.30;
      if (score > bestScore && borderRatio >= 0.55) {
        bestScore = score;
        bestPos = { x: Math.round(x / scale), y: Math.round(y / scale), goldRatio: +goldRatio.toFixed(2), darkRatio: +darkRatio.toFixed(2), borderRatio: +borderRatio.toFixed(2) };
      }
    }
  }

  if (bestScore > 0.55) {
    results.push({ key, score: +bestScore.toFixed(3), ...bestPos });
  }
}

results.sort((a, b) => b.score - a.score);
console.log(`Found ${results.length} candidate tiles:`);
for (const r of results) {
  console.log(`  ${r.key.padEnd(5)} score=${r.score} pos=(${r.x},${r.y}) gold=${r.goldRatio} dark=${r.darkRatio} border=${r.borderRatio}`);
}
