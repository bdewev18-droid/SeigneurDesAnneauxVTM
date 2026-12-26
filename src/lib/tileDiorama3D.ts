import * as THREE from 'three';
import { BuiltinTileAsset } from '../data/tileAssetsManifest';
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
    topSlab.position.y = -0.04;
    topSlab.receiveShadow = true;
    hexStack.add(topSlab);

    const body = new THREE.Mesh(baseBodyGeo, PLINTH_STONE_MAT);
    body.position.y = -0.26;
    body.castShadow = true;
    body.receiveShadow = true;
    hexStack.add(body);

    const lip = new THREE.Mesh(bottomLipGeo, PLINTH_RIM_MAT);
    lip.position.y = -0.44;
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

export const PROTOTYPE_DIORAMA_TILES = new Set(['101A', '203B', '300B']);

/**
 * Hand-crafted rich 3D Diorama prototype for tiles 101A, 203B, and 300B.
 * Placed accurately on top of each tile's artwork while keeping hero movement spaces clear.
 */
export function createRichDioramaForTile(
  tileKey: string,
  planeW: number,
  planeH: number,
  animated: DioramaAnimatedItem[]
): THREE.Group | null {
  const key = tileKey.toUpperCase();
  if (!PROTOTYPE_DIORAMA_TILES.has(key)) return null;

  const group = new THREE.Group();
  const place = (obj: THREE.Object3D, u: number, v: number, y = 0.10) => {
    obj.position.set((u - 0.5) * planeW, y, (v - 0.5) * planeH);
    group.add(obj);
  };

  if (key === '101A') {
    // Lush Eriador valley with twin ponds, oaks, autumn crimson bushes, granite crags & glowing campfire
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

    // Warm glowing campfire along the clearing trail
    place(buildCampfire3D(animated), 0.59, 0.42, 0.10);
  } else if (key === '203B') {
    // Borderland trail with wooden palisade fences, misty marsh glow on left & dense ridge forest
    place(buildRichOak3D(1.05, false, 0.6, animated), 0.32, 0.24, 0.14);
    place(buildRichOak3D(1.1, false, 1.9, animated), 0.44, 0.22, 0.14);
    place(buildRichOak3D(0.95, false, 3.1, animated), 0.87, 0.51, 0.12);
    place(buildRichOak3D(0.9, false, 4.4, animated), 0.85, 0.83, 0.12);
    place(buildRichOak3D(0.85, false, 5.2, animated), 0.47, 0.10, 0.14);

    // Crimson autumn shrubs matching exact spots on 203B artwork
    place(buildBushCluster3D(1.05, true), 0.13, 0.44, 0.10);
    place(buildBushCluster3D(1.0, true), 0.64, 0.30, 0.10);
    place(buildBushCluster3D(0.95, true), 0.66, 0.58, 0.10);
    place(buildBushCluster3D(1.05, true), 0.90, 0.72, 0.10);

    // Rustic wooden fences framing the eastern trail
    place(buildWoodenFence3D(0.65, 0.42), 0.71, 0.43, 0.10);
    place(buildWoodenFence3D(0.55, -1.25), 0.72, 0.57, 0.10);

    // Mossy granite rocks
    place(buildRockOutcrop3D(0.95, 0.8), 0.71, 0.26, 0.10);
    place(buildRockOutcrop3D(0.85, 2.3), 0.62, 0.64, 0.10);

    // Subtle glowing marsh mist floating above the bright yellow-green pool on the left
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
  } else if (key === '300B') {
    // Bree Village: 11 half-timbered medieval cottages with ochre & purple-slate roofs + glowing amber windows!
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

    // Stone village well & rustic fences
    place(buildVillageWell3D(0.95), 0.50, 0.40, 0.12);
    place(buildWoodenFence3D(0.70, 0.72), 0.53, 0.24, 0.10);
    place(buildWoodenFence3D(0.68, 0.35), 0.44, 0.83, 0.10);

    // Village oaks & crimson garden shrubs
    place(buildRichOak3D(0.82, false, 0.9, animated), 0.25, 0.43, 0.12);
    place(buildRichOak3D(0.85, false, 2.2, animated), 0.52, 0.36, 0.12);
    place(buildBushCluster3D(0.9, true), 0.23, 0.34, 0.10);
    place(buildBushCluster3D(0.9, true), 0.49, 0.45, 0.10);
    place(buildBushCluster3D(0.85, true), 0.54, 0.71, 0.10);
    place(buildRockOutcrop3D(0.85, 1.1), 0.10, 0.55, 0.10);
    place(buildRockOutcrop3D(0.95, 2.4), 0.35, 0.67, 0.10);
  }

  return group;
}
