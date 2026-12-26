#!/usr/bin/env node
/**
 * Scans all 83 Journey tiles to detect:
 * - Special dark-border subterranean tiles (isDarkBorder: true)
 * - Exact open passage edges (white border stripe + white arrow △) -> openEdges: number[]
 * - Default Darkness tiles (defaultDarkness: true)
 * Generates src/data/specialTilesManifest.ts
 */
import fs from 'fs';
import { execFileSync } from 'child_process';

const txt = fs.readFileSync('src/data/tileAssetsManifest.ts', 'utf8');
const start = txt.indexOf('{', txt.indexOf('BUILTIN_TILE_ASSETS'));
const end = txt.lastIndexOf('};');
const data = JSON.parse(txt.slice(start, end + 1));

const NORMALS_DEG = [90, 150, 210, 270, 330, 30];
const manifest = {};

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

  const sx = iw / tile.w;
  const sy = ih / tile.h;
  const edgeStats = [];

  for (let i = 0; i < tile.edges.length; i++) {
    const [mx, my, nIdx] = tile.edges[i];
    const rad = (NORMALS_DEG[nIdx] * Math.PI) / 180;
    const nx = Math.cos(rad);
    const ny = Math.sin(rad);
    const tx = -ny;
    const ty = nx;

    // 1) Sample outer border strip (d = 2..10 px inward along edge)
    let sumLum = 0;
    let cnt = 0;
    let maxBorderLum = 0;
    for (let t = -22; t <= 22; t += 4) {
      for (let d = 2; d <= 10; d += 2) {
        const px = Math.round((tile.w / 2 + mx - nx * d + tx * t) * sx);
        const py = Math.round((tile.h / 2 + my - ny * d + ty * t) * sy);
        if (px >= 0 && px < iw && py >= 0 && py < ih) {
          const idx = (py * iw + px) * 4;
          if (raw[idx + 3] > 200) {
            const lum = (raw[idx] + raw[idx + 1] + raw[idx + 2]) / 3;
            sumLum += lum;
            if (lum > maxBorderLum) maxBorderLum = lum;
            cnt++;
          }
        }
      }
    }
    const borderLum = cnt ? sumLum / cnt : 0;

    // 2) Detect crisp white arrow △ pixels right inside the edge (d = 12..40 px inward)
    let whiteArrowPx = 0;
    for (let t = -22; t <= 22; t += 2) {
      for (let d = 12; d <= 40; d += 2) {
        const px = Math.round((tile.w / 2 + mx - nx * d + tx * t) * sx);
        const py = Math.round((tile.h / 2 + my - ny * d + ty * t) * sy);
        if (px >= 0 && px < iw && py >= 0 && py < ih) {
          const idx = (py * iw + px) * 4;
          if (raw[idx + 3] > 200) {
            const r = raw[idx], g = raw[idx + 1], b = raw[idx + 2];
            const minC = Math.min(r, g, b);
            const maxC = Math.max(r, g, b);
            // Pure neutral bright white/light-grey arrow pixel
            if (minC > 165 && maxC - minC < 40) {
              whiteArrowPx++;
            }
          }
        }
      }
    }

    edgeStats.push({ i, borderLum: Math.round(borderLum), whiteArrowPx });
  }

  const darkCount = edgeStats.filter((e) => e.borderLum < 85).length;
  const darkRatio = darkCount / Math.max(1, edgeStats.length);

  if (darkRatio > 0.35) {
    // Open passage edge: bright beige/grey border stripe OR crisp white arrow △ inside
    const openEdges = edgeStats
      .filter((e) => e.borderLum >= 102 || e.whiteArrowPx >= 12)
      .map((e) => e.i);

    manifest[key] = {
      isDarkBorder: true,
      defaultDarkness: true,
      openEdges,
    };
  }
}

const out = `// Auto-generated special dark-border subterranean tiles, open passage arrows & default Darkness flags\nexport interface SpecialTileInfo {\n  /** True for subterranean black-border tiles where entry/exit is restricted to arrow passages */\n  isDarkBorder: boolean;\n  /** True when the tile has the printed Darkness (Ténèbres) symbol by default */\n  defaultDarkness: boolean;\n  /** Indices into BUILTIN_TILE_ASSETS[key].edges that have an open white passage + arrow */\n  openEdges: number[];\n}\n\nexport const SPECIAL_TILES_MANIFEST: Record<string, SpecialTileInfo> = ${JSON.stringify(manifest, null, 2)};\n`;

fs.writeFileSync('src/data/specialTilesManifest.ts', out, 'utf8');
console.log(`✅ Generated src/data/specialTilesManifest.ts with ${Object.keys(manifest).length} special tiles:`);
for (const [k, v] of Object.entries(manifest)) {
  console.log(`  ${k}: ${v.openEdges.length} passage(s) -> [${v.openEdges.join(', ')}]`);
}
