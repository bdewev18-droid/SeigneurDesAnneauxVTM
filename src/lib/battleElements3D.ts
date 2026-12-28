import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PlacedToken } from '../types/game';
import { ENEMY_BANNERS } from '../data/tokens';

// Exact 3D heights calibrated against the Warg reference miniature (Warg = 1.35 units, Gandalf = 1.88)
const ENEMY_GLB_HEIGHTS: Record<string, number> = {
  warg: 1.35,
  orc_marauder: 1.39,
  spider: 1.00,
  giant_spider: 1.43,
  wight: 1.49,
  orc_hunter: 1.49,
  goblin_scout: 1.55,
  ruffian: 1.55,
  haradrim: 1.58,
  angon: 1.59,
  pit_goblin: 1.59,
  atirin: 1.62,
  shadowman: 1.67,
  uruk_hai: 1.70,
  supplicant: 1.73,
  eadris: 1.74,
  ursa: 1.76,
  orc_taskmaster: 1.77,
  nameless_thing: 1.88,
  gulgotar: 1.89,
  krok: 1.92,
  hill_troll: 1.96,
  warg_rider: 2.00,
  cave_troll: 2.00,
  oli: 2.63,
  fell_beast_wild: 2.70,
  oliphant: 3.02,
  siege_tower: 3.30,
  balrog: 3.32,
  fell_beast: 3.85,
};

const enemyGlbLoader = new GLTFLoader();
const enemyGlbCache = new Map<string, Promise<THREE.Group | null>>();

function loadEnemyGlbCached(slug: string): Promise<THREE.Group | null> {
  const existing = enemyGlbCache.get(slug);
  if (existing) return existing;
  const p = new Promise<THREE.Group | null>((resolve) => {
    enemyGlbLoader.load(
      `./assets/models/${slug}.glb`,
      (gltf) => resolve(gltf.scene),
      undefined,
      () => resolve(null)
    );
  });
  enemyGlbCache.set(slug, p);
  return p;
}

const officialTokenTexCache = new Map<string, THREE.Texture>();
const officialTexLoader = new THREE.TextureLoader();

function getOfficialTokenTexture(path: string): THREE.Texture {
  const existing = officialTokenTexCache.get(path);
  if (existing) return existing;
  const tex = officialTexLoader.load(path);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  officialTokenTexCache.set(path, tex);
  return tex;
}

function createOfficialTokenCoin(
  texPath: string,
  radius: number,
  rimColor: number,
  haloColor: number
): THREE.Group {
  const coin = new THREE.Group();
  const tex = getOfficialTokenTexture(texPath);

  // Thin metallic coin rim
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 0.06, 28),
    new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.55, roughness: 0.35 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  coin.add(rim);

  // Official image on front & back faces (100% crisp, unstretched)
  const faceMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    side: THREE.FrontSide,
  });
  const front = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.96, 28), faceMat);
  front.position.z = 0.032;
  front.renderOrder = 8;
  coin.add(front);

  const back = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.96, 28), faceMat);
  back.position.z = -0.032;
  back.rotation.y = Math.PI;
  back.renderOrder = 8;
  coin.add(back);

  // Subtle glowing outer halo ring
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.99, radius * 1.12, 28),
    new THREE.MeshBasicMaterial({
      color: haloColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  halo.renderOrder = 7;
  coin.add(halo);

  return coin;
}

/**
 * 3D Battle & Interaction Elements Library
 * Proportions calibrated to Battle Map C1A/C1B (1 battle space = 4.05 x 4.05 3D units):
 * - 50% round terrain: diameter ~2.0 units, height ~1.25 units (3x tile relief)
 * - 20% x 50% rect terrain: 0.85 x 2.05 units, height ~1.05 units
 * - 100% x 10% border terrain (wall / river): 4.0 x 0.45 units (fits right on the white line!)
 */

export interface AnimatedElementRef {
  kind: 'flame' | 'mist' | 'float' | 'pulse' | 'river' | 'banner';
  obj: THREE.Object3D;
  mat?: THREE.ShaderMaterial;
  light?: THREE.PointLight;
  baseY: number;
  phase: number;
}

const ENEMY_BANNER_VERTEX_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  void main() {
    vUv = uv;
    vec3 pos = position;
    // Pin top edge (uv.y == 1.0) to the banner crossbar; wind ripple increases toward bottom tails!
    float flex = 1.0 - uv.y;
    pos.z += sin(flex * 7.2 - uTime * 4.3 + uv.x * 2.6) * 0.13 * flex;
    pos.x += cos(flex * 5.0 - uTime * 3.1) * 0.035 * flex;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const ENEMY_BANNER_FRAGMENT_SHADER = `
  varying vec2 vUv;
  uniform sampler2D uFlagTex;
  uniform float uTime;
  void main() {
    vec4 tex = texture2D(uFlagTex, vUv);
    if (tex.a < 0.25) discard;
    float flex = 1.0 - vUv.y;
    float shade = 0.87 + 0.15 * sin(flex * 7.2 - uTime * 4.3);
    gl_FragColor = vec4(tex.rgb * shade, tex.a);
  }
`;

const STREAM_VERTEX_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  void main() {
    vUv = uv;
    vec3 pos = position;
    pos.z += sin(uv.x * 18.0 - uTime * 3.8 + uv.y * 6.0) * 0.025;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const STREAM_FRAGMENT_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  void main() {
    float flow1 = sin(vUv.x * 24.0 - uTime * 4.2 + sin(vUv.y * 9.0) * 1.4);
    float flow2 = cos(vUv.x * 36.0 - uTime * 5.5 - vUv.y * 12.0);
    float shimmer = 0.5 + 0.5 * (flow1 * 0.6 + flow2 * 0.4);
    float edge = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
    vec3 deep = vec3(0.07, 0.24, 0.38);
    vec3 mid = vec3(0.14, 0.42, 0.58);
    vec3 foam = vec3(0.55, 0.72, 0.78);
    vec3 col = mix(deep, mid, shimmer * 0.7 + 0.2);
    col = mix(col, foam, (1.0 - edge) * 0.32 + smoothstep(0.84, 0.98, shimmer) * 0.25);
    gl_FragColor = vec4(col, 0.92);
  }
`;

let cachedDecouverteFlagTex: THREE.CanvasTexture | null = null;
/** Exact reproduction of jeton découverte 08_decouverte (moss-green + vines + silver compass star) */
export function getDecouverteFlagTexture(): THREE.CanvasTexture {
  if (cachedDecouverteFlagTex) return cachedDecouverteFlagTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;

  // Mossy dark forest-olive background matching 08_decouverte
  const grad = ctx.createRadialGradient(128, 88, 12, 128, 88, 145);
  grad.addColorStop(0, '#5a6b2e');
  grad.addColorStop(0.65, '#3b4a1e');
  grad.addColorStop(1, '#253013');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 176);

  // Subtle creeping moss vines
  ctx.strokeStyle = 'rgba(134, 158, 56, 0.48)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(10 + i * 44, 170);
    ctx.bezierCurveTo(30 + i * 38, 120, 20 + i * 42, 60, 45 + i * 36, 10);
    ctx.stroke();
  }

  // Silver-stone distressed border
  ctx.strokeStyle = '#c8cbb8';
  ctx.lineWidth = 6;
  ctx.strokeRect(7, 7, 242, 162);

  // Crisp silver-white compass ring + 4 fleur-de-lis tips + 8-point star (exact 08_decouverte!)
  ctx.save();
  ctx.translate(128, 88);
  ctx.strokeStyle = '#e6e8dc';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();

  // 4 cardinal spear tips extending past the circle
  ctx.fillStyle = '#eceee2';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(7, -48);
    ctx.lineTo(0, -52);
    ctx.lineTo(-7, -48);
    ctx.closePath();
    ctx.fill();
  }

  // 8-point star
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const len = i % 2 === 0 ? 48 : 30;
    ctx.fillStyle = i % 2 === 0 ? '#f0f2e6' : '#cfd3c2';
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  cachedDecouverteFlagTex = new THREE.CanvasTexture(canvas);
  cachedDecouverteFlagTex.colorSpace = THREE.SRGBColorSpace;
  return cachedDecouverteFlagTex;
}

let cachedDifficultTex: THREE.CanvasTexture | null = null;
/** Exact reproduction of 09_accidente (amber-gold jagged peak rough terrain emblem) */
function getDifficultEmblemTexture(): THREE.CanvasTexture {
  if (cachedDifficultTex) return cachedDifficultTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Hexagonal dark brown rough-earth base
  ctx.fillStyle = '#4f3e2e';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const x = 128 + Math.cos(a) * 116;
    const y = 128 + Math.sin(a) * 116;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d49a38';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Golden-amber jagged rough-terrain peaks matching 09_accidente
  const g = ctx.createLinearGradient(60, 50, 190, 210);
  g.addColorStop(0, '#f5c242');
  g.addColorStop(0.55, '#d98824');
  g.addColorStop(1, '#c9a63a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(46, 154);
  ctx.lineTo(74, 72);
  ctx.lineTo(106, 122);
  ctx.lineTo(128, 60);
  ctx.lineTo(150, 120);
  ctx.lineTo(182, 74);
  ctx.lineTo(210, 154);
  ctx.lineTo(166, 146);
  ctx.lineTo(128, 206);
  ctx.lineTo(90, 146);
  ctx.closePath();
  ctx.fill();

  cachedDifficultTex = new THREE.CanvasTexture(c);
  cachedDifficultTex.colorSpace = THREE.SRGBColorSpace;
  return cachedDifficultTex;
}

/** Build a sculpted 3D humanoid NPC miniature (Elf, Elf+Bow, Hobbit, Bearded Man) */
function buildPersonMiniature3D(
  variant: 'elf' | 'elf_bow' | 'hobbit' | 'man'
): THREE.Group {
  const g = new THREE.Group();
  const scaleH = variant === 'hobbit' ? 0.74 : 1.0;

  // Olive-green ring pedestal matching P1/P2/P5/P6 tokens
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 0.12, 20),
    new THREE.MeshStandardMaterial({ color: 0x4f6338, roughness: 0.7 })
  );
  base.position.y = 0.06;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const body = new THREE.Group();
  body.scale.setScalar(scaleH);
  g.add(body);

  const cloakColor =
    variant === 'elf'
      ? 0x2f6944
      : variant === 'elf_bow'
      ? 0x224f35
      : variant === 'hobbit'
      ? 0x6b7c32
      : 0x5c4632;

  const cloakMat = new THREE.MeshStandardMaterial({ color: cloakColor, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8c5a3, roughness: 0.68 });

  // Torso / cloak
  const torso = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.84, 10), cloakMat);
  torso.position.y = 0.52;
  torso.castShadow = true;
  body.add(torso);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), cloakMat);
  shoulders.scale.set(1.15, 0.65, 0.85);
  shoulders.position.y = 0.88;
  shoulders.castShadow = true;
  body.add(shoulders);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skinMat);
  head.position.y = 1.08;
  head.castShadow = true;
  body.add(head);

  if (variant === 'elf') {
    // Long flowing silver-blonde Elven hair + circlet (no bow)
    const hairMat = new THREE.MeshStandardMaterial({ color: 0xdfd3a8, roughness: 0.65 });
    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), hairMat);
    hairTop.position.set(0, 1.11, -0.02);
    body.add(hairTop);
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.08), hairMat);
    hairBack.position.set(0, 0.92, -0.12);
    body.add(hairBack);
  } else if (variant === 'elf_bow') {
    // Hooded Elven archer + quiver + curved wooden longbow!
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.30, 10), cloakMat);
    hood.position.set(0, 1.19, -0.02);
    hood.rotation.x = -0.25;
    body.add(hood);

    // Quiver with arrows on back
    const quiver = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.04, 0.38, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 })
    );
    quiver.position.set(-0.11, 0.82, -0.15);
    quiver.rotation.z = 0.35;
    body.add(quiver);

    // Curved longbow held on right side
    const bow = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.024, 6, 16, Math.PI * 0.88),
      new THREE.MeshStandardMaterial({ color: 0x7c4e24, roughness: 0.75 })
    );
    bow.position.set(0.26, 0.80, 0.14);
    bow.rotation.y = Math.PI / 2;
    bow.rotation.z = -Math.PI * 0.44;
    bow.castShadow = true;
    body.add(bow);
  } else if (variant === 'hobbit') {
    // Curly brown Hobbit hair + warm vest accent
    const curlyMat = new THREE.MeshStandardMaterial({ color: 0x4d311c, roughness: 0.9 });
    const curls = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), curlyMat);
    curls.position.set(0, 1.14, -0.02);
    body.add(curls);
  } else if (variant === 'man') {
    // Full dark sculpted beard & thick dark hair (P1_homme_barbe!)
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x2b1e16, roughness: 0.88 });
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), beardMat);
    hair.position.set(0, 1.11, -0.02);
    body.add(hair);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 8), beardMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.92, 0.10);
    body.add(beard);
  }

  return g;
}

/** Main factory for ALL 3D Battle Terrains, Interaction Tokens & Enemies */
export function createDetailedToken3D(
  token: PlacedToken,
  isSelected: boolean,
  animatedRefs: AnimatedElementRef[]
): THREE.Group {
  const g = new THREE.Group();
  g.userData.tokenUid = token.uid;
  const tid = token.templateId.toLowerCase();
  const color = new THREE.Color(token.color || '#a83c32');
  const phase = (token.x * 0.13 + token.y * 0.21) % (Math.PI * 2);

  // --- 1. ENEMIES (Automatic 360° AI-painted .glb models + side-by-side pack formation!) ---
  if (token.category === 'enemy') {
    const enemySlug = tid.replace(/[^a-z0-9_]/g, '');
    const targetH = ENEMY_GLB_HEIGHTS[enemySlug] ?? 1.65;
    const figCount = Math.max(1, Math.min(6, token.count ?? 1));

    // Side-by-side tight pack formation offsets so 2, 3+ figurines visibly stand and move together!
    const spacing = Math.min(0.92, Math.max(0.58, targetH * 0.42));
    const packOffsets: Array<{ x: number; z: number; yaw: number }> = [];
    if (figCount === 1) {
      packOffsets.push({ x: 0, z: 0, yaw: 0 });
    } else if (figCount === 2) {
      packOffsets.push({ x: -spacing * 0.56, z: 0.06, yaw: 0.14 });
      packOffsets.push({ x: spacing * 0.56, z: -0.06, yaw: -0.14 });
    } else if (figCount === 3) {
      packOffsets.push({ x: 0, z: -spacing * 0.52, yaw: 0 });
      packOffsets.push({ x: -spacing * 0.60, z: spacing * 0.42, yaw: 0.22 });
      packOffsets.push({ x: spacing * 0.60, z: spacing * 0.42, yaw: -0.22 });
    } else {
      const r = spacing * 0.72;
      for (let i = 0; i < figCount; i++) {
        const ang = (i / figCount) * Math.PI * 2 - Math.PI / 2;
        packOffsets.push({
          x: Math.cos(ang) * r,
          z: Math.sin(ang) * r,
          yaw: -ang * 0.15,
        });
      }
    }

    const packRingInner = figCount === 1 ? 0.54 : figCount === 2 ? 0.92 : 1.06;
    const packRingOuter = packRingInner + 0.15;

    // Fallback placeholder shown ONLY while .glb loads or if no .glb exists yet for this enemy
    const fallbackWrap = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: isSelected ? 0x992626 : 0x3b1515, roughness: 0.6 });
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25 });
    for (const off of packOffsets) {
      const unit = new THREE.Group();
      unit.position.set(off.x, 0, off.z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.12, 16), baseMat);
      base.position.y = 0.06;
      base.castShadow = true;
      unit.add(base);

      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.30, 0), bodyMat);
      body.position.y = 0.52;
      body.scale.set(1, 1.4, 1);
      body.castShadow = true;
      unit.add(body);
      fallbackWrap.add(unit);
    }
    g.add(fallbackWrap);

    // Subtle selection highlight ring under enemy pack
    if (isSelected) {
      const selRing = new THREE.Mesh(
        new THREE.RingGeometry(packRingInner, packRingOuter, 36),
        new THREE.MeshBasicMaterial({
          color: 0xf87171,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      selRing.rotation.x = -Math.PI / 2;
      selRing.position.y = 0.045;
      g.add(selRing);
    }

    // Special Boss Auras (Krok fiery crimson-ember aura, Ursa ghostly emerald aura)
    if (enemySlug === 'krok' || enemySlug === 'ursa') {
      const auraHex = enemySlug === 'krok' ? 0xf97316 : 0x34d399;
      const bossRing = new THREE.Mesh(
        new THREE.RingGeometry(0.52, 0.70, 32),
        new THREE.MeshBasicMaterial({
          color: auraHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        })
      );
      bossRing.rotation.x = -Math.PI / 2;
      bossRing.position.y = 0.035;
      g.add(bossRing);

      const bossLight = new THREE.PointLight(auraHex, 1.3, 3.8);
      bossLight.position.y = targetH * 0.55;
      g.add(bossLight);
    }

    // Load 360° painted .glb from ./assets/models/<slug>.glb and spawn one per figurine in the pack!
    loadEnemyGlbCached(enemySlug).then((tpl) => {
      if (!tpl) return;
      const tplBox = new THREE.Box3().setFromObject(tpl);
      const tplSize = tplBox.getSize(new THREE.Vector3());
      const tplCenter = tplBox.getCenter(new THREE.Vector3());
      const scale = tplSize.y > 0.001 ? targetH / tplSize.y : 1;

      for (const off of packOffsets) {
        const clone = SkeletonUtils.clone(tpl);
        clone.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            child.userData.tokenUid = token.uid;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of mats) {
              if (m && 'roughness' in m) {
                (m as THREE.MeshStandardMaterial).roughness = Math.min(0.75, (m as THREE.MeshStandardMaterial).roughness ?? 0.65);
                (m as THREE.MeshStandardMaterial).metalness = Math.min(0.25, (m as THREE.MeshStandardMaterial).metalness ?? 0.1);
              }
            }
          }
        });
        const holder = new THREE.Group();
        holder.position.set(off.x, 0, off.z);
        holder.rotation.y = off.yaw;
        clone.scale.setScalar(scale);
        clone.position.set(-tplCenter.x * scale, -tplBox.min.y * scale + 0.02, -tplCenter.z * scale);
        holder.add(clone);
        g.add(holder);
      }
      fallbackWrap.visible = false;
    });

    // Optional Official Waving 3D War-Banner floating above the enemy pack (same wind cloth shader as exploration flags!)
    if (token.banner) {
      const bannerDef = ENEMY_BANNERS.find((b) => b.id === token.banner);
      if (bannerDef) {
        const bannerColor = new THREE.Color(bannerDef.color);
        const poleH = Math.max(2.35, targetH + 1.05);
        const bannerGroup = new THREE.Group();
        bannerGroup.position.set(0, 0.04, figCount > 1 ? -spacing * 0.72 : -0.42);

        // Tall iron war-standard pole rising cleanly above the miniature pack
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b332c, metalness: 0.7, roughness: 0.32 });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, poleH, 8), poleMat);
        pole.position.y = poleH / 2;
        pole.castShadow = true;
        bannerGroup.add(pole);

        // Golden spearhead finial at the top (echoing the exploration flag)
        const finialMat = new THREE.MeshStandardMaterial({
          color: 0xe6be5c,
          emissive: 0x5c400d,
          emissiveIntensity: 0.4,
          metalness: 0.75,
          roughness: 0.25,
        });
        const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), finialMat);
        finial.scale.set(0.75, 1.35, 0.75);
        finial.position.y = poleH + 0.07;
        bannerGroup.add(finial);

        // Iron crossbar with bronze end-caps
        const crossW = 0.68;
        const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, crossW, 8), poleMat);
        cross.rotation.z = Math.PI / 2;
        cross.position.y = poleH - 0.06;
        bannerGroup.add(cross);

        for (const side of [-1, 1]) {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), finialMat);
          cap.position.set((side * crossW) / 2, poleH - 0.06, 0);
          bannerGroup.add(cap);
        }

        // Subdivided waving 3D banner cloth with official emblem & wind-ripple shader
        const bannerTex = getOfficialTokenTexture(bannerDef.image);
        const clothMat = new THREE.ShaderMaterial({
          vertexShader: ENEMY_BANNER_VERTEX_SHADER,
          fragmentShader: ENEMY_BANNER_FRAGMENT_SHADER,
          side: THREE.DoubleSide,
          transparent: true,
          uniforms: {
            uFlagTex: { value: bannerTex },
            uTime: { value: phase },
          },
        });
        const clothH = 1.24;
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.58, clothH, 10, 18), clothMat);
        cloth.position.set(0, poleH - 0.07 - clothH / 2, 0.025);
        cloth.renderOrder = 9;
        bannerGroup.add(cloth);
        animatedRefs.push({ kind: 'banner', obj: cloth, mat: clothMat, baseY: 0, phase });

        // Colored identification ring around the enemy pack matching the banner
        const idRing = new THREE.Mesh(
          new THREE.RingGeometry(packRingInner - 0.04, packRingInner + 0.07, 36),
          new THREE.MeshBasicMaterial({
            color: bannerColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
          })
        );
        idRing.rotation.x = -Math.PI / 2;
        idRing.position.y = 0.04;
        g.add(idRing);

        g.add(bannerGroup);
      }
    }
  }
  // --- 2. INDIVIDUALS / NPCs (P1, P2, P5, P6) ---
  else if (tid === 'person_elf' || tid === 'person') {
    g.add(buildPersonMiniature3D('elf'));
  } else if (tid === 'person_elf_bow') {
    g.add(buildPersonMiniature3D('elf_bow'));
  } else if (tid === 'person_hobbit') {
    g.add(buildPersonMiniature3D('hobbit'));
  } else if (tid === 'person_man') {
    g.add(buildPersonMiniature3D('man'));
  }
  // --- 3. SEARCH TOKEN (official search.webp) — floats gently just above board & props ---
  else if (tid === 'search') {
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.07, 18),
      new THREE.MeshStandardMaterial({ color: 0x3b4a42, roughness: 0.6 })
    );
    ped.position.y = 0.035;
    g.add(ped);

    // Subtle short glowing post linking the spot to the floating official medallion
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.045, 0.46, 10),
      new THREE.MeshBasicMaterial({
        color: 0x6bd4ff,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      })
    );
    beam.position.y = 0.28;
    g.add(beam);

    const medal = createOfficialTokenCoin('./assets/tokens/search.webp', 0.42, 0x36606e, 0x6bd4ff);
    medal.position.y = 0.72;
    g.add(medal);

    const glow = new THREE.PointLight(0x6bd4ff, 1.1, 3.2);
    glow.position.y = 0.78;
    g.add(glow);
    animatedRefs.push({ kind: 'float', obj: medal, baseY: 0.72, phase });
  }
  // --- 4. THREAT TOKEN (official threat.webp) — floats gently just above board & props ---
  else if (tid === 'threat') {
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0x3b1815, roughness: 0.6 })
    );
    ped.position.y = 0.04;
    g.add(ped);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.05, 0.48, 10),
      new THREE.MeshBasicMaterial({
        color: 0xff492e,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      })
    );
    beam.position.y = 0.29;
    g.add(beam);

    const disc = createOfficialTokenCoin('./assets/tokens/threat.webp', 0.45, 0x6e1f18, 0xff492e);
    disc.position.y = 0.74;
    g.add(disc);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.028, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xff492e })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);

    const dangerLight = new THREE.PointLight(0xff381c, 1.35, 3.6);
    dangerLight.position.y = 0.80;
    g.add(dangerLight);
    animatedRefs.push({ kind: 'pulse', obj: disc, light: dangerLight, baseY: 0.74, phase });
  }
  // --- 5. SOL ACCIDENTÉ (09_accidente) ---
  else if (tid === 'difficult') {
    const hex = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.95, 0.12, 6),
      new THREE.MeshStandardMaterial({
        map: getDifficultEmblemTexture(),
        emissive: 0x5c3808,
        emissiveIntensity: 0.3,
        roughness: 0.88,
      })
    );
    hex.position.y = 0.06;
    hex.receiveShadow = true;
    g.add(hex);

    // Jagged rocky spikes around the perimeter so it reads unmistakably as rough terrain
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x695a4b, roughness: 0.94, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const crag = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 5), rockMat);
      crag.position.set(Math.cos(a) * 0.72, 0.22, Math.sin(a) * 0.72);
      crag.rotation.set(0.15, a, -0.15);
      crag.castShadow = true;
      g.add(crag);
    }
  }
  // --- 6. GRAND 3D BATTLE TERRAINS (50% of battle case = Ø2.0, H ~1.25) ---
  else if (tid === 'rubble') {
    // 5.0 Décombres
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7a6c5d, roughness: 0.95, flatShading: true });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x54493e, roughness: 0.96, flatShading: true });
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), darkStoneMat);
    mound.scale.set(1.05, 0.52, 1.05);
    mound.position.y = 0.32;
    mound.castShadow = true;
    mound.receiveShadow = true;
    g.add(mound);

    for (let i = 0; i < 14; i++) {
      const a = i * 2.399;
      const r = 0.18 + (i % 4) * 0.22;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.28 + (i % 3) * 0.12, 0.22 + (i % 2) * 0.14, 0.24 + (i % 3) * 0.10),
        i % 2 === 0 ? stoneMat : darkStoneMat
      );
      block.position.set(Math.cos(a) * r, 0.28 + (1.0 - r) * 0.68, Math.sin(a) * r);
      block.rotation.set(i * 0.7, a, i * 0.4);
      block.castShadow = true;
      g.add(block);
    }
  } else if (tid === 'web') {
    // 3.0 Toile d'araignée (50% case, H ~1.20)
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x3b3d38, roughness: 0.95 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.05, 0.08, 16), baseMat);
    base.position.y = 0.04;
    g.add(base);

    const silkMat = new THREE.MeshStandardMaterial({
      color: 0xe2e4e8,
      emissive: 0x525866,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.78,
      wireframe: true,
    });
    const webDome = new THREE.Mesh(new THREE.IcosahedronGeometry(0.98, 2), silkMat);
    webDome.scale.set(1.02, 0.75, 1.02);
    webDome.position.y = 0.56;
    g.add(webDome);

    const webInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.92, 1.15, 10, 4, true),
      new THREE.MeshStandardMaterial({
        color: 0xd8dce3,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    webInner.position.y = 0.62;
    g.add(webInner);
  } else if (tid === 'mist') {
    // P22 Brume (50% case, H ~1.25, animated drifting clouds!)
    const mistGroup = new THREE.Group();
    const mistMat = new THREE.MeshStandardMaterial({
      color: 0xebe6da,
      emissive: 0x9e9a8e,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.56,
      roughness: 1.0,
    });
    const puffs: Array<[number, number, number, number]> = [
      [0, 0.55, 0, 0.72],
      [0.52, 0.42, 0.28, 0.56],
      [-0.48, 0.48, -0.24, 0.60],
      [0.18, 0.78, -0.36, 0.50],
      [-0.25, 0.70, 0.42, 0.48],
    ];
    for (const [px, py, pz, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mistMat);
      puff.position.set(px, py, pz);
      mistGroup.add(puff);
    }
    g.add(mistGroup);
    animatedRefs.push({ kind: 'mist', obj: mistGroup, baseY: 0, phase });
  } else if (tid === 'bush') {
    // P9 Buisson (50% case, H ~1.25)
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x26451e, roughness: 0.9, flatShading: true });
    const leafMid = new THREE.MeshStandardMaterial({ color: 0x3b6327, roughness: 0.88, flatShading: true });
    const clusters: Array<[number, number, number, number, boolean]> = [
      [0, 0.56, 0, 0.68, false],
      [0.52, 0.42, 0.32, 0.52, true],
      [-0.50, 0.45, 0.28, 0.54, true],
      [0.32, 0.44, -0.48, 0.50, false],
      [-0.36, 0.40, -0.44, 0.48, true],
      [0.05, 0.88, 0.08, 0.46, false],
    ];
    for (const [cx, cy, cz, r, dark] of clusters) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), dark ? leafDark : leafMid);
      m.position.set(cx, cy, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
  } else if (tid === 'fountain') {
    // Official Spreading War Stone Fountain / Well (outer stone rim + inner stone ring + clear basin water)
    const stoneOuter = new THREE.MeshStandardMaterial({ color: 0xa3855d, roughness: 0.9, flatShading: true });
    const stoneDark = new THREE.MeshStandardMaterial({ color: 0x6e5b42, roughness: 0.94, flatShading: true });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x5c7c78,
      roughness: 0.18,
      metalness: 0.22,
      transparent: true,
      opacity: 0.88,
    });
    const baseEarth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 0.08, 18), stoneDark);
    baseEarth.position.y = 0.04;
    g.add(baseEarth);

    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.14, 7, 18), stoneOuter);
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.y = 0.16;
    outerRim.castShadow = true;
    outerRim.receiveShadow = true;
    g.add(outerRim);

    const waterDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.70, 0.05, 18), waterMat);
    waterDisc.position.y = 0.12;
    g.add(waterDisc);

    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 12), stoneOuter);
    innerRim.rotation.x = Math.PI / 2;
    innerRim.position.y = 0.20;
    innerRim.castShadow = true;
    g.add(innerRim);
  } else if (tid === 'pond') {
    // Official Spreading War Pond / Mire (murky water pool + muddy bank + reddish-brown reeds)
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x4f3d26, roughness: 0.95, flatShading: true });
    const poolMat = new THREE.MeshStandardMaterial({
      color: 0x22383e,
      roughness: 0.14,
      metalness: 0.25,
      transparent: true,
      opacity: 0.92,
    });
    const bank = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 1.02, 0.07, 18), bankMat);
    bank.position.y = 0.035;
    g.add(bank);

    const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.05, 18), poolMat);
    pool.position.y = 0.06;
    g.add(pool);

    const reedMat = new THREE.MeshStandardMaterial({ color: 0x9c4527, roughness: 0.85 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.2;
      const r = 0.68 + (i % 3) * 0.07;
      const reed = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.34 + (i % 3) * 0.08, 5), reedMat);
      reed.position.set(Math.cos(a) * r, 0.20, Math.sin(a) * r);
      reed.rotation.z = (Math.random() - 0.5) * 0.25;
      g.add(reed);
    }
  } else if (tid === 'fortified') {
    // Official Spreading War Fortified Hex Token (elevated dark-bronze post + red tower hex emblem + bronze ring)
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.04, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: 0x4a2518, metalness: 0.55, roughness: 0.35 })
    );
    post.position.y = 0.26;
    g.add(post);

    const fortTex = getOfficialTokenTexture('./assets/tokens/fortified.webp');
    const emblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 6),
      new THREE.MeshBasicMaterial({ map: fortTex, transparent: true, side: THREE.DoubleSide })
    );
    emblem.position.y = 0.60;
    g.add(emblem);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.31, 0.37, 6),
      new THREE.MeshBasicMaterial({ color: 0xd95333, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.position.y = 0.60;
    g.add(ring);
  } else if (tid === 'pit') {
    // P20 Gouffre (50% case, deep black abyss + jagged craggy rim)
    const voidDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.08, 20),
      new THREE.MeshBasicMaterial({ color: 0x030305 })
    );
    voidDisk.position.y = 0.06;
    g.add(voidDisk);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0x3c434a, roughness: 0.95, flatShading: true });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.07, 0), rimMat);
      crag.scale.set(1.1, 1.35 + (i % 2) * 0.4, 0.9);
      crag.position.set(Math.cos(a) * 0.86, 0.26, Math.sin(a) * 0.86);
      crag.castShadow = true;
      g.add(crag);
    }
  } else if (tid === 'fire') {
    // P8 Foyer (50% case, H ~1.30, animated blazing fire!)
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x4d3f35, roughness: 0.95, flatShading: true });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), ringMat);
      st.position.set(Math.cos(a) * 0.84, 0.16, Math.sin(a) * 0.84);
      st.castShadow = true;
      g.add(st);
    }
    const embers = new THREE.Mesh(
      new THREE.CylinderGeometry(0.74, 0.78, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x7a1c08, emissive: 0xe64512, emissiveIntensity: 0.9 })
    );
    embers.position.y = 0.08;
    g.add(embers);

    const flameGroup = new THREE.Group();
    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 1.25, 7),
      new THREE.MeshStandardMaterial({
        color: 0xff6212,
        emissive: 0xff4500,
        emissiveIntensity: 1.2,
        transparent: true,
        opacity: 0.88,
        flatShading: true,
      })
    );
    outerFlame.position.y = 0.68;
    flameGroup.add(outerFlame);

    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.95, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe478 })
    );
    innerFlame.position.y = 0.54;
    flameGroup.add(innerFlame);
    g.add(flameGroup);

    const fireLight = new THREE.PointLight(0xff7722, 2.8, 5.5);
    fireLight.position.y = 1.1;
    g.add(fireLight);
    animatedRefs.push({ kind: 'flame', obj: flameGroup, light: fireLight, baseY: 0, phase });
  } else if (tid === 'boulder') {
    // P10 Rocher (50% case, H ~1.35)
    const rockLight = new THREE.MeshStandardMaterial({ color: 0xa2a09a, roughness: 0.9, flatShading: true });
    const rockDark = new THREE.MeshStandardMaterial({ color: 0x6b6c6e, roughness: 0.94, flatShading: true });
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.84, 0), rockLight);
    main.scale.set(1.12, 1.25, 0.95);
    main.position.set(0, 0.62, 0);
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);

    const side1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), rockDark);
    side1.scale.set(1.0, 0.95, 1.1);
    side1.position.set(0.56, 0.36, 0.34);
    side1.castShadow = true;
    g.add(side1);

    const side2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), rockLight);
    side2.position.set(-0.54, 0.34, -0.32);
    side2.castShadow = true;
    g.add(side2);
  } else if (tid === 'statue') {
    // P7 Statue: armored stone knight with sword in right hand & shield in left hand!
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xa69d8e, roughness: 0.88, flatShading: true });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x8f8779, roughness: 0.78, metalness: 0.15, flatShading: true });

    // Circular carved stone base (Ø2.0 = 50% battle space)
    const plinth1 = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 0.22, 16), stoneMat);
    plinth1.position.y = 0.11;
    plinth1.castShadow = true;
    plinth1.receiveShadow = true;
    g.add(plinth1);

    const plinth2 = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 0.32, 12), stoneMat);
    plinth2.position.y = 0.38;
    plinth2.castShadow = true;
    g.add(plinth2);

    // Armored knight legs & cuirass
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.56, 8), armorMat);
    legs.position.y = 0.80;
    legs.castShadow = true;
    g.add(legs);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.28), armorMat);
    chest.position.y = 1.24;
    chest.castShadow = true;
    g.add(chest);

    // Pauldrons (armored shoulders)
    for (const sx of [-0.28, 0.28]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), armorMat);
      pauldron.position.set(sx, 1.40, 0);
      pauldron.castShadow = true;
      g.add(pauldron);
    }

    // Knight helmet
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.24, 8), armorMat);
    helm.position.y = 1.60;
    helm.castShadow = true;
    g.add(helm);
    const helmTop = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 8), armorMat);
    helmTop.position.y = 1.78;
    g.add(helmTop);

    // Stone Broadsword held in right hand
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.92, 0.03), stoneMat);
    blade.position.set(0.36, 1.48, 0.18);
    blade.rotation.z = -0.15;
    blade.castShadow = true;
    g.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.06), armorMat);
    guard.position.set(0.32, 1.06, 0.18);
    g.add(guard);

    // Stone Heater Shield held in left hand
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.40), armorMat);
    shield.position.set(-0.34, 1.18, 0.16);
    shield.rotation.y = 0.35;
    shield.castShadow = true;
    g.add(shield);
  }
  // --- 7. RECTANGULAR 20% x 50% TERRAINS (0.85 x 2.05, H ~1.05) ---
  else if (tid === 'log') {
    // 2.0 Bûche
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x614426, roughness: 0.95, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4b6928, roughness: 0.9, flatShading: true });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.40, 2.05, 10), barkMat);
    trunk.rotation.z = Math.PI / 2;
    trunk.position.y = 0.42;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.55, 7), barkMat);
    branch.position.set(0.35, 0.72, 0.14);
    branch.rotation.set(0.3, 0, -0.6);
    branch.castShadow = true;
    g.add(branch);

    for (const mx of [-0.55, 0.15, 0.65]) {
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mossMat);
      moss.scale.set(1.2, 0.45, 0.9);
      moss.position.set(mx, 0.76, 0);
      g.add(moss);
    }
  } else if (tid === 'elevation') {
    // 1.0 Élévation
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8f8578, roughness: 0.94, flatShading: true });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x5c6834, roughness: 0.9 });
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.92, 0.86), rockMat);
    ledge.position.y = 0.46;
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    g.add(ledge);

    const top = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.12, 0.80), grassMat);
    top.position.y = 0.96;
    top.receiveShadow = true;
    g.add(top);
  } else if (tid === 'table') {
    // P14 Table (20% x 50% = 0.85 x 2.05, sculpted wooden banquet table!)
    const woodTopMat = new THREE.MeshStandardMaterial({ color: 0x8c592b, roughness: 0.82 });
    const woodLegMat = new THREE.MeshStandardMaterial({ color: 0x59371a, roughness: 0.9 });

    // Planked tabletop (4 distinct wooden planks for realistic table relief!)
    for (let i = 0; i < 4; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.10, 0.19), woodTopMat);
      plank.position.set(0, 0.88, -0.31 + i * 0.21);
      plank.castShadow = true;
      plank.receiveShadow = true;
      g.add(plank);
    }
    // 4 sturdy legs
    for (const lx of [-0.84, 0.84]) {
      for (const lz of [-0.30, 0.30]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.84, 0.12), woodLegMat);
        leg.position.set(lx, 0.42, lz);
        leg.castShadow = true;
        g.add(leg);
      }
    }
    // Lower crossbar stretcher
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.10), woodLegMat);
    bar.position.y = 0.26;
    g.add(bar);
  } else if (tid === 'barrel') {
    // P13 Tonneaux (20% x 50% = 0.85 x 2.05, row of banded oak barrels!)
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5429, roughness: 0.85 });
    const hoopMat = new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.65, roughness: 0.4 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x696056, roughness: 0.95 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.08, 0.86), floorMat);
    base.position.y = 0.04;
    base.receiveShadow = true;
    g.add(base);

    const positions = [-0.72, -0.24, 0.24, 0.72];
    for (const bx of positions) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.92, 12), woodMat);
      barrel.position.set(bx, 0.50, (bx * 0.12) % 0.12);
      barrel.castShadow = true;
      barrel.receiveShadow = true;
      g.add(barrel);

      for (const hy of [0.24, 0.50, 0.76]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.018, 6, 14), hoopMat);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.set(bx, hy, (bx * 0.12) % 0.12);
        g.add(hoop);
      }
    }
  }
  // --- 8. BORDER 100% x 10% TERRAINS (4.0 x 0.45 — sits right ON TOP of the white line between 2 spaces!) ---
  else if (tid === 'wall') {
    // P12 Mur (100% case length = 4.0, 10% width = 0.44, H = 1.25)
    const stoneA = new THREE.MeshStandardMaterial({ color: 0x998f80, roughness: 0.94, flatShading: true });
    const stoneB = new THREE.MeshStandardMaterial({ color: 0x7c7366, roughness: 0.96, flatShading: true });
    const core = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.16, 0.42), stoneB);
    core.position.y = 0.64;
    core.castShadow = true;
    core.receiveShadow = true;
    core.renderOrder = 5;
    g.add(core);

    // Individual protruding masonry stones & top battlements
    for (let i = 0; i < 9; i++) {
      const sx = -1.78 + i * 0.445;
      const topStone = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.24 + (i % 2) * 0.14, 0.46),
        i % 2 === 0 ? stoneA : stoneB
      );
      topStone.position.set(sx, 1.26, 0);
      topStone.castShadow = true;
      topStone.renderOrder = 5;
      g.add(topStone);
    }
  } else if (tid === 'stream') {
    // P11 Rivière (100% case length = 4.0, 10% width = 0.48, sits cleanly ABOVE the white dividing line!)
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x7d6b52, roughness: 0.94 });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x102838, roughness: 0.9 });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.18, 0.48), bedMat);
    bed.position.y = 0.15;
    bed.renderOrder = 4;
    g.add(bed);
    for (const sz of [-0.24, 0.24]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.28, 0.10), bankMat);
      bank.position.set(0, 0.22, sz);
      bank.castShadow = true;
      bank.receiveShadow = true;
      bank.renderOrder = 5;
      g.add(bank);
    }
    const streamMat = new THREE.ShaderMaterial({
      vertexShader: STREAM_VERTEX_SHADER,
      fragmentShader: STREAM_FRAGMENT_SHADER,
      transparent: true,
      uniforms: { uTime: { value: 0 } },
    });
    const waterStrip = new THREE.Mesh(new THREE.PlaneGeometry(3.98, 0.40, 32, 6), streamMat);
    waterStrip.rotation.x = -Math.PI / 2;
    waterStrip.position.y = 0.30;
    waterStrip.renderOrder = 6;
    g.add(waterStrip);
    animatedRefs.push({ kind: 'river', obj: waterStrip, mat: streamMat, baseY: 0.30, phase });
  }
  // --- FALLBACK FOR ANY OTHER TOKEN ---
  else {
    const gem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.10, 20),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: isSelected ? 0.85 : 0.35,
        roughness: 0.3,
      })
    );
    gem.position.y = 0.46;
    gem.castShadow = true;
    g.add(gem);
    animatedRefs.push({ kind: 'float', obj: gem, baseY: 0.46, phase });
  }

  // Apply custom rotation (for walls, rivers, tables, barrels, logs, elevations!)
  if (token.rotation) {
    g.rotation.y = (-token.rotation * Math.PI) / 180;
  }

  // Selection highlight ring
  if (isSelected) {
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.68, 28),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, side: THREE.DoubleSide })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = 0.07;
    g.add(selRing);
  }

  return g;
}
