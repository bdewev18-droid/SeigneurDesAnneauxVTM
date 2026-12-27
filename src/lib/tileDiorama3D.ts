import * as THREE from 'three';
import { BuiltinTileAsset } from '../data/tileAssetsManifest';
import { SceneryProp } from '../data/tiles3dManifest';
import { WORLD_TILE_SCALE } from './hexSnap';

const SCALE = 0.02; // matches Board3DView SCALE (100px 2D -> 2.0 3D units)
const HEX_EDGE_PX = 100.0; // exact calibrated edge length from tileAssetsManifest.ts
const R_IN_PX = HEX_EDGE_PX * (Math.sqrt(3) / 2); // 86.6025 px
const NORMALS_DEG = [90, 150, 210, 270, 330, 30];

export interface DioramaAnimatedItem {
  obj: THREE.Object3D;
  kind: 'sway' | 'flame' | 'mist';
  phase: number;
  baseY: number;
  light?: THREE.PointLight;
}

// Shared PBR materials for crisp performance across all tiles
const PLINTH_STONE_MAT = new THREE.MeshStandardMaterial({
  color: 0x3a3731,
  roughness: 0.92,
  metalness: 0.06,
});
const PLINTH_RIM_MAT = new THREE.MeshStandardMaterial({
  color: 0x26231e,
  roughness: 0.88,
  metalness: 0.12,
});
const PLINTH_TOP_MAT = new THREE.MeshStandardMaterial({
  color: 0x524c3e,
  roughness: 0.95,
  metalness: 0.02,
});

const BARK_MAT = new THREE.MeshStandardMaterial({ color: 0x4b3522, roughness: 0.94 });
const OAK_LEAVES_A = new THREE.MeshStandardMaterial({ color: 0x4a6328, roughness: 0.86 });
const OAK_LEAVES_B = new THREE.MeshStandardMaterial({ color: 0x62782e, roughness: 0.84 });
const OAK_LEAVES_AUTUMN = new THREE.MeshStandardMaterial({ color: 0x8f3320, roughness: 0.85 });
const ROCK_MAT = new THREE.MeshStandardMaterial({ color: 0x6d6a62, roughness: 0.92, flatShading: true });
const MOSS_ROCK_MAT = new THREE.MeshStandardMaterial({ color: 0x5d6752, roughness: 0.9, flatShading: true });

const PLASTER_MAT = new THREE.MeshStandardMaterial({ color: 0xe6dac2, roughness: 0.88 });
const TIMBER_MAT = new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.92 });
const ROOF_OCHRE_MAT = new THREE.MeshStandardMaterial({ color: 0xd48a28, roughness: 0.78 });
const ROOF_SLATE_MAT = new THREE.MeshStandardMaterial({ color: 0x7b5e72, roughness: 0.82 });
const CHIMNEY_MAT = new THREE.MeshStandardMaterial({ color: 0x686259, roughness: 0.94 });
const WINDOW_GLOW_MAT = new THREE.MeshStandardMaterial({
  color: 0xffe49e,
  emissive: new THREE.Color(0xffa928),
  emissiveIntensity: 1.9,
  roughness: 0.3,
});
const FENCE_WOOD_MAT = new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.92 });

/**
 * Builds an exact interlocking 3D beveled hexagonal stone-and-earth plinth underneath a Journey tile,
 * reconstructed directly from its mathematically calibrated `edges` (L = 100.0px exact).
 */
export function createTileHexPlinth3D(asset: BuiltinTileAsset): THREE.Group | null {
  if (!asset.edges || asset.edges.length < 4) return null;

  // Recover unique parent hex centers (in asset pixel coords relative to tile center)
  const hexCenters: Array<[number, number]> = [];
  for (const [mx, my, nIdx] of asset.edges) {
    const rad = ((NORMALS_DEG[nIdx] ?? 0) * Math.PI) / 180;
    const cx = mx - Math.cos(rad) * R_IN_PX;
    const cy = my - Math.sin(rad) * R_IN_PX;
    const exists = hexCenters.some(([ex, ey]) => Math.hypot(ex - cx, ey - cy) < 35);
    if (!exists) hexCenters.push([cx, cy]);
  }
  if (hexCenters.length === 0) return null;

  const group = new THREE.Group();
  // Exact circumradius in 3D world units: edge length L = 100px -> scaled by WORLD_TILE_SCALE * SCALE
  const hexR = HEX_EDGE_PX * WORLD_TILE_SCALE * SCALE;

  // Flat-top hexagon orientation: CylinderGeometry(6) has flat faces at 30°,90°,... when rotated PI/6
  const topSlabGeo = new THREE.CylinderGeometry(hexR * 0.995, hexR * 1.015, 0.16, 6);
  const baseBodyGeo = new THREE.CylinderGeometry(hexR * 1.015, hexR * 1.045, 0.28, 6);
  const bottomLipGeo = new THREE.CylinderGeometry(hexR * 1.045, hexR * 1.03, 0.08, 6);

  for (const [cxPx, cyPx] of hexCenters) {
    const hx = cxPx * WORLD_TILE_SCALE * SCALE;
    const hz = cyPx * WORLD_TILE_SCALE * SCALE;

    const hexStack = new THREE.Group();
    hexStack.position.set(hx, 0, hz);
    hexStack.rotation.y = Math.PI / 6; // aligns flat edges with NORMALS_DEG = [90, 150, 210, 270, 330, 30]

    const topSlab = new THREE.Mesh(topSlabGeo, PLINTH_TOP_MAT);
    topSlab.position.y = -0.24; // top at y = -0.16 (cleanly below carved riverbed & animated water at y = -0.02!)
    topSlab.receiveShadow = true;
    hexStack.add(topSlab);

    const body = new THREE.Mesh(baseBodyGeo, PLINTH_STONE_MAT);
    body.position.y = -0.42;
    body.castShadow = true;
    body.receiveShadow = true;
    hexStack.add(body);

    const lip = new THREE.Mesh(bottomLipGeo, PLINTH_RIM_MAT);
    lip.position.y = -0.58;
    lip.receiveShadow = true;
    hexStack.add(lip);

    group.add(hexStack);
  }

  return group;
}

/** Detailed multi-crown sculpted oak tree with gnarled trunk and subtle wind sway */
function buildRichOak3D(
  scale: number,
  autumn: boolean,
  phase: number,
  animated: DioramaAnimatedItem[]
): THREE.Group {
  const g = new THREE.Group();

  // Gnarled trunk with flared root base
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.11 * scale, 0.42 * scale, 7), BARK_MAT);
  trunk.position.y = 0.21 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const canopy = new THREE.Group();
  const primaryMat = autumn ? OAK_LEAVES_AUTUMN : OAK_LEAVES_A;
  const secondaryMat = autumn ? OAK_LEAVES_AUTUMN : OAK_LEAVES_B;

  const puffs: Array<[number, number, number, number, THREE.Material]> = [
    [0, 0.56, 0, 0.26, primaryMat],
    [0.14, 0.48, 0.08, 0.19, secondaryMat],
    [-0.14, 0.50, -0.06, 0.20, primaryMat],
    [0.05, 0.66, -0.09, 0.17, secondaryMat],
    [-0.08, 0.44, 0.13, 0.16, primaryMat],
  ];
  for (const [px, py, pz, r, mat] of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), mat);
    m.position.set(px * scale, py * scale, pz * scale);
    m.scale.set(1.08, 0.85, 1.04);
    m.castShadow = true;
    m.receiveShadow = true;
    canopy.add(m);
  }
  g.add(canopy);
  animated.push({ obj: canopy, kind: 'sway', phase, baseY: 0 });
  return g;
}

/** Sculpted mossy autumn shrub / low bush */
function buildBushCluster3D(scale: number, crimson: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = crimson ? OAK_LEAVES_AUTUMN : OAK_LEAVES_B;
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + 0.4;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry((0.12 + (i % 2) * 0.04) * scale, 0), mat);
    m.position.set(Math.cos(ang) * 0.08 * scale, 0.09 * scale, Math.sin(ang) * 0.08 * scale);
    m.scale.set(1.15, 0.78, 1.1);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

/** Stratified rocky outcrop with moss accents */
function buildRockOutcrop3D(scale: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = rotY;
  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 * scale, 0), ROCK_MAT);
  main.scale.set(1.3, 0.72, 0.95);
  main.position.set(0, 0.11 * scale, 0);
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  const side = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 * scale, 0), MOSS_ROCK_MAT);
  side.scale.set(1.1, 0.65, 1.2);
  side.position.set(0.16 * scale, 0.07 * scale, 0.09 * scale);
  side.castShadow = true;
  g.add(side);
  return g;
}

/** Detailed half-timbered Bree medieval house with glowing amber windows & stone chimney */
function buildBreeHouse3D(
  scale: number,
  rotY: number,
  slateRoof: boolean
): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = rotY;

  const w = 0.56 * scale;
  const h = 0.38 * scale;
  const d = 0.42 * scale;

  // Stone foundation plinth
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, 0.08 * scale, d * 1.06), CHIMNEY_MAT);
  foundation.position.y = 0.04 * scale;
  foundation.receiveShadow = true;
  g.add(foundation);

  // Cream plaster walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), PLASTER_MAT);
  walls.position.y = 0.08 * scale + h / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  // Dark oak corner timber beams
  const beamGeo = new THREE.BoxGeometry(0.042 * scale, h + 0.02 * scale, 0.042 * scale);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const b = new THREE.Mesh(beamGeo, TIMBER_MAT);
      b.position.set((sx * w) / 2, 0.08 * scale + h / 2, (sz * d) / 2);
      g.add(b);
    }
  }
  // Horizontal cross-beam
  const midBeam = new THREE.Mesh(new THREE.BoxGeometry(w * 1.03, 0.036 * scale, d * 1.03), TIMBER_MAT);
  midBeam.position.y = 0.08 * scale + h * 0.52;
  g.add(midBeam);

  // Warm glowing amber windows (front & back)
  const winGeo = new THREE.PlaneGeometry(0.10 * scale, 0.11 * scale);
  for (const wx of [-w * 0.24, w * 0.24]) {
    const wf = new THREE.Mesh(winGeo, WINDOW_GLOW_MAT);
    wf.position.set(wx, 0.08 * scale + h * 0.68, d / 2 + 0.005);
    g.add(wf);
    const wb = new THREE.Mesh(winGeo, WINDOW_GLOW_MAT);
    wb.position.set(wx, 0.08 * scale + h * 0.68, -d / 2 - 0.005);
    wb.rotation.y = Math.PI;
    g.add(wb);
  }

  // Timber door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.11 * scale, 0.19 * scale, 0.02 * scale), TIMBER_MAT);
  door.position.set(0, 0.08 * scale + 0.095 * scale, d / 2 + 0.008);
  g.add(door);

  // Pitched gable roof (triangular prism via 3-sided cylinder)
  const roofMat = slateRoof ? ROOF_SLATE_MAT : ROOF_OCHRE_MAT;
  const roofLen = w * 1.14;
  const roofR = d * 0.64;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(roofR, roofR, roofLen, 3), roofMat);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.x = Math.PI / 6;
  roof.scale.set(1.0, 1.0, 0.92);
  roof.position.y = 0.08 * scale + h + roofR * 0.44;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Stone chimney
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.09 * scale, 0.34 * scale, 0.09 * scale),
    CHIMNEY_MAT
  );
  chimney.position.set(w * 0.28, 0.08 * scale + h + 0.22 * scale, -d * 0.16);
  chimney.castShadow = true;
  g.add(chimney);

  return g;
}

/** Rustic wooden fence segment */
function buildWoodenFence3D(length: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = rotY;
  const postCount = Math.max(2, Math.round(length / 0.24) + 1);
  for (let i = 0; i < postCount; i++) {
    const x = -length / 2 + (i / (postCount - 1)) * length;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.22, 6), FENCE_WOOD_MAT);
    post.position.set(x, 0.11, 0);
    post.castShadow = true;
    g.add(post);
  }
  for (const ry of [0.08, 0.16]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.022, 0.018), FENCE_WOOD_MAT);
    rail.position.set(0, ry, 0);
    rail.castShadow = true;
    g.add(rail);
  }
  return g;
}

/** Animated campfire with glowing embers and warm point light */
function buildCampfire3D(animated: DioramaAnimatedItem[]): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), ROCK_MAT);
    stone.position.set(Math.cos(ang) * 0.14, 0.04, Math.sin(ang) * 0.14);
    g.add(stone);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.28, 7),
    new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.92 })
  );
  flame.position.y = 0.16;
  g.add(flame);

  const light = new THREE.PointLight(0xff7b1c, 1.8, 3.2);
  light.position.set(0, 0.35, 0);
  g.add(light);

  animated.push({ obj: flame, kind: 'flame', phase: 1.2, baseY: 0.16, light });
  return g;
}

/** Medieval village stone well with timber roof */
function buildVillageWell3D(scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.18 * scale, 0.18 * scale, 10), CHIMNEY_MAT);
  base.position.y = 0.09 * scale;
  base.castShadow = true;
  g.add(base);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.12 * scale, 10),
    new THREE.MeshBasicMaterial({ color: 0x1e4d6b })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.175 * scale;
  g.add(water);
  for (const sx of [-0.14, 0.14]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.03 * scale, 0.34 * scale, 0.03 * scale), TIMBER_MAT);
    p.position.set(sx * scale, 0.26 * scale, 0);
    g.add(p);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.24 * scale, 0.18 * scale, 4), ROOF_SLATE_MAT);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.48 * scale;
  roof.castShadow = true;
  g.add(roof);
  return g;
}

const ELVEN_MARBLE_MAT = new THREE.MeshStandardMaterial({ color: 0xded9cc, roughness: 0.55, metalness: 0.15 });
const ELVEN_DOME_MAT = new THREE.MeshStandardMaterial({ color: 0x5c8c84, roughness: 0.45, metalness: 0.35 });
const RUIN_STONE_MAT = new THREE.MeshStandardMaterial({ color: 0x736f65, roughness: 0.92, flatShading: true });
const PINE_MAT_A = new THREE.MeshStandardMaterial({ color: 0x2a4526, roughness: 0.88 });
const PINE_MAT_B = new THREE.MeshStandardMaterial({ color: 0x35572f, roughness: 0.86 });

/** Detailed multi-tier sculpted conifer / pine tree with wind sway */
function buildRichPine3D(
  scale: number,
  phase: number,
  animated: DioramaAnimatedItem[]
): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * scale, 0.085 * scale, 0.34 * scale, 6), BARK_MAT);
  trunk.position.y = 0.17 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const canopy = new THREE.Group();
  const tiers: Array<[number, number, number, THREE.Material]> = [
    [0.34, 0.25, 0.34, PINE_MAT_A],
    [0.54, 0.19, 0.30, PINE_MAT_B],
    [0.72, 0.13, 0.24, PINE_MAT_A],
  ];
  for (const [py, r, h, mat] of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * scale, h * scale, 7), mat);
    cone.position.y = py * scale;
    cone.castShadow = true;
    cone.receiveShadow = true;
    canopy.add(cone);
  }
  g.add(canopy);
  animated.push({ obj: canopy, kind: 'sway', phase, baseY: 0 });
  return g;
}

/** Ancient Arnor/Moria weathered stone ruin archway & broken columns */
function buildStoneRuinArch3D(scale: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = rotY;
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.13 * scale, 0.52 * scale, 0.13 * scale), RUIN_STONE_MAT);
  p1.position.set(-0.22 * scale, 0.26 * scale, 0);
  p1.castShadow = true;
  g.add(p1);

  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.13 * scale, 0.38 * scale, 0.13 * scale), RUIN_STONE_MAT);
  p2.position.set(0.22 * scale, 0.19 * scale, 0);
  p2.castShadow = true;
  g.add(p2);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.62 * scale, 0.11 * scale, 0.15 * scale), RUIN_STONE_MAT);
  lintel.position.set(-0.04 * scale, 0.50 * scale, 0);
  lintel.rotation.z = -0.14;
  lintel.castShadow = true;
  g.add(lintel);

  const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 * scale, 0), MOSS_ROCK_MAT);
  rubble.position.set(0.16 * scale, 0.06 * scale, 0.12 * scale);
  g.add(rubble);
  return g;
}

/** Graceful Elven pavilion with marble columns & glowing teal-silver dome */
function buildElvenPavilion3D(scale: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * scale, 0.46 * scale, 0.10 * scale, 8), ELVEN_MARBLE_MAT);
  base.position.y = 0.05 * scale;
  base.receiveShadow = true;
  g.add(base);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * scale, 0.038 * scale, 0.48 * scale, 8), ELVEN_MARBLE_MAT);
    col.position.set(Math.cos(a) * 0.32 * scale, 0.34 * scale, Math.sin(a) * 0.32 * scale);
    col.castShadow = true;
    g.add(col);
  }
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.38 * scale, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    ELVEN_DOME_MAT
  );
  dome.position.y = 0.56 * scale;
  dome.castShadow = true;
  g.add(dome);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.05 * scale, 0.22 * scale, 8), ELVEN_MARBLE_MAT);
  spire.position.y = 1.02 * scale;
  g.add(spire);
  return g;
}

/** Arched medieval stone bridge with low side parapets */
function buildStoneBridge3D(scale: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = rotY;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.86 * scale, 0.09 * scale, 0.42 * scale), RUIN_STONE_MAT);
  deck.position.y = 0.14 * scale;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  for (const sz of [-0.19, 0.19]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.86 * scale, 0.15 * scale, 0.06 * scale), RUIN_STONE_MAT);
    wall.position.set(0, 0.24 * scale, sz * scale);
    wall.castShadow = true;
    g.add(wall);
  }
  return g;
}

/** Glowing Moria / Cavern crystal cluster */
function buildCaveCrystal3D(scale: number, hexColor: string): THREE.Group {
  const g = new THREE.Group();
  const c = new THREE.Color(hexColor || '#58c4e8');
  const mat = new THREE.MeshStandardMaterial({
    color: c,
    emissive: c,
    emissiveIntensity: 1.15,
    roughness: 0.22,
    metalness: 0.2,
  });
  const spikes: Array<[number, number, number, number, number]> = [
    [0, 0.24, 0, 0.07, 0.48],
    [0.10, 0.17, 0.06, 0.05, 0.34],
    [-0.09, 0.15, -0.05, 0.045, 0.30],
  ];
  for (const [px, py, pz, r, h] of spikes) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r * scale, h * scale, 5), mat);
    m.position.set(px * scale, py * scale, pz * scale);
    m.rotation.z = px * 1.4;
    m.rotation.x = pz * 1.2;
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

export const PROTOTYPE_DIORAMA_TILES = new Set(['101A', '203B', '300B']);

/**
 * Builds rich 3D Diorama scenery for ANY Journey tile:
 * - Handcrafted bespoke layouts for 101A, 203B, 300B
 * - Rich multi-part 3D builders driven by `manifestProps` for all other 80 Journey tiles
 * Every placed prop is also pushed into `outProps` so Board3DView can dynamically clear
 * scenery underneath any Hero miniature (ensuring Hero & glowing base ALWAYS have priority!).
 */
export function createRichDioramaForTile(
  tileKey: string,
  planeW: number,
  planeH: number,
  animated: DioramaAnimatedItem[],
  manifestProps?: SceneryProp[],
  outProps?: THREE.Object3D[]
): THREE.Group | null {
  const key = tileKey.toUpperCase();
  if (key.startsWith('C')) return null; // Battle boards use placeable 3D battle terrains

  const group = new THREE.Group();
  const place = (obj: THREE.Object3D, u: number, v: number, y = 0.10) => {
    obj.position.set((u - 0.5) * planeW, y, (v - 0.5) * planeH);
    group.add(obj);
    if (outProps) outProps.push(obj);
  };

  if (key === '101A') {
    place(buildRichOak3D(1.05, false, 0.4, animated), 0.24, 0.43, 0.12);
    place(buildRichOak3D(0.92, false, 1.7, animated), 0.47, 0.29, 0.14);
    place(buildRichOak3D(1.0, false, 2.8, animated), 0.39, 0.66, 0.12);
    place(buildRichOak3D(0.88, false, 3.6, animated), 0.72, 0.14, 0.14);
    place(buildRichOak3D(0.95, false, 4.9, animated), 0.68, 0.53, 0.12);

    place(buildBushCluster3D(1.15, true), 0.14, 0.76, 0.10);
    place(buildBushCluster3D(0.9, true), 0.84, 0.50, 0.10);
    place(buildBushCluster3D(0.85, true), 0.36, 0.90, 0.10);

    place(buildRockOutcrop3D(0.95, 0.5), 0.26, 0.54, 0.10);
    place(buildRockOutcrop3D(0.85, 2.1), 0.23, 0.87, 0.10);
    place(buildRockOutcrop3D(0.75, 1.2), 0.58, 0.14, 0.10);

    place(buildCampfire3D(animated), 0.59, 0.42, 0.10);
    return group;
  }

  if (key === '203B') {
    place(buildRichOak3D(1.05, false, 0.6, animated), 0.32, 0.24, 0.14);
    place(buildRichOak3D(1.1, false, 1.9, animated), 0.44, 0.22, 0.14);
    place(buildRichOak3D(0.95, false, 3.1, animated), 0.87, 0.51, 0.12);
    place(buildRichOak3D(0.9, false, 4.4, animated), 0.85, 0.83, 0.12);
    place(buildRichOak3D(0.85, false, 5.2, animated), 0.47, 0.10, 0.14);

    place(buildBushCluster3D(1.05, true), 0.13, 0.44, 0.10);
    place(buildBushCluster3D(1.0, true), 0.64, 0.30, 0.10);
    place(buildBushCluster3D(0.95, true), 0.66, 0.58, 0.10);
    place(buildBushCluster3D(1.05, true), 0.90, 0.72, 0.10);

    place(buildWoodenFence3D(0.65, 0.42), 0.71, 0.43, 0.10);
    place(buildWoodenFence3D(0.55, -1.25), 0.72, 0.57, 0.10);

    place(buildRockOutcrop3D(0.95, 0.8), 0.71, 0.26, 0.10);
    place(buildRockOutcrop3D(0.85, 2.3), 0.62, 0.64, 0.10);

    const mist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.85, 0.18, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xc5e87a,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    place(mist, 0.28, 0.60, 0.20);
    animated.push({ obj: mist, kind: 'mist', phase: 0.8, baseY: 0.20 });
    return group;
  }

  if (key === '300B') {
    place(buildBreeHouse3D(0.92, 0.35, false), 0.11, 0.23, 0.12);
    place(buildBreeHouse3D(0.90, -0.55, false), 0.13, 0.34, 0.12);
    place(buildBreeHouse3D(1.18, 0.22, false), 0.30, 0.19, 0.13);

    place(buildBreeHouse3D(0.95, -0.35, false), 0.56, 0.15, 0.13);
    place(buildBreeHouse3D(1.05, 0.48, false), 0.63, 0.11, 0.13);
    place(buildBreeHouse3D(0.85, 0.15, false), 0.66, 0.19, 0.13);
    place(buildBreeHouse3D(0.96, -0.45, false), 0.80, 0.29, 0.12);

    place(buildBreeHouse3D(0.95, 0.12, false), 0.18, 0.60, 0.12);
    place(buildBreeHouse3D(1.08, -0.22, true), 0.40, 0.62, 0.13);
    place(buildBreeHouse3D(0.86, 0.18, true), 0.46, 0.60, 0.13);
    place(buildBreeHouse3D(0.92, -0.42, true), 0.51, 0.77, 0.12);
    place(buildBreeHouse3D(1.02, 0.28, false), 0.62, 0.71, 0.12);

    place(buildVillageWell3D(0.95), 0.50, 0.40, 0.12);
    place(buildWoodenFence3D(0.70, 0.72), 0.53, 0.24, 0.10);
    place(buildWoodenFence3D(0.68, 0.35), 0.44, 0.83, 0.10);

    place(buildRichOak3D(0.82, false, 0.9, animated), 0.25, 0.43, 0.12);
    place(buildRichOak3D(0.85, false, 2.2, animated), 0.52, 0.36, 0.12);
    place(buildBushCluster3D(0.9, true), 0.23, 0.34, 0.10);
    place(buildBushCluster3D(0.9, true), 0.49, 0.45, 0.10);
    place(buildBushCluster3D(0.85, true), 0.54, 0.71, 0.10);
    place(buildRockOutcrop3D(0.85, 1.1), 0.10, 0.55, 0.10);
    place(buildRockOutcrop3D(0.95, 2.4), 0.35, 0.67, 0.10);
    return group;
  }

  // All other 80 Journey tiles: rich multi-part 3D builders driven by each tile's exact artwork manifest!
  if (!manifestProps || manifestProps.length === 0) return null;

  for (let i = 0; i < manifestProps.length; i++) {
    const [u, v, type, rawScale, hexColor, rotRad] = manifestProps[i];
    const s = Math.min(1.25, Math.max(0.7, rawScale || 0.95));
    const phase = u * 19 + v * 11 + i * 0.7;

    if (type === 'h') {
      const isSlate = Boolean(hexColor && (hexColor.toLowerCase().includes('7') || hexColor.toLowerCase().includes('8') || hexColor.toLowerCase().includes('6')));
      place(buildBreeHouse3D(s * 0.95, rotRad || (i % 3) * 0.4 - 0.4, isSlate), u, v, 0.12);
    } else if (type === 'e') {
      place(buildElvenPavilion3D(s * 1.05), u, v, 0.12);
    } else if (type === 'w') {
      place(buildStoneRuinArch3D(s * 1.0, rotRad || (i * 0.9)), u, v, 0.11);
    } else if (type === 'b') {
      place(buildStoneBridge3D(s * 1.05, rotRad || 0), u, v, 0.10);
    } else if (type === 'c') {
      place(buildCaveCrystal3D(s * 1.0, hexColor), u, v, 0.11);
    } else if (type === 'p') {
      place(buildRichPine3D(s * 0.92, phase, animated), u, v, 0.12);
    } else if (type === 'o') {
      place(buildRichOak3D(s * 0.90, false, phase, animated), u, v, 0.12);
    } else if (type === 'a') {
      if (i % 2 === 0) {
        place(buildBushCluster3D(s * 0.95, true), u, v, 0.10);
      } else {
        place(buildRichOak3D(s * 0.85, true, phase, animated), u, v, 0.12);
      }
    } else if (type === 'r') {
      place(buildRockOutcrop3D(s * 0.90, rotRad || i * 1.3), u, v, 0.10);
    }
  }

  return group;
}

const PASSAGE_GLOW_MAT = new THREE.MeshStandardMaterial({
  color: 0xffdf7a,
  emissive: new THREE.Color(0xf59e0b),
  emissiveIntensity: 1.5,
  roughness: 0.3,
});

/**
 * Highlights every open passage edge (white border + arrow △) on special black-border subterranean tiles
 * with a crisp glowing golden threshold bar & directional arrow chevron so valid entrances are unmistakable.
 */
export function createPassageHighlights3D(
  asset: BuiltinTileAsset,
  openEdges: number[]
): THREE.Group | null {
  if (!asset.edges || openEdges.length === 0) return null;
  const group = new THREE.Group();

  // Triangular arrow chevron geometry (pointing along +X in local space)
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0.22, 0);
  arrowShape.lineTo(-0.12, 0.16);
  arrowShape.lineTo(-0.04, 0);
  arrowShape.lineTo(-0.12, -0.16);
  arrowShape.closePath();
  const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, { depth: 0.04, bevelEnabled: false });
  arrowGeo.rotateX(-Math.PI / 2);

  for (const idx of openEdges) {
    const edge = asset.edges[idx];
    if (!edge) continue;
    const [mx, my, nIdx] = edge;
    const rad = ((NORMALS_DEG[nIdx] ?? 0) * Math.PI) / 180;
    const nx = Math.cos(rad);
    const nz = Math.sin(rad);

    const ex = mx * WORLD_TILE_SCALE * SCALE;
    const ez = my * WORLD_TILE_SCALE * SCALE;

    // Glowing threshold bar right on the passage edge
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.78), PASSAGE_GLOW_MAT);
    bar.position.set(ex - nx * 0.04, 0.17, ez - nz * 0.04);
    bar.rotation.y = -rad;
    group.add(bar);

    // Glowing outward-pointing chevron right inside the edge
    const arrow = new THREE.Mesh(arrowGeo, PASSAGE_GLOW_MAT);
    arrow.position.set(ex - nx * 0.28, 0.19, ez - nz * 0.28);
    arrow.rotation.y = -rad;
    group.add(arrow);
  }

  return group;
}

let cachedDarknessTexture: THREE.CanvasTexture | null = null;
function getDarknessEmblemTexture(): THREE.CanvasTexture {
  if (cachedDarknessTexture) return cachedDarknessTexture;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;

  // Hexagonal dark-violet emblem with glowing silver-violet border
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#3b1d5e');
  grad.addColorStop(0.7, '#181024');
  grad.addColorStop(1, '#09060f');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#c4b5fd';
  ctx.stroke();

  // Official-style hooded wraith / Darkness silhouette inside the hexagon
  ctx.fillStyle = '#e9d5ff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.56);
  ctx.quadraticCurveTo(cx + r * 0.44, cy - r * 0.1, cx + r * 0.36, cy + r * 0.52);
  ctx.lineTo(cx, cy + r * 0.34);
  ctx.lineTo(cx - r * 0.36, cy + r * 0.52);
  ctx.quadraticCurveTo(cx - r * 0.44, cy - r * 0.1, cx, cy - r * 0.56);
  ctx.closePath();
  ctx.fill();

  // Dark inner hood void + glowing violet eyes
  ctx.fillStyle = '#120a1e';
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.06, r * 0.19, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#c084fc';
  ctx.beginPath();
  ctx.arc(cx - r * 0.08, cy - r * 0.06, r * 0.045, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.08, cy - r * 0.06, r * 0.045, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedDarknessTexture = tex;
  return tex;
}

/**
 * Adds a mysterious Darkness (Ténèbres) atmosphere over a tile:
 * - Drifting dark-violet shadow mist & moody violet glow
 * - Prominent 3D Hexagonal Darkness Emblem mounted right on the outer edge of the tile!
 */
export function createDarknessEffect3D(
  asset: BuiltinTileAsset,
  planeW: number,
  planeH: number,
  animated: DioramaAnimatedItem[]
): THREE.Group {
  const group = new THREE.Group();

  // 1) Creeping dark-violet shadow shroud over the tile
  const shroudMat = new THREE.MeshBasicMaterial({
    color: 0x3b1764,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shroud = new THREE.Mesh(
    new THREE.CylinderGeometry(Math.min(planeW, planeH) * 0.34, Math.min(planeW, planeH) * 0.44, 0.24, 18, 1, true),
    shroudMat
  );
  shroud.position.y = 0.28;
  group.add(shroud);
  animated.push({ obj: shroud, kind: 'mist', phase: 1.7, baseY: 0.28 });

  // Subtle dark-violet atmospheric point light
  const darkLight = new THREE.PointLight(0x8b5cf6, 1.5, 5.2);
  darkLight.position.set(0, 0.85, 0);
  group.add(darkLight);

  // 2) Prominent 3D Darkness Emblem Medallion mounted on the outer edge of the tile
  let anchorX = 0;
  let anchorZ = -planeH * 0.42;
  let anchorAngle = 0;
  if (asset.edges && asset.edges.length > 0) {
    // Pick a clean outer edge near the top/front of the tile
    const edge = asset.edges[0];
    const [mx, my, nIdx] = edge;
    const rad = ((NORMALS_DEG[nIdx] ?? 0) * Math.PI) / 180;
    anchorX = mx * WORLD_TILE_SCALE * SCALE - Math.cos(rad) * 0.14;
    anchorZ = my * WORLD_TILE_SCALE * SCALE - Math.sin(rad) * 0.14;
    anchorAngle = -rad + Math.PI / 2;
  }

  const badgeGroup = new THREE.Group();
  badgeGroup.position.set(anchorX, 0.16, anchorZ);
  badgeGroup.rotation.y = anchorAngle;

  // Metallic dark-violet mounting post on the tile edge
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 0.72, 8),
    new THREE.MeshStandardMaterial({ color: 0x2e1065, metalness: 0.65, roughness: 0.3 })
  );
  post.position.y = 0.36;
  badgeGroup.add(post);

  // Double-sided hexagonal Darkness emblem floating at the top of the edge post
  const emblemTex = getDarknessEmblemTexture();
  const emblemGeo = new THREE.CircleGeometry(0.36, 6);
  const emblemMat = new THREE.MeshBasicMaterial({
    map: emblemTex,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const emblem = new THREE.Mesh(emblemGeo, emblemMat);
  emblem.position.y = 0.82;
  badgeGroup.add(emblem);

  // Glowing violet halo ring around the Darkness medallion
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.41, 6),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  halo.position.y = 0.82;
  badgeGroup.add(halo);

  group.add(badgeGroup);
  return group;
}

let cachedDifficultTileTex: THREE.Texture | null = null;
function getDifficultTileEmblemTexture(): THREE.Texture {
  if (cachedDifficultTileTex) return cachedDifficultTileTex;
  const tex = new THREE.TextureLoader().load('./assets/tokens/difficult.webp');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedDifficultTileTex = tex;
  return tex;
}

/**
 * Builds the 3D Difficult Terrain ("Sol accidenté") atmosphere & edge-mounted official medallion
 * matching the Darkness effect style, with warm ochre/amber ground aura + jagged rocky crags.
 */
export function createDifficultTerrainEffect3D(
  asset: BuiltinTileAsset,
  planeW: number,
  planeH: number,
  animated: DioramaAnimatedItem[],
  hasDarknessToo = false
): THREE.Group {
  const group = new THREE.Group();

  // 1) Warm ochre-amber dusty aura ring along the tile so Difficult Terrain is unmistakable
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xd97706,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(Math.min(planeW, planeH) * 0.32, Math.min(planeW, planeH) * 0.42, 0.20, 18, 1, true),
    auraMat
  );
  aura.position.y = 0.22;
  group.add(aura);
  animated.push({ obj: aura, kind: 'mist', phase: 3.1, baseY: 0.22 });

  // Subtle warm amber point light
  const diffLight = new THREE.PointLight(0xf59e0b, 1.15, 4.6);
  diffLight.position.set(0, 0.72, 0);
  group.add(diffLight);

  // 2) Prominent 3D Official Difficult Terrain Medallion mounted on an outer edge of the tile
  let anchorX = 0;
  let anchorZ = planeH * 0.42;
  let anchorAngle = 0;
  if (asset.edges && asset.edges.length > 0) {
    // Pick an opposite edge when Darkness is also active so both emblems never overlap!
    const edgeIdx = hasDarknessToo ? Math.floor(asset.edges.length / 2) : 0;
    const edge = asset.edges[edgeIdx] || asset.edges[0];
    const [mx, my, nIdx] = edge;
    const rad = ((NORMALS_DEG[nIdx] ?? 0) * Math.PI) / 180;
    anchorX = mx * WORLD_TILE_SCALE * SCALE - Math.cos(rad) * 0.14;
    anchorZ = my * WORLD_TILE_SCALE * SCALE - Math.sin(rad) * 0.14;
    anchorAngle = -rad + Math.PI / 2;
  }

  const badgeGroup = new THREE.Group();
  badgeGroup.position.set(anchorX, 0.16, anchorZ);
  badgeGroup.rotation.y = anchorAngle;

  // Bronze/stone mounting post on the tile edge (same crisp silhouette as Darkness, slightly lower)
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.042, 0.62, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3810, metalness: 0.55, roughness: 0.35 })
  );
  post.position.y = 0.31;
  badgeGroup.add(post);

  // Small cluster of jagged rocky crags around the post base
  const cragMat = new THREE.MeshStandardMaterial({ color: 0x785a3a, roughness: 0.92, flatShading: true });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const crag = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 5), cragMat);
    crag.position.set(Math.cos(a) * 0.14, 0.11, Math.sin(a) * 0.14);
    crag.rotation.set(0.15, a, -0.12);
    badgeGroup.add(crag);
  }

  // Double-sided official Difficult Terrain medallion at the top of the post
  const emblemTex = getDifficultTileEmblemTexture();
  const emblemMat = new THREE.MeshBasicMaterial({
    map: emblemTex,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.36, 6), emblemMat);
  emblem.position.y = 0.72;
  badgeGroup.add(emblem);

  // Glowing golden-amber hexagonal halo ring
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.41, 6),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    })
  );
  halo.position.y = 0.72;
  badgeGroup.add(halo);

  group.add(badgeGroup);
  return group;
}

const origTileImageCache = new Map<string, Promise<HTMLImageElement | null>>();
const zoneOverlayTexCache = new Map<string, THREE.CanvasTexture>();

function loadOrigTileImageCached(src: string): Promise<HTMLImageElement | null> {
  const existing = origTileImageCache.get(src);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  origTileImageCache.set(src, p);
  return p;
}

export function preloadOrigTileImage(src: string): void {
  void loadOrigTileImageCached(src);
}

/**
 * Computes a transparent RGBA CanvasTexture highlighting the ENTIRE affected zone(s)
 * with a glowing orange contour (Difficult Terrain / Sol accidenté) or glowing violet contour
 * (Darkness / Ténèbres), segmented directly from the tile's printed zone divider lines & silhouette.
 */
function getZoneContourOverlayTexture(
  tileKey: string,
  origTileSrc: string,
  effects: Array<{ kind: 'darkness' | 'difficult'; u: number; v: number }>,
  flagU = 0.5,
  flagV = 0.5,
  onUpdated?: () => void
): THREE.CanvasTexture {
  const sig =
    tileKey +
    '|' +
    effects
      .map((e) => `${e.kind}:${e.u.toFixed(3)},${e.v.toFixed(3)}`)
      .sort()
      .join(';');
  const cached = zoneOverlayTexCache.get(sig);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 360;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  zoneOverlayTexCache.set(sig, tex);

  loadOrigTileImageCached(origTileSrc).then((img) => {
    if (!img) return;
    const iw = img.naturalWidth || 512;
    const ih = img.naturalHeight || 512;
    const maxDim = 360;
    const scale = maxDim / Math.max(iw, ih);
    const w = Math.max(32, Math.round(iw * scale));
    const h = Math.max(32, Math.round(ih * scale));

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sctx = srcCanvas.getContext('2d');
    if (!sctx) return;
    sctx.drawImage(img, 0, 0, w, h);
    const orig = sctx.getImageData(0, 0, w, h).data;

    // 1) Precompute luminance + integral image for O(1) local contrast on shadowed zone divider lines
    const total = w * h;
    const lumArr = new Float32Array(total);
    const satArr = new Uint8Array(total);
    const integ = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const r = orig[i * 4];
        const g = orig[i * 4 + 1];
        const b = orig[i * 4 + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        lumArr[i] = lum;
        satArr[i] = Math.max(r, g, b) - Math.min(r, g, b);
        rowSum += lum;
        integ[(y + 1) * (w + 1) + (x + 1)] = integ[y * (w + 1) + (x + 1)] + rowSum;
      }
    }

    // 2) Detect candidate bright-neutral pixels (zone divider lines, compass, AND stone floors/snow)
    const cand = new Uint8Array(total);
    const Ravg = 6;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (orig[i * 4 + 3] < 140) continue;
        const r = orig[i * 4];
        const g = orig[i * 4 + 1];
        const b = orig[i * 4 + 2];
        const lum = lumArr[i];
        const sat = satArr[i];
        const x0 = Math.max(0, x - Ravg);
        const x1 = Math.min(w - 1, x + Ravg);
        const y0 = Math.max(0, y - Ravg);
        const y1 = Math.min(h - 1, y + Ravg);
        const area = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sum =
          integ[(y1 + 1) * (w + 1) + (x1 + 1)] -
          integ[y0 * (w + 1) + (x1 + 1)] -
          integ[(y1 + 1) * (w + 1) + x0] +
          integ[y0 * (w + 1) + x0];
        const localAvg = sum / area;

        if (
          (lum > 110 && sat < 58 && b >= 70 && r >= g - 12 && r >= b - 8) ||
          (lum > 140 && b >= 76 && sat < 86) ||
          (lum > 76 && sat < 42 && b >= 50 && r >= g - 10 && r >= b - 8 && lum - localAvg > 15)
        ) {
          cand[i] = 1;
        }
      }
    }

    // 3) Morphological Top-Hat: remove thick bright stone floors / snowfields / cliff faces from the barrier
    //    so stone dungeon tiles (like 312B) flood their ENTIRE zone, while thin 3-6px divider lines stay sealed!
    const cInteg = new Int32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      for (let x = 0; x < w; x++) {
        rowSum += cand[y * w + x];
        cInteg[(y + 1) * (w + 1) + (x + 1)] = cInteg[y * (w + 1) + (x + 1)] + rowSum;
      }
    }

    const thickCore = new Uint8Array(total);
    const Rb = 5;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!cand[i]) continue;
        const x0 = Math.max(0, x - Rb);
        const x1 = Math.min(w - 1, x + Rb);
        const y0 = Math.max(0, y - Rb);
        const y1 = Math.min(h - 1, y + Rb);
        const area = (x1 - x0 + 1) * (y1 - y0 + 1);
        const cnt =
          cInteg[(y1 + 1) * (w + 1) + (x1 + 1)] -
          cInteg[y0 * (w + 1) + (x1 + 1)] -
          cInteg[(y1 + 1) * (w + 1) + x0] +
          cInteg[y0 * (w + 1) + x0];
        if (cnt / area > 0.62) {
          thickCore[i] = 1;
        }
      }
    }

    const thickMask = new Uint8Array(total);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        let hit = thickCore[i];
        if (!hit) {
          for (let dy = -4; dy <= 4 && !hit; dy++) {
            for (let dx = -4; dx <= 4 && !hit; dx++) {
              if (dx * dx + dy * dy > 16) continue;
              const nx = x + dx;
              const ny = y + dy;
              if (nx >= 0 && nx < w && ny >= 0 && ny < h && thickCore[ny * w + nx]) hit = 1;
            }
          }
        }
        thickMask[i] = hit;
      }
    }

    // 4) Build final thin-line barrier + keep compass hub sealed so divider intersections never leak!
    const rawBarrier = new Uint8Array(total);
    const compX = Math.round(flagU * w);
    const compY = Math.round(flagV * h);
    const compR2 = 28 * 28;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (orig[i * 4 + 3] < 140) {
          rawBarrier[i] = 1;
        } else if (cand[i] && !thickMask[i]) {
          rawBarrier[i] = 1;
        } else if (cand[i] && (x - compX) * (x - compX) + (y - compY) * (y - compY) <= compR2) {
          rawBarrier[i] = 1;
        }
      }
    }

    // Dilate barrier by 3px (r^2 <= 10) to bridge any tiny anti-aliased shadow gaps in divider lines
    const barrier = new Uint8Array(total);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (rawBarrier[i]) {
          barrier[i] = 1;
          continue;
        }
        let near = 0;
        for (let dy = -3; dy <= 3 && !near; dy++) {
          for (let dx = -3; dx <= 3 && !near; dx++) {
            if (dx * dx + dy * dy > 10) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < w && ny >= 0 && ny < h && rawBarrier[ny * w + nx]) near = 1;
          }
        }
        barrier[i] = near;
      }
    }

    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = w;
    tmpCanvas.height = h;
    const tctx = tmpCanvas.getContext('2d');
    const ctx = canvas.getContext('2d');
    if (!tctx || !ctx) return;
    const outImg = tctx.createImageData(w, h);
    const out = outImg.data;
    const q = new Int32Array(total);

    const runFlood = (startX: number, startY: number) => {
      const m = new Uint8Array(total);
      let head = 0;
      let tail = 0;
      const si = startY * w + startX;
      if (!barrier[si]) {
        m[si] = 1;
        q[tail++] = si;
      }
      while (head < tail) {
        const cur = q[head++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx > 0 && !m[cur - 1] && !barrier[cur - 1]) {
          m[cur - 1] = 1;
          q[tail++] = cur - 1;
        }
        if (cx + 1 < w && !m[cur + 1] && !barrier[cur + 1]) {
          m[cur + 1] = 1;
          q[tail++] = cur + 1;
        }
        if (cy > 0 && !m[cur - w] && !barrier[cur - w]) {
          m[cur - w] = 1;
          q[tail++] = cur - w;
        }
        if (cy + 1 < h && !m[cur + w] && !barrier[cur + w]) {
          m[cur + w] = 1;
          q[tail++] = cur + w;
        }
      }
      return { m, count: tail };
    };

    for (const ze of effects) {
      const baseSx = Math.min(w - 1, Math.max(0, Math.round(ze.u * w)));
      const baseSy = Math.min(h - 1, Math.max(0, Math.round(ze.v * h)));

      let best = !barrier[baseSy * w + baseSx]
        ? runFlood(baseSx, baseSy)
        : { m: new Uint8Array(total), count: 0 };

      // If seed landed inside the printed medallion hex ring or a narrow dark border strip, spiral outward to enter the zone!
      if (best.count < 2500) {
        for (const rad of [14, 22, 30, 38]) {
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            const nx = Math.round(baseSx + Math.cos(ang) * rad);
            const ny = Math.round(baseSy + Math.sin(ang) * rad);
            if (nx < 0 || nx >= w || ny < 0 || ny >= h || barrier[ny * w + nx]) continue;
            const res = runFlood(nx, ny);
            if (res.count > best.count) best = res;
            if (best.count >= 3500) break;
          }
          if (best.count >= 3500) break;
        }
      }

      if (best.count < 100) continue;
      const mask = best.m;

      // Morphological closing (dilate 5px -> fill interior holes -> erode 2px on interior edges)
      // so internal dungeon gears/railings/rocks are smoothly swallowed while outer tile edges & divider lines stay crisp!
      const dilated = new Uint8Array(total);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (orig[i * 4 + 3] < 140) continue;
          let hit = mask[i];
          if (!hit) {
            for (let dy = -5; dy <= 5 && !hit; dy++) {
              for (let dx = -5; dx <= 5 && !hit; dx++) {
                if (dx * dx + dy * dy > 25) continue;
                const nx = x + dx;
                const ny = y + dy;
                if (nx >= 0 && nx < w && ny >= 0 && ny < h && mask[ny * w + nx]) hit = 1;
              }
            }
          }
          dilated[i] = hit;
        }
      }

      // Fill interior holes (bright rocks/gears/medallions inside the zone)
      const outside = new Uint8Array(total);
      let oh = 0;
      let ot = 0;
      for (let x = 0; x < w; x++) {
        if (!dilated[x]) {
          outside[x] = 1;
          q[ot++] = x;
        }
        const bot = (h - 1) * w + x;
        if (!dilated[bot] && !outside[bot]) {
          outside[bot] = 1;
          q[ot++] = bot;
        }
      }
      for (let y = 0; y < h; y++) {
        const l = y * w;
        if (!dilated[l] && !outside[l]) {
          outside[l] = 1;
          q[ot++] = l;
        }
        const rIdx = y * w + (w - 1);
        if (!dilated[rIdx] && !outside[rIdx]) {
          outside[rIdx] = 1;
          q[ot++] = rIdx;
        }
      }
      while (oh < ot) {
        const cur = q[oh++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx > 0 && !dilated[cur - 1] && !outside[cur - 1]) {
          outside[cur - 1] = 1;
          q[ot++] = cur - 1;
        }
        if (cx + 1 < w && !dilated[cur + 1] && !outside[cur + 1]) {
          outside[cur + 1] = 1;
          q[ot++] = cur + 1;
        }
        if (cy > 0 && !dilated[cur - w] && !outside[cur - w]) {
          outside[cur - w] = 1;
          q[ot++] = cur - w;
        }
        if (cy + 1 < h && !dilated[cur + w] && !outside[cur + w]) {
          outside[cur + w] = 1;
          q[ot++] = cur + w;
        }
      }
      for (let i = 0; i < total; i++) {
        if (!outside[i] && orig[i * 4 + 3] >= 140) dilated[i] = 1;
      }

      // Erode 2px against interior non-zone pixels (keeps crisp outer tile border!)
      const finalMask = new Uint8Array(total);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!dilated[i]) continue;
          let keep = 1;
          for (let dy = -2; dy <= 2 && keep; dy++) {
            for (let dx = -2; dx <= 2 && keep; dx++) {
              if (dx * dx + dy * dy > 5) continue;
              const nx = x + dx;
              const ny = y + dy;
              if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                const ni = ny * w + nx;
                if (!dilated[ni] && orig[ni * 4 + 3] >= 140) keep = 0;
              }
            }
          }
          finalMask[i] = keep;
        }
      }

      // Compute inner distance transform (0..7px from zone border) for crisp glowing perimeter
      const borderDist = new Uint8Array(total);
      borderDist.fill(255);
      let bh = 0;
      let bt = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!finalMask[i]) continue;
          const isEdge =
            x === 0 ||
            x === w - 1 ||
            y === 0 ||
            y === h - 1 ||
            !finalMask[i - 1] ||
            !finalMask[i + 1] ||
            !finalMask[i - w] ||
            !finalMask[i + w];
          if (isEdge) {
            borderDist[i] = 0;
            q[bt++] = i;
          }
        }
      }
      while (bh < bt) {
        const cur = q[bh++];
        const d = borderDist[cur];
        if (d >= 7) continue;
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx > 0 && finalMask[cur - 1] && borderDist[cur - 1] > d + 1) {
          borderDist[cur - 1] = d + 1;
          q[bt++] = cur - 1;
        }
        if (cx + 1 < w && finalMask[cur + 1] && borderDist[cur + 1] > d + 1) {
          borderDist[cur + 1] = d + 1;
          q[bt++] = cur + 1;
        }
        if (cy > 0 && finalMask[cur - w] && borderDist[cur - w] > d + 1) {
          borderDist[cur - w] = d + 1;
          q[bt++] = cur - w;
        }
        if (cy + 1 < h && finalMask[cur + w] && borderDist[cur + w] > d + 1) {
          borderDist[cur + w] = d + 1;
          q[bt++] = cur + w;
        }
      }

      const isDark = ze.kind === 'darkness';
      // Vibrant violet for Darkness (Ténèbres), vibrant orange-amber for Difficult Terrain (Sol accidenté)
      const colR = isDark ? 168 : 249;
      const colG = isDark ? 85 : 115;
      const colB = isDark ? 247 : 22;

      for (let i = 0; i < total; i++) {
        if (!finalMask[i]) continue;
        const d = borderDist[i];
        let alpha = isDark ? 0.14 : 0.10;
        if (d === 0 || d === 1) alpha = 0.92;
        else if (d === 2) alpha = 0.72;
        else if (d === 3) alpha = 0.45;
        else if (d === 4) alpha = 0.26;
        else if (d === 5) alpha = 0.16;

        const aByte = Math.round(alpha * 255);
        // Composite cleanly if two effects overlap (keep stronger contour)
        if (aByte >= out[i * 4 + 3]) {
          out[i * 4] = colR;
          out[i * 4 + 1] = colG;
          out[i * 4 + 2] = colB;
          out[i * 4 + 3] = aByte;
        }
      }
    }

    tctx.putImageData(outImg, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(tmpCanvas, 0, 0, canvas.width, canvas.height);
    tex.needsUpdate = true;
    onUpdated?.();
  });

  return tex;
}

/**
 * Builds a terrain-hugging 3D overlay mesh that drapes glowing orange (Difficult Terrain)
 * and glowing violet (Darkness) contours around the exact perimeter of each affected zone.
 */
export function createZoneContourOverlay3D(
  tileKey: string,
  origTileSrc: string,
  heightTex: THREE.Texture | null,
  planeW: number,
  planeH: number,
  effects: Array<{ kind: 'darkness' | 'difficult'; u: number; v: number }>,
  flagU = 0.5,
  flagV = 0.5
): THREE.Mesh {
  const segs = heightTex ? 128 : 1;
  const geo = new THREE.PlaneGeometry(planeW, planeH, segs, segs);
  let matRef: THREE.Material | null = null;
  const overlayTex = getZoneContourOverlayTexture(tileKey, origTileSrc, effects, flagU, flagV, () => {
    overlayTex.needsUpdate = true;
    if (matRef) matRef.needsUpdate = true;
  });
  const mat = heightTex
    ? new THREE.MeshStandardMaterial({
        map: overlayTex,
        displacementMap: heightTex,
        displacementScale: 0.90,
        displacementBias: -0.28,
        transparent: true,
        depthWrite: false,
        roughness: 0.45,
        metalness: 0.05,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: overlayTex,
        emissiveIntensity: 0.55,
      })
    : new THREE.MeshBasicMaterial({
        map: overlayTex,
        transparent: true,
        depthWrite: false,
      });
  matRef = mat;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.105; // hugs right on top of the terrain surface (y=0.08) with zero z-fighting!
  mesh.renderOrder = 4;
  return mesh;
}

/**
 * Localized per-zone 3D Darkness ("Ténèbres") OR Difficult Terrain ("Sol accidenté") medallion pin.
 * Placed precisely at normalized (u, v) on each affected zone (paired with createZoneContourOverlay3D
 * which highlights the full perimeter of the zone in glowing orange or violet).
 */
export function createZoneEffect3D(
  kind: 'darkness' | 'difficult',
  u: number,
  v: number,
  planeW: number,
  planeH: number,
  _animated: DioramaAnimatedItem[]
): THREE.Group {
  const group = new THREE.Group();
  const lx = (u - 0.5) * planeW;
  const lz = (v - 0.5) * planeH;
  group.position.set(lx, 0.14, lz);

  const isDark = kind === 'darkness';
  const haloColor = isDark ? 0xa855f7 : 0xf97316;
  const postColor = isDark ? 0x2e1065 : 0x5c3810;

  // Compact metallic post + double-sided official medallion right at the zone
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.030, 0.46, 8),
    new THREE.MeshStandardMaterial({ color: postColor, metalness: 0.55, roughness: 0.35 })
  );
  post.position.y = 0.23;
  group.add(post);

  const emblemTex = isDark ? getDarknessEmblemTexture() : getDifficultTileEmblemTexture();
  const emblem = new THREE.Mesh(
    new THREE.CircleGeometry(0.27, 6),
    new THREE.MeshBasicMaterial({
      map: emblemTex,
      transparent: true,
      side: THREE.DoubleSide,
    })
  );
  emblem.position.y = 0.54;
  group.add(emblem);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.32, 6),
    new THREE.MeshBasicMaterial({
      color: haloColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    })
  );
  halo.position.y = 0.54;
  group.add(halo);

  return group;
}

/**
 * Builds the official floating cliff-island plinth + scenic perimeter diorama for Battle Maps:
 * - C1A / C1B: Clean minimalist floating earthen cliff island
 * - C2A: Lush Forest Clearing (pines, broadleaf trees, ferns, boulders, golden sunbeams)
 * - C2B: Ruined Courtyard / Tavern (stone masonry walls, wooden doorway, timber fence, glowing lantern post, shrubs)
 * All scenery is strictly positioned around the OUTER perimeter so the 3x3 grid stays 100% playable!
 */
export function createBattleBoardDiorama3D(
  key: string,
  planeW: number,
  planeH: number,
  animated: DioramaAnimatedItem[]
): THREE.Group {
  const group = new THREE.Group();
  const halfW = planeW / 2;
  const halfH = planeH / 2;
  const isGreen = key.endsWith('A');
  const isDecorated = key.startsWith('C2');

  // 1) Floating Sculpted Earthen Cliff Island Plinth (tapered cliff faces underneath the board)
  const cliffTopW = planeW + 0.34;
  const cliffTopH = planeH + 0.34;
  const cliffDepth = 1.65;

  const cliffGeo = new THREE.BoxGeometry(cliffTopW, cliffDepth, cliffTopH, 8, 4, 8);
  const pos = cliffGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // Taper inward toward the bottom of the floating island + add rocky cliff crags
    const tDown = (cliffDepth / 2 - vy) / cliffDepth; // 0 at top, 1 at bottom
    const taper = 1.0 - tDown * 0.16;
    const jitter =
      tDown > 0.05
        ? (Math.sin(vx * 2.7 + vz * 1.9 + vy * 3.1) * 0.14 +
            Math.cos(vx * 4.3 - vz * 3.7) * 0.08) *
          Math.sin(tDown * Math.PI)
        : 0;
    pos.setXYZ(i, vx * taper + jitter, vy, vz * taper + jitter);
  }
  cliffGeo.computeVertexNormals();

  const cliffMat = new THREE.MeshStandardMaterial({
    color: isGreen ? 0x5c3e24 : 0x543a24,
    roughness: 0.96,
    metalness: 0.03,
    flatShading: true,
  });
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  cliffMesh.position.y = 0.05 - cliffDepth / 2;
  cliffMesh.receiveShadow = true;
  cliffMesh.castShadow = true;
  group.add(cliffMesh);

  // Top grassy / earthy rim lip hugging the outer edge
  const rimMat = new THREE.MeshStandardMaterial({
    color: isGreen ? 0x3b4f26 : 0x52463a,
    roughness: 0.92,
  });
  const rimMesh = new THREE.Mesh(new THREE.BoxGeometry(planeW + 0.38, 0.08, planeH + 0.38), rimMat);
  rimMesh.position.y = 0.025;
  rimMesh.receiveShadow = true;
  group.add(rimMesh);

  // Helper: layered pine tree
  const addPine = (x: number, z: number, scale = 1.0) => {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06 * scale, 0.10 * scale, 0.55 * scale, 6),
      new THREE.MeshStandardMaterial({ color: 0x4a311e, roughness: 0.95 })
    );
    trunk.position.y = 0.27 * scale;
    trunk.castShadow = true;
    t.add(trunk);

    const needleColors = [0x2b451c, 0x365722, 0x456b2a];
    for (let k = 0; k < 3; k++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry((0.52 - k * 0.11) * scale, (0.78 - k * 0.10) * scale, 7),
        new THREE.MeshStandardMaterial({ color: needleColors[k], roughness: 0.9, flatShading: true })
      );
      cone.position.y = (0.68 + k * 0.42) * scale;
      cone.rotation.y = k * 0.7;
      cone.castShadow = true;
      t.add(cone);
    }
    t.position.set(x, 0.06, z);
    group.add(t);
    animated.push({ obj: t, kind: 'sway', phase: x * 0.7 + z * 0.5, baseY: 0.06 });
  };

  // Helper: broadleaf tree
  const addBroadleaf = (x: number, z: number, scale = 1.0) => {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07 * scale, 0.12 * scale, 0.95 * scale, 6),
      new THREE.MeshStandardMaterial({ color: 0x523b26, roughness: 0.95 })
    );
    trunk.position.y = 0.47 * scale;
    trunk.castShadow = true;
    t.add(trunk);

    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x4c6928,
      roughness: 0.9,
      flatShading: true,
    });
    const offsets: Array<[number, number, number, number]> = [
      [0, 1.15, 0, 0.48],
      [-0.28, 0.98, 0.18, 0.34],
      [0.26, 1.02, -0.15, 0.36],
    ];
    for (const [ox, oy, oz, r] of offsets) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), canopyMat);
      puff.position.set(ox * scale, oy * scale, oz * scale);
      puff.castShadow = true;
      t.add(puff);
    }
    t.position.set(x, 0.06, z);
    group.add(t);
    animated.push({ obj: t, kind: 'sway', phase: x * 1.1 - z * 0.4, baseY: 0.06 });
  };

  // Helper: perimeter bush / fern clump
  const addBush = (x: number, z: number, scale = 1.0, col = 0x3b5c22) => {
    const b = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28 * scale, 1),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.92, flatShading: true })
    );
    b.scale.set(1.25, 0.72, 1.15);
    b.position.set(x, 0.16 * scale, z);
    b.castShadow = true;
    group.add(b);
  };

  // Helper: perimeter rock
  const addRock = (x: number, z: number, scale = 1.0, col = 0x8f7e68) => {
    const r = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28 * scale, 0),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, flatShading: true })
    );
    r.scale.set(1.0, 1.25, 0.9);
    r.position.set(x, 0.22 * scale, z);
    r.rotation.set(0.2, x * 1.3, 0.15);
    r.castShadow = true;
    group.add(r);
  };

  if (!isDecorated) {
    // C1A / C1B (Épuré) — just a few subtle corner rocks/moss tufts
    addRock(-halfW - 0.08, -halfH - 0.08, 0.65);
    addRock(halfW + 0.08, -halfH - 0.08, 0.6);
    if (isGreen) {
      addBush(-halfW - 0.1, halfH + 0.06, 0.75, 0x3d5c24);
      addBush(halfW + 0.08, halfH + 0.08, 0.7, 0x466628);
    }
    return group;
  }

  if (isGreen) {
    // --- C2A: CLAIRIÈRE & FORÊT (Official Screenshot 1 style!) ---
    // Back edge trees & boulders
    addBroadleaf(-halfW - 0.05, -halfH - 0.12, 1.05);
    addPine(-halfW * 0.42, -halfH - 0.16, 1.15);
    addRock(-halfW * 0.10, -halfH - 0.14, 1.15, 0x9c8666);
    addPine(halfW * 0.32, -halfH - 0.16, 1.25);
    addBroadleaf(halfW * 0.65, -halfH - 0.12, 1.1);
    addPine(halfW + 0.10, -halfH * 0.35, 1.0);

    // Lush ferns & shrubs framing the perimeter
    const bushCoords: Array<[number, number, number]> = [
      [-halfW - 0.12, -halfH * 0.55, 0.95],
      [-halfW - 0.12, 0.1, 0.85],
      [-halfW - 0.10, halfH * 0.72, 1.05],
      [-halfW * 0.62, halfH + 0.10, 0.95],
      [-halfW * 0.12, halfH + 0.12, 0.85],
      [halfW * 0.45, halfH + 0.10, 1.0],
      [halfW + 0.10, halfH * 0.55, 0.9],
      [halfW + 0.12, halfH * 0.05, 0.85],
      [halfW * 0.05, -halfH - 0.12, 0.95],
      [-halfW * 0.72, -halfH - 0.12, 0.9],
    ];
    bushCoords.forEach(([bx, bz, bs], idx) =>
      addBush(bx, bz, bs, idx % 2 === 0 ? 0x3b5e20 : 0x52752c)
    );
    addRock(-halfW - 0.12, halfH * 0.35, 0.95, 0x9c8868);
    addRock(halfW + 0.10, halfH * 0.78, 0.85, 0x8f7d62);

    // Soft diagonal golden sunbeams streaming down over the clearing
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe9a8,
      transparent: true,
      opacity: 0.075,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 7.5), beamMat);
      beam.position.set(-1.1 + i * 1.15, 3.2, -halfH * 0.35);
      beam.rotation.set(0.18, 0.32, -0.26);
      group.add(beam);
    }
  } else {
    // --- C2B: COUR & RUINES / TAVERNE (Official Screenshot 2 style!) ---
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x8c8172, roughness: 0.94, flatShading: true });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x593920, roughness: 0.9 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3d2614, roughness: 0.92 });

    // Back-right ruined stone wall + wooden doorway
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(planeW * 0.44, 1.05, 0.24), wallMat);
    backWall.position.set(halfW * 0.34, 0.56, -halfH - 0.08);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    // Timber posts behind the stone wall
    for (const px of [halfW * 0.12, halfW * 0.58, halfW * 0.92]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.14), woodMat);
      post.position.set(px, 0.76, -halfH - 0.18);
      post.castShadow = true;
      group.add(post);
    }

    // Wooden plank doorway at back-right corner
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.25, 0.12), darkWoodMat);
    door.position.set(halfW * 0.78, 0.66, -halfH - 0.06);
    door.castShadow = true;
    group.add(door);

    // Right-side low ruined wall segments
    const rightWall1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.92, planeH * 0.28), wallMat);
    rightWall1.position.set(halfW + 0.08, 0.50, -halfH * 0.58);
    rightWall1.castShadow = true;
    group.add(rightWall1);

    const rightWall2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, planeH * 0.34), wallMat);
    rightWall2.position.set(halfW + 0.08, 0.38, halfH * 0.55);
    rightWall2.castShadow = true;
    group.add(rightWall2);

    // Front low crumbled stone parapet + creeping bushes
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(planeW * 0.46, 0.48, 0.26), wallMat);
    frontWall.position.set(-halfW * 0.18, 0.28, halfH + 0.08);
    frontWall.castShadow = true;
    group.add(frontWall);

    // Left wooden fence & hanging lantern post (warm flickering light!)
    for (const fz of [-halfH * 0.85, -halfH * 0.15, halfH * 0.65]) {
      const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.75, 0.12), woodMat);
      fPost.position.set(-halfW - 0.10, 0.42, fz);
      fPost.castShadow = true;
      group.add(fPost);
    }
    const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, planeH * 0.72), woodMat);
    fenceRail.position.set(-halfW - 0.10, 0.54, -halfH * 0.5);
    group.add(fenceRail);

    // Tall lantern gallows post at back-left corner
    const lanternPole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, 0.14), woodMat);
    lanternPole.position.set(-halfW - 0.12, 1.0, -halfH - 0.05);
    lanternPole.castShadow = true;
    group.add(lanternPole);

    const lanternArm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.10, 0.10), woodMat);
    lanternArm.position.set(-halfW + 0.12, 1.88, -halfH - 0.05);
    group.add(lanternArm);

    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.08, 0.22, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd27d })
    );
    lanternGlass.position.set(-halfW + 0.34, 1.68, -halfH - 0.05);
    group.add(lanternGlass);

    const lanternLight = new THREE.PointLight(0xffb84d, 1.9, 7.5);
    lanternLight.position.set(-halfW + 0.34, 1.62, -halfH - 0.05);
    group.add(lanternLight);

    // Perimeter bushes & corner stones
    addRock(-halfW - 0.14, -halfH + 0.35, 0.9, 0x9c8b70);
    addRock(-halfW * 0.35, -halfH - 0.14, 0.85, 0x9c8b70);
    addBush(-halfW - 0.08, halfH + 0.08, 0.9, 0x3f6124);
    addBush(-halfW * 0.25, halfH + 0.14, 0.85, 0x4c702c);
    addBush(halfW * 0.42, halfH + 0.12, 0.95, 0x3b5c22);
    addBush(halfW + 0.12, halfH * 0.85, 0.8, 0x4c702c);
    addBush(halfW + 0.12, -halfH * 0.15, 0.75, 0x3f6124);
  }

  return group;
}
