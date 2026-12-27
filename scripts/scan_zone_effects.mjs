#!/usr/bin/env node
/**
 * Extracts exact normalized (u, v) positions of ALL printed Difficult Terrain
 * and Darkness medallions across the verified tiles so effects are placed
 * per-zone (not across the entire tile).
 */
import fs from 'fs';
import { execFileSync } from 'child_process';

const txt = fs.readFileSync('src/data/tileAssetsManifest.ts', 'utf8');
const start = txt.indexOf('{', txt.indexOf('BUILTIN_TILE_ASSETS'));
const end = txt.lastIndexOf('};');
const assets = JSON.parse(txt.slice(start, end + 1));

const specTxt = fs.readFileSync('src/data/specialTilesManifest.ts', 'utf8');
const sStart = specTxt.indexOf('{', specTxt.indexOf('SPECIAL_TILES_MANIFEST'));
const sEnd = specTxt.lastIndexOf('};');
// Strip comments before JSON.parse
const specClean = specTxt.slice(sStart, sEnd + 1).replace(/^\s*\/\/.*$/gm, '');
const special = JSON.parse(specClean);

function clusterPoints(pts, minDist = 0.14) {
  pts.sort((a, b) => b.score - a.score);
  const kept = [];
  for (const p of pts) {
    if (kept.every((k) => Math.hypot(k.u - p.u, k.v - p.v) >= minDist)) {
      kept.push(p);
    }
  }
  return kept.map((p) => ({ u: +p.u.toFixed(3), v: +p.v.toFixed(3) }));
}

for (const [key, info] of Object.entries(special)) {
  const tile = assets[key];
  if (!tile) continue;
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

  const scale = iw / tile.w;
  const rInner = Math.max(4, Math.round(6.5 * scale));
  const rMid = Math.max(7, Math.round(12.5 * scale));
  const rRing = Math.max(10, Math.round(16.5 * scale));
  const step = Math.max(3, Math.round(3 * scale));

  const diffPts = [];
  const darkPts = [];

  for (let y = rRing + 4; y < ih - rRing - 4; y += step) {
    for (let x = rRing + 4; x < iw - rRing - 4; x += step) {
      const cIdx = (y * iw + x) * 4;
      if (raw[cIdx + 3] < 220) continue;
      const cr = raw[cIdx], cg = raw[cIdx + 1], cb = raw[cIdx + 2];

      // A) Difficult Terrain medallion (golden-orange crag + dark brown surround + light grey hex border)
      if (info.defaultDifficult && cr >= 140 && cg >= 95 && cb <= 110 && cr - cb >= 55) {
        let goldCnt = 0, innerTot = 0;
        for (let dy = -rInner; dy <= rInner; dy += 2) {
          for (let dx = -rInner; dx <= rInner; dx += 2) {
            if (dx * dx + dy * dy > rInner * rInner) continue;
            const idx = ((y + dy) * iw + (x + dx)) * 4;
            innerTot++;
            if (raw[idx] > 135 && raw[idx + 1] > 88 && raw[idx + 2] < 115 && raw[idx] - raw[idx + 2] > 50) goldCnt++;
          }
        }
        const goldRatio = goldCnt / Math.max(1, innerTot);
        if (goldRatio >= 0.35) {
          let darkCnt = 0, midTot = 0;
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            const px = Math.round(x + Math.cos(ang) * rMid);
            const py = Math.round(y + Math.sin(ang) * rMid);
            const idx = (py * iw + px) * 4;
            const lum = (raw[idx] + raw[idx + 1] + raw[idx + 2]) / 3;
            midTot++;
            if (lum < 95 && raw[idx] >= raw[idx + 2] - 8) darkCnt++;
          }
          const darkRatio = darkCnt / Math.max(1, midTot);
          if (darkRatio >= 0.55) {
            let borderCnt = 0, ringTot = 0;
            for (let a = 0; a < 18; a++) {
              const ang = (a / 18) * Math.PI * 2;
              let maxL = 0;
              for (let dr = -2; dr <= 3; dr++) {
                const px = Math.round(x + Math.cos(ang) * (rRing + dr));
                const py = Math.round(y + Math.sin(ang) * (rRing + dr));
                if (px < 0 || px >= iw || py < 0 || py >= ih) continue;
                const idx = (py * iw + px) * 4;
                const lum = (raw[idx] + raw[idx + 1] + raw[idx + 2]) / 3;
                const sat = Math.max(raw[idx], raw[idx + 1], raw[idx + 2]) - Math.min(raw[idx], raw[idx + 1], raw[idx + 2]);
                if (lum > maxL && sat < 55) maxL = lum;
              }
              ringTot++;
              if (maxL > 130) borderCnt++;
            }
            const borderRatio = borderCnt / Math.max(1, ringTot);
            if (borderRatio >= 0.55) {
              diffPts.push({ u: x / iw, v: y / ih, score: goldRatio * 0.35 + darkRatio * 0.35 + borderRatio * 0.30 });
            }
          }
        }
      }

      // B) Darkness medallion (silver-grey horned helm inside dark grey-black hexagon + light grey hex border)
      if (info.defaultDarkness) {
        const csat = Math.max(cr, cg, cb) - Math.min(cr, cg, cb);
        const clum = (cr + cg + cb) / 3;
        if (csat < 28 && clum >= 90 && clum <= 195) {
          let greyCnt = 0, innerTot = 0;
          for (let dy = -rInner; dy <= rInner; dy += 2) {
            for (let dx = -rInner; dx <= rInner; dx += 2) {
              if (dx * dx + dy * dy > rInner * rInner) continue;
              const idx = ((y + dy) * iw + (x + dx)) * 4;
              const r = raw[idx], g = raw[idx + 1], b = raw[idx + 2];
              const sat = Math.max(r, g, b) - Math.min(r, g, b);
              const lum = (r + g + b) / 3;
              innerTot++;
              if (sat < 30 && lum > 75 && lum < 210) greyCnt++;
            }
          }
          const greyRatio = greyCnt / Math.max(1, innerTot);
          if (greyRatio >= 0.55) {
            let darkCnt = 0, midTot = 0;
            for (let a = 0; a < 16; a++) {
              const ang = (a / 16) * Math.PI * 2;
              const px = Math.round(x + Math.cos(ang) * rMid);
              const py = Math.round(y + Math.sin(ang) * rMid);
              const idx = (py * iw + px) * 4;
              const r = raw[idx], g = raw[idx + 1], b = raw[idx + 2];
              const lum = (r + g + b) / 3;
              const sat = Math.max(r, g, b) - Math.min(r, g, b);
              midTot++;
              if (lum < 85 && sat < 30) darkCnt++;
            }
            const darkRatio = darkCnt / Math.max(1, midTot);
            if (darkRatio >= 0.65) {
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
                  if (lum > maxL && sat < 45) maxL = lum;
                }
                ringTot++;
                if (maxL > 135) borderCnt++;
              }
              const borderRatio = borderCnt / Math.max(1, ringTot);
              if (borderRatio >= 0.60) {
                darkPts.push({ u: x / iw, v: y / ih, score: greyRatio * 0.3 + darkRatio * 0.4 + borderRatio * 0.3 });
              }
            }
          }
        }
      }
    }
  }

  if (info.defaultDifficult) {
    const zones = clusterPoints(diffPts, 0.16);
    info.defaultDifficultZones = zones.length > 0 ? zones : [{ u: 0.5, v: 0.5 }];
  }
  if (info.defaultDarkness) {
    const zones = clusterPoints(darkPts, 0.16);
    info.defaultDarknessZones = zones.length > 0 ? zones : [{ u: 0.5, v: 0.5 }];
  }
  console.log(
    `${key.padEnd(5)} dark=${JSON.stringify(info.defaultDarknessZones || [])} diff=${JSON.stringify(info.defaultDifficultZones || [])}`
  );
}

const outTs = `// Auto-generated special dark-border subterranean tiles, open passage arrows, per-zone Darkness & per-zone Difficult Terrain flags
export interface ZoneSpot {
  /** Normalized 0..1 position across the tile width */
  u: number;
  /** Normalized 0..1 position across the tile height */
  v: number;
}

export interface SpecialTileInfo {
  /** True for subterranean black-border tiles where entry/exit is restricted to arrow passages */
  isDarkBorder: boolean;
  /** True when the tile has at least one printed Darkness (Ténèbres) zone by default */
  defaultDarkness: boolean;
  /** Exact normalized (u, v) positions of printed Darkness zones on this tile */
  defaultDarknessZones?: ZoneSpot[];
  /** True when the tile has at least one printed Difficult Terrain (Sol accidenté) zone by default */
  defaultDifficult?: boolean;
  /** Exact normalized (u, v) positions of printed Difficult Terrain zones on this tile */
  defaultDifficultZones?: ZoneSpot[];
  /** Indices into BUILTIN_TILE_ASSETS[key].edges that have an open white passage + arrow */
  openEdges: number[];
}

export const SPECIAL_TILES_MANIFEST: Record<string, SpecialTileInfo> = ${JSON.stringify(special, null, 2)};
`;
fs.writeFileSync('src/data/specialTilesManifest.ts', outTs);
console.log('✅ Updated src/data/specialTilesManifest.ts with exact per-zone coordinates!');
