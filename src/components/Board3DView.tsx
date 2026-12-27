import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BoardLayerState, PlacedTile, PlacedToken } from '../types/game';
import { BUILTIN_TILE_ASSETS } from '../data/tileAssetsManifest';
import { TILES_3D_MANIFEST, SceneryProp } from '../data/tiles3dManifest';
import { SPECIAL_TILES_MANIFEST } from '../data/specialTilesManifest';
import { CELL_SIZE, WORLD_TILE_SCALE, getTileWorldEdges } from '../lib/hexSnap';
import {
  AnimatedElementRef,
  createDetailedToken3D,
  getDecouverteFlagTexture,
} from '../lib/battleElements3D';
import {
  DioramaAnimatedItem,
  createDarknessEffect3D,
  createDifficultTerrainEffect3D,
  createPassageHighlights3D,
  createRichDioramaForTile,
  createTileHexPlinth3D,
} from '../lib/tileDiorama3D';

const grayscaleTileTexCache = new Map<string, THREE.Texture>();

/**
 * Loads a tile texture and converts it to crisp warm black-and-white / parchment-grayscale
 * matching the official LOTR JIME unexplored (fog) tile style.
 */
function loadGrayscaleTileTexture(url: string): THREE.Texture {
  const cached = grayscaleTileTexCache.get(url);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 4;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  grayscaleTileTexCache.set(url, tex);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const w = img.naturalWidth || 512;
    const h = img.naturalHeight || 512;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // Slight contrast lift + warm parchment tint matching official unexplored tiles
      const c = Math.min(255, Math.max(0, (lum - 128) * 1.08 + 132));
      d[i] = Math.min(255, Math.round(c * 1.05));
      d[i + 1] = Math.min(255, Math.round(c * 1.0));
      d[i + 2] = Math.min(255, Math.round(c * 0.88));
    }
    ctx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

interface Board3DViewProps {
  layer: BoardLayerState;
  selectedTileUid: string | null;
  selectedTokenUid: string | null;
  onSelectTile: (tileUid: string | null) => void;
  onSelectToken: (tokenUid: string | null) => void;
  onMoveToken: (tokenUid: string, x: number, y: number, exploreTileUid?: string) => void;
  onRequestExploreTile?: (tileUid: string, heroName: string) => void;
  onDropBoardItem: (worldPos: { x: number; y: number }, rawJson: string) => void;
  onLoadDemoScene?: () => void;
}

const SCALE = 0.02; // 100px 2D -> 2.0 units 3D

const WATER_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform float uTime;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(pos.x * 8.5 + uTime * 2.6) * 0.014 + cos(pos.y * 7.5 - uTime * 2.1) * 0.014;
    pos.z += wave;
    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const WATER_FRAGMENT_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform sampler2D uWaterMask;
  uniform float uTime;
  uniform float uFogged;

  float ripple(vec2 p, float t) {
    float r1 = sin(p.x * 15.0 + t * 2.8 + sin(p.y * 8.5 - t * 1.5));
    float r2 = cos(p.y * 18.0 - t * 2.4 + cos(p.x * 10.5 + t * 1.9));
    float r3 = sin((p.x + p.y) * 22.0 + t * 3.4);
    return (r1 * 0.45 + r2 * 0.35 + r3 * 0.20);
  }

  void main() {
    float mask = texture2D(uWaterMask, vUv).r;
    if (mask < 0.08) discard;

    vec2 flowUv = vWorldPos.xz * 1.6 + vec2(uTime * 0.14, uTime * 0.08);
    float h0 = ripple(flowUv, uTime);
    float hx = ripple(flowUv + vec2(0.04, 0.0), uTime);
    float hz = ripple(flowUv + vec2(0.0, 0.04), uTime);

    vec3 normal = normalize(vec3((h0 - hx) * 2.1, 1.0, (h0 - hz) * 2.1));
    vec3 lightDir = normalize(vec3(0.55, 0.85, 0.45));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 halfVec = normalize(lightDir + viewDir);

    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.2);
    float spec = pow(max(dot(normal, halfVec), 0.0), 68.0);
    float caustic = 0.5 + 0.5 * sin(flowUv.x * 12.0 + h0 * 3.0 + uTime * 2.2);

    vec3 deepColor = vec3(0.05, 0.14, 0.21);
    vec3 shallowColor = vec3(0.11, 0.24, 0.31);
    vec3 skyReflect = vec3(0.32, 0.46, 0.54);
    vec3 sunGlint = vec3(0.88, 0.84, 0.72);

    vec3 col = mix(shallowColor, deepColor, smoothstep(0.15, 0.72, mask));
    col += vec3(0.04, 0.09, 0.12) * caustic * 0.28;
    col = mix(col, skyReflect, fresnel * 0.24);
    col += sunGlint * spec * 0.36;

    float foamEdge = smoothstep(0.08, 0.25, mask) * (1.0 - smoothstep(0.25, 0.48, mask));
    float foamWave = 0.55 + 0.45 * sin(vWorldPos.x * 16.0 + vWorldPos.z * 13.0 + uTime * 2.8);
    col = mix(col, vec3(0.45, 0.56, 0.60), foamEdge * foamWave * 0.22);

    if (uFogged > 0.5) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = vec3(lum * 1.05, lum * 1.00, lum * 0.89);
    }

    float alpha = smoothstep(0.08, 0.28, mask) * 0.86;
    gl_FragColor = vec4(col, alpha);
  }
`;

/** Atmospheric drifting Middle-earth mist shader (hugs exact tile alpha silhouette!) */
const MIST_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MIST_FRAGMENT_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform sampler2D uTileAlpha;
  uniform float uTime;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float tileA = texture2D(uTileAlpha, vUv).a;
    if (tileA < 0.35) discard;

    vec2 p1 = vWorldPos.xz * 0.55 + vec2(uTime * 0.09, uTime * 0.05);
    vec2 p2 = vWorldPos.xz * 0.95 - vec2(uTime * 0.06, -uTime * 0.07);
    float wisps = fbm(p1) * 0.6 + fbm(p2) * 0.4;

    vec3 mistColor = mix(vec3(0.09, 0.12, 0.15), vec3(0.34, 0.40, 0.46), wisps);
    float alpha = (0.48 + wisps * 0.38) * smoothstep(0.35, 0.8, tileA);
    gl_FragColor = vec4(mistColor, alpha);
  }
`;

/** Waving 3D Exploration Flag cloth shader */
const FLAG_VERTEX_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  void main() {
    vUv = uv;
    vec3 pos = position;
    // Pin left edge (uv.x == 0) to the flagpole; wave increases toward the tip!
    float flex = uv.x;
    pos.z += sin(uv.x * 7.0 - uTime * 4.2 + uv.y * 2.0) * 0.09 * flex;
    pos.y += cos(uv.x * 5.0 - uTime * 3.1) * 0.025 * flex;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FLAG_FRAGMENT_SHADER = `
  varying vec2 vUv;
  uniform sampler2D uFlagTex;
  uniform float uTime;
  void main() {
    vec4 tex = texture2D(uFlagTex, vUv);
    // Subtle cloth shading from wind ripples
    float shade = 0.88 + 0.14 * sin(vUv.x * 7.0 - uTime * 4.2);
    gl_FragColor = vec4(tex.rgb * shade, tex.a);
  }
`;

/** Create a waving 3D Exploration Flag planted in the tile (stays visible above fog!) */
function createExplorationFlag3D(
  tileUid: string,
  flagMaterials: THREE.ShaderMaterial[]
): THREE.Group {
  const g = new THREE.Group();
  g.userData.isFlagForTileUid = tileUid;

  // Stone socket base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b3122, roughness: 0.8 })
  );
  base.position.y = 0.04;
  g.add(base);

  // Tall wooden flagpole (rises cleanly above the mist!)
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.04, 1.55, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b4b2a, roughness: 0.75 })
  );
  pole.position.y = 0.8;
  pole.castShadow = true;
  g.add(pole);

  // Golden spearhead finial
  const finial = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.08, 0),
    new THREE.MeshStandardMaterial({
      color: 0xf5cc62,
      emissive: 0x8a6112,
      emissiveIntensity: 0.6,
      metalness: 0.7,
      roughness: 0.25,
    })
  );
  finial.position.y = 1.62;
  g.add(finial);

  // Waving banner cloth — reproduces jeton découverte 08_decouverte (moss-green + vines + silver compass star!)
  const flagMat = new THREE.ShaderMaterial({
    vertexShader: FLAG_VERTEX_SHADER,
    fragmentShader: FLAG_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    uniforms: {
      uFlagTex: { value: getDecouverteFlagTexture() },
      uTime: { value: 0 },
    },
  });
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.54, 18, 8), flagMat);
  cloth.position.set(0.45, 1.26, 0);
  cloth.userData.isFlagForTileUid = tileUid;
  g.add(cloth);
  flagMaterials.push(flagMat);

  // Soft warm golden beacon light so the flag stands out inside the Fog of War!
  const beacon = new THREE.PointLight(0xffcb66, 1.5, 3.6);
  beacon.position.set(0.25, 1.35, 0.25);
  g.add(beacon);

  return g;
}

/** Shared low-poly stylized miniature geometries for instant 3D Diorama rendering */
const TRUNK_GEO = new THREE.CylinderGeometry(0.032, 0.055, 0.34, 6);
const PINE_TIER1_GEO = new THREE.ConeGeometry(0.24, 0.42, 7);
const PINE_TIER2_GEO = new THREE.ConeGeometry(0.18, 0.36, 7);
const PINE_TIER3_GEO = new THREE.ConeGeometry(0.11, 0.28, 7);
const OAK_CROWN_GEO = new THREE.DodecahedronGeometry(0.22, 0);
const OAK_PUFF_GEO = new THREE.DodecahedronGeometry(0.15, 0);
const ROCK_GEO = new THREE.DodecahedronGeometry(0.18, 0);
const TRUNK_MAT = new THREE.MeshStandardMaterial({ color: 0x4b3522, roughness: 0.92 });
const TRUNK_FOG_MAT = new THREE.MeshStandardMaterial({ color: 0x201d19, roughness: 0.95 });

const HOUSE_WALL_MAT = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.88 });
const HOUSE_WALL_FOG_MAT = new THREE.MeshStandardMaterial({ color: 0x3a3731, roughness: 0.95 });
const HOUSE_TIMBER_MAT = new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.92 });
const HOUSE_STONE_MAT = new THREE.MeshStandardMaterial({ color: 0x625d55, roughness: 0.94 });
const HOUSE_WINDOW_MAT = new THREE.MeshStandardMaterial({
  color: 0xffd27a,
  emissive: 0xffa733,
  emissiveIntensity: 0.95,
  roughness: 0.3,
});
const ELVEN_MARBLE_MAT = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.55, metalness: 0.08 });
const ELVEN_MARBLE_FOG_MAT = new THREE.MeshStandardMaterial({ color: 0x454442, roughness: 0.8 });

function createSceneryProp3D(
  prop: SceneryProp,
  planeW: number,
  planeH: number,
  isFog: boolean,
  swayingTrees: Array<{ obj: THREE.Object3D; phase: number; amp: number }>
): THREE.Group {
  const [u, v, type, sc, hexColor, rotRad = 0] = prop;
  const g = new THREE.Group();
  const lx = (u - 0.5) * planeW;
  const lz = (v - 0.5) * planeH;
  g.position.set(lx, 0.14, lz);
  g.rotation.y = rotRad || ((u * 17.3 + v * 31.7) % (Math.PI * 2));

  const baseColor = new THREE.Color(hexColor);
  if (isFog) {
    baseColor.multiplyScalar(0.26);
  } else if (type !== 'h' && type !== 'e') {
    baseColor.offsetHSL(0, 0.06, 0.03);
  }
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: type === 'r' ? 0.92 : 0.84,
    flatShading: true,
  });

  if (type === 'h') {
    // 3D Middle-earth Half-Timbered Village House (Bree / Shire style!)
    const s = sc * 0.92;
    const wallMat = isFog ? HOUSE_WALL_FOG_MAT : HOUSE_WALL_MAT;
    const roofMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.88,
      flatShading: true,
    });

    // Stone foundation plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68 * s, 0.14 * s, 0.52 * s), HOUSE_STONE_MAT);
    plinth.position.y = 0.07 * s;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    // Cream plaster main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.42 * s, 0.46 * s), wallMat);
    body.position.y = 0.34 * s;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Dark timber corner beams & horizontal crossbeam
    const beamH = new THREE.Mesh(new THREE.BoxGeometry(0.65 * s, 0.045 * s, 0.49 * s), HOUSE_TIMBER_MAT);
    beamH.position.y = 0.36 * s;
    g.add(beamH);
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(0.65 * s, 0.045 * s, 0.49 * s), HOUSE_TIMBER_MAT);
    beamTop.position.y = 0.54 * s;
    g.add(beamTop);

    // Pitched triangular gable roof (4-sided cone rotated 45deg, stretched along X)
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46 * s, 0.42 * s, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.16, 1.0, 0.90);
    roof.position.y = 0.74 * s;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    // Stone chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.36 * s, 0.11 * s), HOUSE_STONE_MAT);
    chimney.position.set(0.18 * s, 0.78 * s, -0.10 * s);
    chimney.castShadow = true;
    g.add(chimney);

    // Warm glowing medieval windows (dimmed if fogged)
    if (!isFog) {
      const win1 = new THREE.Mesh(new THREE.PlaneGeometry(0.10 * s, 0.12 * s), HOUSE_WINDOW_MAT);
      win1.position.set(-0.14 * s, 0.34 * s, 0.235 * s);
      g.add(win1);
      const win2 = new THREE.Mesh(new THREE.PlaneGeometry(0.10 * s, 0.12 * s), HOUSE_WINDOW_MAT);
      win2.position.set(0.14 * s, 0.34 * s, 0.235 * s);
      g.add(win2);
      const winBack = new THREE.Mesh(new THREE.PlaneGeometry(0.11 * s, 0.12 * s), HOUSE_WINDOW_MAT);
      winBack.rotation.y = Math.PI;
      winBack.position.set(0, 0.34 * s, -0.235 * s);
      g.add(winBack);
    }
    return g;
  }

  if (type === 'e') {
    // 3D Elven Pavilion / Gazebo (tile 300A!)
    const s = sc * 1.02;
    const marbleMat = isFog ? ELVEN_MARBLE_FOG_MAT : ELVEN_MARBLE_MAT;

    // Stepped circular white marble dais
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(0.62 * s, 0.68 * s, 0.08 * s, 16), marbleMat);
    step1.position.y = 0.04 * s;
    step1.castShadow = true;
    step1.receiveShadow = true;
    g.add(step1);

    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(0.50 * s, 0.55 * s, 0.08 * s, 16), marbleMat);
    step2.position.y = 0.12 * s;
    step2.castShadow = true;
    g.add(step2);

    // 6 slender white Elven columns in a ring
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * s, 0.044 * s, 0.62 * s, 8), marbleMat);
      col.position.set(Math.cos(a) * 0.42 * s, 0.46 * s, Math.sin(a) * 0.42 * s);
      col.castShadow = true;
      g.add(col);
    }

    // Ring entablature
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42 * s, 0.045 * s, 8, 18), marbleMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.76 * s;
    g.add(ring);

    // Graceful pointed Elven lattice dome (wireframe-accented + translucent inner shell)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.43 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({
        color: isFog ? 0x454442 : 0xebe4d8,
        roughness: 0.45,
        wireframe: true,
      })
    );
    dome.scale.set(1, 1.42, 1);
    dome.position.y = 0.74 * s;
    g.add(dome);

    const domeInner = new THREE.Mesh(
      new THREE.SphereGeometry(0.40 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({
        color: isFog ? 0x303030 : 0xdad2c4,
        roughness: 0.6,
        transparent: true,
        opacity: 0.55,
      })
    );
    domeInner.scale.set(1, 1.38, 1);
    domeInner.position.y = 0.74 * s;
    g.add(domeInner);

    if (!isFog) {
      const elvenGlow = new THREE.PointLight(0xd9f0ff, 1.2, 3.2);
      elvenGlow.position.y = 0.52 * s;
      g.add(elvenGlow);
    }
    return g;
  }

  if (type === 'w') {
    // 3D Weathered Stone Ruins / Crumbled Fortress Wall Corner
    const s = sc * 0.96;
    const stoneMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.94,
      flatShading: true,
    });
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.76 * s, 0.36 * s, 0.16 * s), stoneMat);
    w1.position.set(0, 0.18 * s, 0.24 * s);
    w1.castShadow = true;
    w1.receiveShadow = true;
    g.add(w1);

    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.44 * s, 0.64 * s), stoneMat);
    w2.position.set(-0.30 * s, 0.22 * s, 0);
    w2.castShadow = true;
    w2.receiveShadow = true;
    g.add(w2);

    // Broken battlement & fallen stone rubble
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.20 * s, 0.56 * s, 0.20 * s), stoneMat);
    pillar.position.set(-0.30 * s, 0.28 * s, 0.24 * s);
    pillar.castShadow = true;
    g.add(pillar);

    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.16 * s, 0.16 * s), stoneMat);
    merlon.position.set(0.18 * s, 0.42 * s, 0.24 * s);
    merlon.castShadow = true;
    g.add(merlon);

    const rubble = new THREE.Mesh(ROCK_GEO, stoneMat);
    rubble.scale.set(0.65 * s, 0.45 * s, 0.65 * s);
    rubble.position.set(0.12 * s, 0.06 * s, -0.08 * s);
    g.add(rubble);
    return g;
  }

  if (type === 'b') {
    // 3D Arched Stone Bridge crossing the river (tile 400A!)
    const s = sc * 1.05;
    const bridgeMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.92,
      flatShading: true,
    });
    // Bridge deck slightly arched
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.15 * s, 0.12 * s, 0.46 * s), bridgeMat);
    deck.position.y = 0.22 * s;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // Two stone piers resting in the riverbed
    for (const sx of [-0.42, 0.42]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.36 * s, 0.48 * s), bridgeMat);
      pier.position.set(sx * s, 0.04 * s, 0);
      pier.castShadow = true;
      g.add(pier);
    }
    // Left & right low stone parapets
    for (const sz of [-0.21, 0.21]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.15 * s, 0.15 * s, 0.06 * s), bridgeMat);
      rail.position.set(0, 0.34 * s, sz * s);
      rail.castShadow = true;
      g.add(rail);
    }
    return g;
  }

  if (type === 'c') {
    // 3D Glowing Cavern Crystals / Dragon Hoard / Molten Brazier
    const s = sc * 0.95;
    const crystalMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: isFog ? 0.15 : 0.75,
      roughness: 0.25,
      metalness: 0.35,
      flatShading: true,
    });
    const shards: Array<[number, number, number, number, number]> = [
      [0, 0.26, 0, 0.14, 0.54],
      [0.14, 0.18, 0.08, 0.10, 0.36],
      [-0.13, 0.20, -0.07, 0.11, 0.40],
      [0.05, 0.14, -0.14, 0.09, 0.28],
    ];
    for (let i = 0; i < shards.length; i++) {
      const [sx, sy, sz, rad, h] = shards[i];
      const shard = new THREE.Mesh(new THREE.ConeGeometry(rad * s, h * s, 5), crystalMat);
      shard.position.set(sx * s, sy * s, sz * s);
      shard.rotation.set((i - 1.5) * 0.14, i * 1.2, (1.5 - i) * 0.12);
      shard.castShadow = true;
      g.add(shard);
    }
    if (!isFog) {
      const glow = new THREE.PointLight(baseColor, 1.35, 3.4);
      glow.position.y = 0.48 * s;
      g.add(glow);
    }
    return g;
  }

  if (type === 'r') {
    const rock = new THREE.Mesh(ROCK_GEO, mat);
    rock.scale.set(sc * 0.95, sc * 0.72, sc * 0.85);
    rock.position.y = 0.08 * sc;
    rock.rotation.set(u * 3.1, v * 5.2, u * 1.7);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  } else if (type === 'p') {
    // Refined stylized pine/conifer
    const s = sc * 0.82;
    const trunk = new THREE.Mesh(TRUNK_GEO, isFog ? TRUNK_FOG_MAT : TRUNK_MAT);
    trunk.position.y = 0.17 * s;
    trunk.scale.setScalar(s);
    trunk.castShadow = true;
    g.add(trunk);

    const canopy = new THREE.Group();
    const t1 = new THREE.Mesh(PINE_TIER1_GEO, mat);
    t1.position.y = 0.42 * s;
    t1.scale.setScalar(s);
    t1.castShadow = true;
    canopy.add(t1);

    const t2 = new THREE.Mesh(PINE_TIER2_GEO, mat);
    t2.position.y = 0.66 * s;
    t2.scale.setScalar(s);
    t2.castShadow = true;
    canopy.add(t2);

    const t3 = new THREE.Mesh(PINE_TIER3_GEO, mat);
    t3.position.y = 0.86 * s;
    t3.scale.setScalar(s);
    t3.castShadow = true;
    canopy.add(t3);

    g.add(canopy);
    swayingTrees.push({ obj: canopy, phase: u * 19 + v * 23, amp: 0.028 });
  } else {
    // Refined Middle-earth oak or autumn tree
    const s = sc * 0.78;
    const trunk = new THREE.Mesh(TRUNK_GEO, isFog ? TRUNK_FOG_MAT : TRUNK_MAT);
    trunk.position.y = 0.16 * s;
    trunk.scale.setScalar(s);
    trunk.castShadow = true;
    g.add(trunk);

    const canopy = new THREE.Group();
    const main = new THREE.Mesh(OAK_CROWN_GEO, mat);
    main.position.y = 0.46 * s;
    main.scale.set(s * 1.08, s * 0.92, s * 1.05);
    main.castShadow = true;
    canopy.add(main);

    const p1 = new THREE.Mesh(OAK_PUFF_GEO, mat);
    p1.position.set(0.14 * s, 0.39 * s, 0.08 * s);
    p1.scale.setScalar(s);
    p1.castShadow = true;
    canopy.add(p1);

    const p2 = new THREE.Mesh(OAK_PUFF_GEO, mat);
    p2.position.set(-0.12 * s, 0.41 * s, -0.09 * s);
    p2.scale.setScalar(s * 0.92);
    p2.castShadow = true;
    canopy.add(p2);

    g.add(canopy);
    swayingTrees.push({ obj: canopy, phase: u * 27 + v * 13, amp: 0.025 });
  }

  return g;
}

function tileCenter2D(tile: PlacedTile): { x: number; y: number; w: number; h: number } {
  const key = `${tile.code}${tile.side}`.toUpperCase();
  const asset = BUILTIN_TILE_ASSETS[key];
  const w = asset ? asset.w * WORLD_TILE_SCALE : CELL_SIZE * 2;
  const h = asset ? asset.h * WORLD_TILE_SCALE : CELL_SIZE * 2;
  return {
    x: tile.gridX * CELL_SIZE + w / 2,
    y: tile.gridY * CELL_SIZE + h / 2,
    w,
    h,
  };
}

const miniatureTexLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
const cachedGlbModels = new Map<string, Promise<THREE.Group | null>>();

function loadMiniGlb(slug: string, targetHeight = 1.78): Promise<THREE.Group | null> {
  const key = `${slug}:${targetHeight}`;
  const existing = cachedGlbModels.get(key);
  if (existing) return existing;
  const url = `./assets/models/${slug}.glb`;
  const p = new Promise<THREE.Group | null>((resolve) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const s = targetHeight / Math.max(size.y, 0.001);
        root.scale.setScalar(s);
        root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const hasVColor = Boolean(mesh.geometry?.attributes?.color);
            if (hasVColor) {
              mesh.material = new THREE.MeshStandardMaterial({
                vertexColors: true,
                roughness: 0.72,
                metalness: 0.08,
              });
            }
          }
        });
        const wrapper = new THREE.Group();
        wrapper.add(root);
        resolve(wrapper);
      },
      undefined,
      () => resolve(null)
    );
  });
  cachedGlbModels.set(key, p);
  return p;
}

/**
 * Option 1: Watertight Welded Double-Sided 3D Painted Miniature on a classic 3D tabletop base!
 * - Front & back silhouettes are welded at z=0 (zero gap / zero seam tear!)
 * - Clean 3D miniature base moves smoothly with the hero!
 */
function createSculptedMiniature3D(
  frontUrl: string,
  backUrl: string,
  depthUrl: string,
  height = 1.72,
  aspect = 512 / 640
): THREE.Group {
  const g = new THREE.Group();

  // 1. Classic 3D Tabletop Miniature Base (black beveled rim + warm earth top)
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0x1d1b18, roughness: 0.62, metalness: 0.3 })
  );
  rim.position.y = 0.06;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  const earth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.40, 0.40, 0.03, 24),
    new THREE.MeshStandardMaterial({ color: 0x6f553b, roughness: 0.94 })
  );
  earth.position.y = 0.125;
  earth.receiveShadow = true;
  g.add(earth);

  // 2. Watertight Welded Double-Sided 3D Relief Figure — plumper 3D volume, feet resting right on top of the base!
  const w = height * aspect;
  const h = height;
  const centerY = 0.145 + h / 2;

  const frontTex = miniatureTexLoader.load(frontUrl);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = 8;

  const backTex = miniatureTexLoader.load(backUrl);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = 8;

  const depthTex = miniatureTexLoader.load(depthUrl);

  const frontGeo = new THREE.PlaneGeometry(w, h, 64, 80);
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    displacementMap: depthTex,
    displacementScale: 0.34,
    displacementBias: 0.0,
    transparent: true,
    alphaTest: 0.45,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.FrontSide,
  });
  const frontMesh = new THREE.Mesh(frontGeo, frontMat);
  frontMesh.position.set(0, centerY, 0);
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;
  g.add(frontMesh);

  const backGeo = new THREE.PlaneGeometry(w, h, 64, 80);
  const backDepthTex = miniatureTexLoader.load(depthUrl);
  backDepthTex.wrapS = THREE.RepeatWrapping;
  backDepthTex.repeat.x = -1;
  backDepthTex.offset.x = 1;

  const backMat = new THREE.MeshStandardMaterial({
    map: backTex,
    displacementMap: backDepthTex,
    displacementScale: 0.34,
    displacementBias: 0.0,
    transparent: true,
    alphaTest: 0.45,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.FrontSide,
  });
  const backMesh = new THREE.Mesh(backGeo, backMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.set(0, centerY, 0);
  backMesh.castShadow = true;
  backMesh.receiveShadow = true;
  g.add(backMesh);

  return g;
}

function createHeroMiniature3D(token: PlacedToken): THREE.Group {
  const group = new THREE.Group();
  const idLower = `${token.templateId} ${token.label}`.toLowerCase();
  const isGandalf = idLower.includes('gandalf');
  const isCalamente =
    idLower.includes('calamente') ||
    idLower.includes('calaminth') ||
    idLower.includes('touque') ||
    idLower.includes('took');
  const isRenerien =
    idLower.includes('renerien') ||
    idLower.includes('rénëríen') ||
    idLower.includes('rénéríen') ||
    idLower.includes('ren');

  // Permanent luminous base halo so every Hero stands out clearly on any terrain
  const heroHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 36),
    new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  heroHalo.rotation.x = -Math.PI / 2;
  heroHalo.position.y = 0.055;
  heroHalo.renderOrder = 10;
  heroHalo.name = 'heroHalo';
  group.add(heroHalo);

  const heroRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.032, 10, 36),
    new THREE.MeshStandardMaterial({
      color: 0x7ef2ff,
      emissive: new THREE.Color(0x22d3ee),
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.4,
    })
  );
  heroRim.rotation.x = Math.PI / 2;
  heroRim.position.y = 0.075;
  heroRim.renderOrder = 10;
  heroRim.name = 'heroRim';
  group.add(heroRim);

  // Blinking emerald-green outer selection ring when hero is actively selected
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.54, 0.74, 36),
    new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.065;
  ring.renderOrder = 11;
  ring.name = 'selectionRing';
  group.add(ring);

  const body = new THREE.Group();
  body.name = 'animBody';
  group.add(body);

  // Normalize hero slug for automatic 360° GLB loading (public/assets/models/<slug>.glb)
  const glbSlug = isGandalf
    ? 'gandalf'
    : isCalamente
    ? 'calamente'
    : isRenerien
    ? 'renerien'
    : token.templateId.toLowerCase().replace(/[^a-z0-9_]/g, '');
  const glbHeight = isGandalf ? 1.88 : isCalamente ? 1.38 : 1.76;
  const fallbackWrap = new THREE.Group();
  body.add(fallbackWrap);

  if (isGandalf) {
    const sculpted = createSculptedMiniature3D(
      './assets/miniatures/gandalf_front.webp',
      './assets/miniatures/gandalf_back.webp',
      './assets/miniatures/gandalf_depth.png',
      1.85,
      512 / 640
    );
    fallbackWrap.add(sculpted);

    const staffLight = new THREE.PointLight(0x9be7ff, 1.35, 4.2);
    staffLight.position.set(-0.36, 1.75, 0.16);
    body.add(staffLight);
  } else if (isCalamente) {
    const sculpted = createSculptedMiniature3D(
      './assets/miniatures/calamente_front.webp',
      './assets/miniatures/calamente_back.webp',
      './assets/miniatures/calamente_depth.png',
      1.42,
      1.0
    );
    fallbackWrap.add(sculpted);
  } else if (isRenerien) {
    const sculpted = createSculptedMiniature3D(
      './assets/miniatures/renerien_front.webp',
      './assets/miniatures/renerien_back.webp',
      './assets/miniatures/renerien_depth.png',
      1.78,
      512 / 640
    );
    fallbackWrap.add(sculpted);
  } else {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.46, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0x262118, roughness: 0.6, metalness: 0.35 })
    );
    base.position.y = 0.06;
    base.castShadow = true;
    base.receiveShadow = true;
    fallbackWrap.add(base);

    const heroColor = new THREE.Color(token.color || '#3e7a52');
    const cloak = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.82, 12),
      new THREE.MeshStandardMaterial({ color: heroColor, roughness: 0.8 })
    );
    cloak.position.y = 0.5;
    cloak.castShadow = true;
    fallbackWrap.add(cloak);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xe8c7a7, roughness: 0.7 })
    );
    head.position.y = 1.02;
    head.castShadow = true;
    fallbackWrap.add(head);

    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.024, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xd9b152, metalness: 0.7, roughness: 0.3 })
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 1.12;
    fallbackWrap.add(crown);
  }

  // If a real 360° .glb exists in public/assets/models/<slug>.glb, seamlessly swap it in!
  if (glbSlug) {
    loadMiniGlb(glbSlug, glbHeight).then((glbModel) => {
      if (glbModel) {
        body.remove(fallbackWrap);
        body.add(glbModel.clone(true));
      }
    });
  }

  return group;
}

/**
 * Computes a tile-hugging 3D walking polyline from `start` to `end` across connected tiles.
 * - Keeps the hero on placed tiles by routing through shared tile seams and tile centers.
 * - Strongly prefers explored (non-fogged) tiles when multiple routes exist (8x penalty on fogged transit tiles).
 * - If paths have equal explored status, shortest route wins naturally.
 */
function computeTileWalkPath(
  start: THREE.Vector3,
  end: THREE.Vector3,
  tiles: PlacedTile[],
  targetTileUid?: string
): { waypoints: THREE.Vector3[]; blocked: boolean; reachedEnd: THREE.Vector3 } {
  if (tiles.length <= 1) {
    return { waypoints: [start.clone(), end.clone()], blocked: false, reachedEnd: end.clone() };
  }

  interface TileNode {
    tile: PlacedTile;
    center: THREE.Vector3;
    radius: number;
    edges: ReturnType<typeof getTileWorldEdges>;
    explored: boolean;
  }

  const nodes: TileNode[] = tiles.map((tile) => {
    const key = `${tile.code}${tile.side}`.toUpperCase();
    const asset = BUILTIN_TILE_ASSETS[key];
    const w = (asset ? asset.w * WORLD_TILE_SCALE : CELL_SIZE * 2) * SCALE;
    const h = (asset ? asset.h * WORLD_TILE_SCALE : CELL_SIZE * 2) * SCALE;
    const cx = tile.gridX * CELL_SIZE * SCALE + w / 2;
    const cz = tile.gridY * CELL_SIZE * SCALE + h / 2;
    return {
      tile,
      center: new THREE.Vector3(cx, 0.16, cz),
      radius: Math.hypot(w, h) * 0.48,
      edges: getTileWorldEdges(tile),
      explored: tile.explored !== false,
    };
  });

  const findNearestIdx = (pt: THREE.Vector3): number => {
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.hypot(pt.x - nodes[i].center.x, pt.z - nodes[i].center.z);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const startIdx = findNearestIdx(start);
  let destIdx = targetTileUid ? nodes.findIndex((n) => n.tile.uid === targetTileUid) : -1;
  if (destIdx < 0) destIdx = findNearestIdx(end);

  if (startIdx === destIdx) {
    return { waypoints: [start.clone(), end.clone()], blocked: false, reachedEnd: end.clone() };
  }

  // Build tile adjacency graph using shared magnetic edges (portals)
  interface AdjEdge {
    to: number;
    seam: THREE.Vector3;
    baseDist: number;
  }
  const adj: AdjEdge[][] = nodes.map(() => []);

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const ni = nodes[i];
      const nj = nodes[j];
      let bestSeam: THREE.Vector3 | null = null;
      let bestEdgeDist = 72; // 2D world px tolerance for touching edges

      if (ni.edges.length > 0 && nj.edges.length > 0) {
        const specI = SPECIAL_TILES_MANIFEST[`${ni.tile.code}${ni.tile.side}`.toUpperCase()];
        const specJ = SPECIAL_TILES_MANIFEST[`${nj.tile.code}${nj.tile.side}`.toUpperCase()];
        for (let ei = 0; ei < ni.edges.length; ei++) {
          // On special dark-border tiles, only arrow-marked openEdges allow passage!
          if (specI?.isDarkBorder && !specI.openEdges.includes(ei)) continue;
          const e1 = ni.edges[ei];
          for (let ej = 0; ej < nj.edges.length; ej++) {
            if (specJ?.isDarkBorder && !specJ.openEdges.includes(ej)) continue;
            const e2 = nj.edges[ej];
            const d2d = Math.hypot(e1.wx - e2.wx, e1.wy - e2.wy);
            if (d2d < bestEdgeDist) {
              bestEdgeDist = d2d;
              bestSeam = new THREE.Vector3(
                ((e1.wx + e2.wx) / 2) * SCALE,
                0.16,
                ((e1.wy + e2.wy) / 2) * SCALE
              );
            }
          }
        }
      }

      // Fallback ONLY for custom tiles without edge metadata (so dark-border walls are strictly respected!)
      if (!bestSeam && (ni.edges.length === 0 || nj.edges.length === 0)) {
        const centerDist = ni.center.distanceTo(nj.center);
        if (centerDist <= (ni.radius + nj.radius) * 0.98) {
          bestSeam = ni.center.clone().add(nj.center).multiplyScalar(0.5);
        }
      }

      if (bestSeam) {
        const baseDist = ni.center.distanceTo(bestSeam) + bestSeam.distanceTo(nj.center);
        adj[i].push({ to: j, seam: bestSeam, baseDist });
        adj[j].push({ to: i, seam: bestSeam, baseDist });
      }
    }
  }

  // Dijkstra with strong preference for explored (discovered) tiles
  const distArr = new Array<number>(nodes.length).fill(Infinity);
  const prevNode = new Array<number>(nodes.length).fill(-1);
  const prevSeam: Array<THREE.Vector3 | null> = new Array(nodes.length).fill(null);
  const visited = new Array<boolean>(nodes.length).fill(false);
  distArr[startIdx] = 0;

  for (let step = 0; step < nodes.length; step++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (!visited[i] && distArr[i] < best) {
        best = distArr[i];
        u = i;
      }
    }
    if (u < 0 || u === destIdx) break;
    visited[u] = true;

    for (const edge of adj[u]) {
      const v = edge.to;
      if (visited[v]) continue;
      // Heavily penalize transiting through unexplored (fogged) tiles
      const isFogTransit = !nodes[v].explored && v !== destIdx;
      const weight = edge.baseDist * (isFogTransit ? 8.0 : 1.0);
      if (distArr[u] + weight < distArr[v]) {
        distArr[v] = distArr[u] + weight;
        prevNode[v] = u;
        prevSeam[v] = edge.seam;
      }
    }
  }

  // Destination tile unreachable (no connected open passage / arrow) -> STOP right in front of the tile!
  let blocked = false;
  let actualDestIdx = destIdx;
  let actualEnd = end.clone();

  if (!Number.isFinite(distArr[destIdx])) {
    blocked = true;
    // Find the closest reachable tile to stop right in front of the inaccessible tile
    let bestReach = startIdx;
    let bestD = nodes[startIdx].center.distanceTo(end);
    for (let i = 0; i < nodes.length; i++) {
      if (!Number.isFinite(distArr[i])) continue;
      const d = nodes[i].center.distanceTo(end);
      if (d < bestD) {
        bestD = d;
        bestReach = i;
      }
    }
    if (bestReach === startIdx) {
      return { waypoints: [start.clone()], blocked: true, reachedEnd: start.clone() };
    }
    actualDestIdx = bestReach;
    actualEnd = nodes[bestReach].center.clone();
  }

  // Reconstruct tile chain: startIdx -> ... -> actualDestIdx
  const tileChain: number[] = [];
  const seamChain: THREE.Vector3[] = [];
  let cur = actualDestIdx;
  while (cur !== -1) {
    tileChain.push(cur);
    if (prevSeam[cur]) seamChain.push(prevSeam[cur]!);
    cur = prevNode[cur];
  }
  tileChain.reverse();
  seamChain.reverse();

  // Build smooth polyline staying inside tiles & crossing at seams
  const rawPts: THREE.Vector3[] = [start.clone()];
  for (let i = 0; i < seamChain.length; i++) {
    rawPts.push(seamChain[i].clone());
    // Pass through intermediate tile centers so the hero hugs the tile interior
    if (i < seamChain.length - 1) {
      rawPts.push(nodes[tileChain[i + 1]].center.clone());
    }
  }
  rawPts.push(actualEnd.clone());

  // Deduplicate very close consecutive points
  const waypoints: THREE.Vector3[] = [rawPts[0]];
  for (let i = 1; i < rawPts.length; i++) {
    if (rawPts[i].distanceTo(waypoints[waypoints.length - 1]) >= 0.12) {
      waypoints.push(rawPts[i]);
    }
  }
  if (waypoints.length < 2) {
    return { waypoints: [start.clone(), actualEnd.clone()], blocked, reachedEnd: actualEnd.clone() };
  }
  return { waypoints, blocked, reachedEnd: actualEnd.clone() };
}

export const Board3DView: React.FC<Board3DViewProps> = ({
  layer,
  selectedTileUid,
  selectedTokenUid,
  onSelectTile,
  onSelectToken,
  onMoveToken,
  onRequestExploreTile,
  onDropBoardItem,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [movingHeroUid, setMovingHeroUid] = useState<string | null>(null);
  const [walkingStatus, setWalkingStatus] = useState<string | null>(null);
  const [isDropHover, setIsDropHover] = useState(false);
  const showDioramaProps = true;

  const movingHeroRef = useRef<string | null>(null);
  movingHeroRef.current = movingHeroUid;

  const callbacksRef = useRef({
    onSelectTile,
    onSelectToken,
    onMoveToken,
    onRequestExploreTile,
  });
  callbacksRef.current = {
    onSelectTile,
    onSelectToken,
    onMoveToken,
    onRequestExploreTile,
  };

  // Persist camera angle & target across re-renders so adding/rotating tiles NEVER resets your view!
  const savedCameraRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMovingHeroUid(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Keep hero walking mode in sync when deselected from the bottom bar button
  useEffect(() => {
    if (!selectedTokenUid) {
      setMovingHeroUid(null);
    }
  }, [selectedTokenUid]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1511);
    scene.fog = new THREE.FogExp2(0x0f1511, 0.0085);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 150);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.04;
    controls.minDistance = 1.6;
    controls.maxDistance = 52;
    controlsRef.current = controls;

    // Bright, crisp Middle-earth daylight (clear on both mobile OLED and desktop!)
    const hemiLight = new THREE.HemisphereLight(0xf4f8ff, 0x4b4232, 1.45);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff0d4, 2.25);
    dirLight.position.set(12, 16, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 48;
    const d = 18;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0xdcebff, 0.65);
    fillLight.position.set(-10, 12, -8);
    scene.add(fillLight);

    const tablePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x0e130f, roughness: 0.96 })
    );
    tablePlane.rotation.x = -Math.PI / 2;
    tablePlane.position.y = -0.63;
    tablePlane.receiveShadow = true;
    scene.add(tablePlane);

    const textureLoader = new THREE.TextureLoader();
    const waterShaderMaterials: THREE.ShaderMaterial[] = [];
    const mistShaderMaterials: THREE.ShaderMaterial[] = [];
    const flagShaderMaterials: THREE.ShaderMaterial[] = [];
    const swayingTrees: Array<{ obj: THREE.Object3D; phase: number; amp: number }> = [];
    const dioramaAnimated: DioramaAnimatedItem[] = [];
    const dioramaPropObjects: THREE.Object3D[] = [];
    const clickableTileMeshes: THREE.Object3D[] = [];
    const clickableFlagGroups: THREE.Object3D[] = [];
    const clickableOtherTokens: THREE.Object3D[] = [];
    const heroGroups = new Map<string, THREE.Group>();
    const animatedElements: AnimatedElementRef[] = [];
    const tileByUid = new Map<string, PlacedTile>();

    let sumX = 0;
    let sumZ = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let tileCount = 0;

    for (const tile of layer.tiles) {
      tileByUid.set(tile.uid, tile);
      const { x, y, w, h } = tileCenter2D(tile);
      const wx = x * SCALE;
      const wz = y * SCALE;
      const halfW = (w * SCALE) / 2;
      const halfH = (h * SCALE) / 2;
      sumX += wx;
      sumZ += wz;
      if (wx - halfW < minX) minX = wx - halfW;
      if (wx + halfW > maxX) maxX = wx + halfW;
      if (wz - halfH < minZ) minZ = wz - halfH;
      if (wz + halfH > maxZ) maxZ = wz + halfH;
      tileCount++;

      const tileGroup = new THREE.Group();
      tileGroup.position.set(wx, 0, wz);
      tileGroup.rotation.y = (-tile.rotation * Math.PI) / 180;
      scene.add(tileGroup);

      const key = `${tile.code}${tile.side}`.toUpperCase();
      const asset = BUILTIN_TILE_ASSETS[key];
      const info3D = TILES_3D_MANIFEST[key];
      const specialInfo = SPECIAL_TILES_MANIFEST[key];
      const planeW = w * SCALE;
      const planeH = h * SCALE;
      const isFog = tile.explored === false;
      const isDarkness = tile.darkness ?? specialInfo?.defaultDarkness ?? false;
      const isDifficult = tile.difficultTerrain ?? specialInfo?.defaultDifficult ?? false;
      const isSelectedTile = tile.uid === selectedTileUid;

      if (asset) {
        // Use compass-inpainted albedo when available!
        const albedoUrl = info3D ? `./assets/tiles_3d/${key}_albedo.webp` : asset.src;
        // Official LOTR JIME look: unexplored tiles render in crisp warm black & white / parchment-grayscale!
        const tex = isFog
          ? loadGrayscaleTileTexture(albedoUrl)
          : textureLoader.load(albedoUrl);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;

        if (info3D) {
          const heightTex = textureLoader.load(`./assets/tiles_3d/${key}_height.png`);
          const normalTex = textureLoader.load(`./assets/tiles_3d/${key}_normal.png`);
          const waterTex = textureLoader.load(`./assets/tiles_3d/${key}_water.png`);

          const terrainGeo = new THREE.PlaneGeometry(planeW, planeH, 128, 128);
          const terrainMat = new THREE.MeshStandardMaterial({
            map: tex,
            displacementMap: heightTex,
            displacementScale: 0.90,
            displacementBias: -0.28,
            normalMap: normalTex,
            normalScale: new THREE.Vector2(1.75, 1.75),
            transparent: true,
            alphaTest: 0.38,
            roughness: 0.86,
            metalness: 0.05,
            color: isFog
              ? new THREE.Color(0xe6e0d4)
              : isDarkness
              ? new THREE.Color(0x887fb0)
              : new THREE.Color(0xffffff),
            emissive: isSelectedTile
              ? new THREE.Color(0x523708)
              : isDarkness && !isFog
              ? new THREE.Color(0x1f0f38)
              : new THREE.Color(0x000000),
            emissiveIntensity: isSelectedTile ? 0.5 : isDarkness && !isFog ? 0.35 : 0,
          });
          const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
          terrainMesh.rotation.x = -Math.PI / 2;
          terrainMesh.position.y = 0.08;
          terrainMesh.castShadow = true;
          terrainMesh.receiveShadow = true;
          terrainMesh.userData.tileUid = tile.uid;
          tileGroup.add(terrainMesh);
          clickableTileMeshes.push(terrainMesh);

          // Realistic GLSL Animated Water Shader — sits cleanly INSIDE the carved riverbed (y=-0.18) and BELOW riverbanks (y=+0.12)!
          const waterMat = new THREE.ShaderMaterial({
            vertexShader: WATER_VERTEX_SHADER,
            fragmentShader: WATER_FRAGMENT_SHADER,
            transparent: true,
            depthWrite: false,
            uniforms: {
              uWaterMask: { value: waterTex },
              uTime: { value: 0 },
              uFogged: { value: isFog ? 1.0 : 0.0 },
            },
          });
          const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH, 48, 48), waterMat);
          waterMesh.rotation.x = -Math.PI / 2;
          waterMesh.position.y = -0.02;
          waterMesh.renderOrder = 2;
          tileGroup.add(waterMesh);
          waterShaderMaterials.push(waterMat);

          // Rich 3D Diorama Scenery across ALL 83 Journey tiles (revealed when explored; clears automatically under Heroes!)
          if (showDioramaProps && !isFog) {
            const richDiorama = createRichDioramaForTile(
              key,
              planeW,
              planeH,
              dioramaAnimated,
              info3D.props,
              dioramaPropObjects
            );
            if (richDiorama) tileGroup.add(richDiorama);
          }

          // Highlight open passage arrows on special dark-border tiles (always visible once explored!)
          if (specialInfo?.isDarkBorder && !isFog) {
            const passages3D = createPassageHighlights3D(asset, specialInfo.openEdges);
            if (passages3D) tileGroup.add(passages3D);
          }

          // Darkness (Ténèbres) moody violet atmosphere + edge-mounted official Darkness emblem!
          if (isDarkness && !isFog) {
            const darkness3D = createDarknessEffect3D(asset, planeW, planeH, dioramaAnimated);
            tileGroup.add(darkness3D);
          }

          // Difficult Terrain (Sol accidenté) ochre aura + edge-mounted official medallion!
          if (isDifficult && !isFog) {
            const difficult3D = createDifficultTerrainEffect3D(asset, planeW, planeH, dioramaAnimated, isDarkness);
            tileGroup.add(difficult3D);
          }
        } else {
          const topMat = new THREE.MeshStandardMaterial({
            map: tex,
            transparent: true,
            alphaTest: 0.35,
            roughness: 0.86,
            color: isFog
              ? new THREE.Color(0xe6e0d4)
              : isDarkness
              ? new THREE.Color(0x887fb0)
              : new THREE.Color(0xffffff),
            emissive: isSelectedTile
              ? new THREE.Color(0x523708)
              : isDarkness && !isFog
              ? new THREE.Color(0x1f0f38)
              : new THREE.Color(0x000000),
            emissiveIntensity: isSelectedTile ? 0.5 : isDarkness && !isFog ? 0.35 : 0,
          });
          const topMesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), topMat);
          topMesh.rotation.x = -Math.PI / 2;
          topMesh.position.y = 0.08;
          topMesh.receiveShadow = true;
          topMesh.userData.tileUid = tile.uid;
          tileGroup.add(topMesh);
          clickableTileMeshes.push(topMesh);
        }

        // Solid 3D Beveled Hexagonal Plinth for Journey tiles (interlocking tabletop terrain base!)
        const hexPlinth = !key.startsWith('C') ? createTileHexPlinth3D(asset) : null;
        if (hexPlinth) {
          tileGroup.add(hexPlinth);
        } else {
          // Fallback tactile thickness slabs for Battle Boards (C1A / C1B)
          const underMat = new THREE.MeshStandardMaterial({
            map: tex,
            transparent: true,
            alphaTest: 0.35,
            color: isSelectedTile ? 0xb58328 : 0x241f18,
            roughness: 0.95,
          });
          for (const dy of [-0.06, -0.13, -0.20, -0.27]) {
            const slab = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), underMat);
            slab.rotation.x = -Math.PI / 2;
            slab.position.y = dy;
            slab.castShadow = true;
            tileGroup.add(slab);
          }
        }

        // Atmospheric Drifting Fog of War Shader (hugs exact tile silhouette, NO black spheres!)
        if (isFog) {
          const mistMat = new THREE.ShaderMaterial({
            vertexShader: MIST_VERTEX_SHADER,
            fragmentShader: MIST_FRAGMENT_SHADER,
            transparent: true,
            depthWrite: false,
            uniforms: {
              uTileAlpha: { value: tex },
              uTime: { value: 0 },
            },
          });
          const mistPlane = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), mistMat);
          mistPlane.rotation.x = -Math.PI / 2;
          mistPlane.position.y = 0.58;
          tileGroup.add(mistPlane);
          mistShaderMaterials.push(mistMat);

          // Waving 3D Exploration Flag planted right where the white compass used to be (VISIBLE through Fog!)
          const flagU = info3D?.flagU ?? 0.5;
          const flagV = info3D?.flagV ?? 0.5;
          const flagLocalX = (flagU - 0.5) * planeW;
          const flagLocalZ = (flagV - 0.5) * planeH;
          const flag3D = createExplorationFlag3D(tile.uid, flagShaderMaterials);
          flag3D.position.set(flagLocalX, 0.14, flagLocalZ);
          tileGroup.add(flag3D);
          clickableFlagGroups.push(flag3D);
        }
      }
    }

    // Restore saved camera angle or center nicely on first load
    if (savedCameraRef.current) {
      camera.position.copy(savedCameraRef.current.pos);
      controls.target.copy(savedCameraRef.current.target);
      controls.update();
    } else if (tileCount > 0) {
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;
      const span = Math.max(maxX - minX, maxZ - minZ, 10);
      const dist = Math.min(42, Math.max(17.5, span * 1.35));
      controls.target.set(cx, 0.25, cz);
      // Preferred zoomed-out tabletop overview angle (slight left azimuth, crisp elevated pitch)
      camera.position.set(cx - dist * 0.24, dist * 0.72, cz + dist * 0.65);
      controls.update();
    } else {
      controls.target.set(2, 0.25, 2);
      camera.position.set(2 - 4.2, 12.6, 2 + 11.4);
      controls.update();
    }

    // Floating golden Middle-earth dust motes / fireflies for grand atmosphere
    const moteCount = 55;
    const motePos = new Float32Array(moteCount * 3);
    const boardCx = tileCount > 0 ? sumX / tileCount : 2;
    const boardCz = tileCount > 0 ? sumZ / tileCount : 2;
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = boardCx + (Math.random() - 0.5) * 16;
      motePos[i * 3 + 1] = 0.4 + Math.random() * 2.8;
      motePos[i * 3 + 2] = boardCz + (Math.random() - 0.5) * 16;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motePoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xffe49e,
        size: 0.08,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      })
    );
    scene.add(motePoints);

    // Elevate heroes cleanly above displaced battle boards (C1A/C1B) so bases & glowing rings are crystal clear
    const isBattleBoard = layer.tiles.some((t) => t.code.toUpperCase().startsWith('C'));
    const heroBaseY = isBattleBoard ? 0.42 : 0.24;

    // Build 3D Tokens & Heroes
    for (const tok of layer.tokens) {
      const tx = tok.x * SCALE;
      const tz = tok.y * SCALE;
      if (tok.category === 'hero') {
        const hero3D = createHeroMiniature3D(tok);
        hero3D.position.set(tx, heroBaseY, tz);
        hero3D.userData.heroUid = tok.uid;
        hero3D.userData.heroLabel = tok.label;
        scene.add(hero3D);
        heroGroups.set(tok.uid, hero3D);
      } else {
        const other3D = createDetailedToken3D(tok, tok.uid === selectedTokenUid, animatedElements);
        other3D.position.set(tx, isBattleBoard ? 0.34 : 0.16, tz);
        scene.add(other3D);
        clickableOtherTokens.push(other3D);
      }
    }

    // Walking Animation State (multi-waypoint tile-hugging path)
    let activeWalk: {
      uid: string;
      heroLabel: string;
      group: THREE.Group;
      waypoints: THREE.Vector3[];
      cumLens: number[];
      totalLen: number;
      progress: number;
      duration: number;
      target2D: { x: number; y: number };
      targetTileUid?: string;
    } | null = null;

    const startHeroWalk = (
      heroUid: string,
      heroGroup: THREE.Group,
      end: THREE.Vector3,
      target2D: { x: number; y: number },
      targetTileUid: string | undefined,
      statusMsg: string
    ) => {
      const start = heroGroup.position.clone();
      start.y = heroBaseY;
      const leveledEnd = new THREE.Vector3(end.x, heroBaseY, end.z);
      const pathRes = computeTileWalkPath(start, leveledEnd, layer.tiles, targetTileUid);
      const waypoints = pathRes.waypoints.map((p) => new THREE.Vector3(p.x, heroBaseY, p.z));
      const cumLens: number[] = [0];
      let totalLen = 0;
      for (let i = 1; i < waypoints.length; i++) {
        totalLen += waypoints[i - 1].distanceTo(waypoints[i]);
        cumLens.push(totalLen);
      }
      if (pathRes.blocked && totalLen < 0.12) {
        setWalkingStatus('🚧 Passage bloqué — aucune flèche connectée');
        window.setTimeout(() => setWalkingStatus((cur) => (cur?.startsWith('🚧') ? null : cur)), 2400);
        return;
      }
      if (totalLen < 0.12) return;
      const finalTarget2D = pathRes.blocked
        ? { x: Math.round(pathRes.reachedEnd.x / SCALE), y: Math.round(pathRes.reachedEnd.z / SCALE) }
        : target2D;
      activeWalk = {
        uid: heroUid,
        heroLabel: heroGroup.userData.heroLabel || 'Héros',
        group: heroGroup,
        waypoints,
        cumLens,
        totalLen,
        progress: 0,
        duration: Math.min(4.0, Math.max(0.45, totalLen * 0.27)),
        target2D: finalTarget2D,
        targetTileUid: pathRes.blocked ? undefined : targetTileUid,
      };
      setWalkingStatus(
        pathRes.blocked ? '🚧 Passage bloqué — arrêt devant la tuile' : statusMsg
      );
    };

    const sparkles: Array<{ mesh: THREE.Mesh; life: number }> = [];
    const sparkleGeo = new THREE.SphereGeometry(0.05, 6, 6);
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xfde08d, transparent: true, opacity: 0.9 });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // 1. Clicked a Hero miniature -> toggle hero walking mode & select hero token
      const heroMeshes = Array.from(heroGroups.values());
      const heroHits = raycaster.intersectObjects(heroMeshes, true);
      if (heroHits.length > 0) {
        let obj: THREE.Object3D | null = heroHits[0].object;
        while (obj && !obj.userData.heroUid) obj = obj.parent;
        if (obj?.userData.heroUid) {
          const hUid = obj.userData.heroUid as string;
          setMovingHeroUid((prev) => (prev === hUid ? null : hUid));
          callbacksRef.current.onSelectToken(hUid);
          callbacksRef.current.onSelectTile(null);
          return;
        }
      }

      // 2. Clicked an Enemy or Interaction/Terrain token -> select it (freedom of click!)
      const otherHits = raycaster.intersectObjects(clickableOtherTokens, true);
      if (otherHits.length > 0) {
        let obj: THREE.Object3D | null = otherHits[0].object;
        while (obj && !obj.userData.tokenUid) obj = obj.parent;
        if (obj?.userData.tokenUid) {
          setMovingHeroUid(null);
          callbacksRef.current.onSelectToken(obj.userData.tokenUid as string);
          callbacksRef.current.onSelectTile(null);
          return;
        }
      }

      // 3. Clicked a Waving Exploration Flag directly!
      const flagHits = raycaster.intersectObjects(clickableFlagGroups, true);
      if (flagHits.length > 0) {
        let obj: THREE.Object3D | null = flagHits[0].object;
        while (obj && !obj.userData.isFlagForTileUid) obj = obj.parent;
        if (obj?.userData.isFlagForTileUid) {
          const fTileUid = obj.userData.isFlagForTileUid as string;
          const mHeroUid = movingHeroRef.current;
          if (mHeroUid && heroGroups.has(mHeroUid)) {
            const heroGroup = heroGroups.get(mHeroUid)!;
            const flagWorld = new THREE.Vector3();
            obj.getWorldPosition(flagWorld);
            const end = new THREE.Vector3(flagWorld.x, 0.14, flagWorld.z);
            const label = heroGroup.userData.heroLabel || 'Héros';
            startHeroWalk(
              mHeroUid,
              heroGroup,
              end,
              { x: Math.round(flagWorld.x / SCALE), y: Math.round(flagWorld.z / SCALE) },
              fTileUid,
              `${label} saisit le drapeau...`
            );
          } else {
            // Even without a hero selected, clicking the flag prompts to explore or selects the tile
            callbacksRef.current.onSelectTile(fTileUid);
            callbacksRef.current.onSelectToken(null);
            callbacksRef.current.onRequestExploreTile?.(fTileUid, 'La troupe');
          }
          return;
        }
      }

      // 4. Clicked a 3D Tile surface
      const tileHits = raycaster.intersectObjects(clickableTileMeshes, false);
      if (tileHits.length > 0) {
        const hitMesh = tileHits[0].object;
        const hitPt = tileHits[0].point;
        const tUid = hitMesh.userData.tileUid as string | undefined;

        const mHeroUid = movingHeroRef.current;
        if (mHeroUid && heroGroups.has(mHeroUid)) {
          // Walk selected hero onto this tile following connected explored tiles!
          const heroGroup = heroGroups.get(mHeroUid)!;
          const end = new THREE.Vector3(hitPt.x, Math.max(0.14, hitPt.y), hitPt.z);
          const label = heroGroup.userData.heroLabel || 'Héros';
          startHeroWalk(
            mHeroUid,
            heroGroup,
            end,
            { x: Math.round(hitPt.x / SCALE), y: Math.round(hitPt.z / SCALE) },
            tUid,
            `${label} en marche...`
          );
        } else if (tUid) {
          // No hero in move mode -> SELECT THE TILE (works on both explored & fogged tiles!)
          callbacksRef.current.onSelectTile(tUid);
          callbacksRef.current.onSelectToken(null);
        }
        return;
      }

      // 5. Clicked empty background -> deselect everything
      setMovingHeroUid(null);
      callbacksRef.current.onSelectTile(null);
      callbacksRef.current.onSelectToken(null);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    // Cache each diorama prop's world (x, z) once for instant hero-priority clearance
    scene.updateMatrixWorld(true);
    const tmpPropWorld = new THREE.Vector3();
    const dioramaPropCoords = dioramaPropObjects.map((obj) => {
      obj.getWorldPosition(tmpPropWorld);
      return { obj, wx: tmpPropWorld.x, wz: tmpPropWorld.z, curScale: 1 };
    });

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      for (const wm of waterShaderMaterials) wm.uniforms.uTime.value = elapsed;
      for (const mm of mistShaderMaterials) mm.uniforms.uTime.value = elapsed;
      for (const fm of flagShaderMaterials) fm.uniforms.uTime.value = elapsed;

      // Hero / Base Priority over Scenery: smoothly clear any tree/bush/house/rock within 0.95 units of a Hero!
      if (dioramaPropCoords.length > 0 && heroGroups.size > 0) {
        const heroPosList: Array<[number, number]> = [];
        heroGroups.forEach((hg) => {
          heroPosList.push([hg.position.x, hg.position.z]);
        });
        const clearanceSq = 0.96 * 0.96;
        const lerpRate = Math.min(1, dt * 12);
        for (const p of dioramaPropCoords) {
          let blocked = false;
          for (let i = 0; i < heroPosList.length; i++) {
            const dx = p.wx - heroPosList[i][0];
            const dz = p.wz - heroPosList[i][1];
            if (dx * dx + dz * dz < clearanceSq) {
              blocked = true;
              break;
            }
          }
          const targetScale = blocked ? 0.001 : 1.0;
          if (Math.abs(p.curScale - targetScale) > 0.004) {
            p.curScale += (targetScale - p.curScale) * lerpRate;
            p.obj.scale.setScalar(p.curScale);
            p.obj.visible = p.curScale > 0.04;
          }
        }
      }

      // Gentle Middle-earth breeze swaying 3D tree canopies
      for (const st of swayingTrees) {
        st.obj.rotation.z = Math.sin(elapsed * 1.65 + st.phase) * st.amp;
        st.obj.rotation.x = Math.cos(elapsed * 1.25 + st.phase * 0.7) * st.amp * 0.65;
      }
      for (const item of dioramaAnimated) {
        if (item.kind === 'sway') {
          item.obj.rotation.z = Math.sin(elapsed * 1.5 + item.phase) * 0.025;
          item.obj.rotation.x = Math.cos(elapsed * 1.15 + item.phase * 0.7) * 0.018;
        } else if (item.kind === 'flame') {
          const fl = 0.86 + Math.sin(elapsed * 12 + item.phase) * 0.16 + Math.cos(elapsed * 19) * 0.08;
          item.obj.scale.set(0.92 + fl * 0.1, fl, 0.92 + fl * 0.1);
          item.obj.rotation.y = elapsed * 1.6;
          if (item.light) item.light.intensity = 1.5 + fl * 0.7;
        } else if (item.kind === 'mist') {
          item.obj.rotation.y = elapsed * 0.22 + item.phase;
          item.obj.position.y = item.baseY + Math.sin(elapsed * 0.9 + item.phase) * 0.035;
        }
      }
      motePoints.position.y = Math.sin(elapsed * 0.5) * 0.12;
      motePoints.rotation.y = elapsed * 0.015;

      // Animate all 3D battle & interaction elements (flames, rivers, mist, search, threat)
      for (const el of animatedElements) {
        if (el.kind === 'river' && el.mat) {
          el.mat.uniforms.uTime.value = elapsed;
        } else if (el.kind === 'flame') {
          const flick = 0.88 + Math.sin(elapsed * 11 + el.phase) * 0.14 + Math.cos(elapsed * 17) * 0.08;
          el.obj.scale.set(0.95 + flick * 0.08, flick, 0.95 + flick * 0.08);
          el.obj.rotation.y = elapsed * 1.4;
          if (el.light) el.light.intensity = 2.2 + flick * 1.1;
        } else if (el.kind === 'mist') {
          el.obj.rotation.y = elapsed * 0.18 + el.phase;
          el.obj.position.y = Math.sin(elapsed * 0.9 + el.phase) * 0.06;
        } else if (el.kind === 'float') {
          el.obj.position.y = el.baseY + Math.sin(elapsed * 2.4 + el.phase) * 0.09;
          el.obj.rotation.z = elapsed * 0.9;
        } else if (el.kind === 'pulse') {
          el.obj.position.y = el.baseY + Math.sin(elapsed * 3.0 + el.phase) * 0.08;
          el.obj.rotation.z = elapsed * 1.1;
          const s = 1.0 + Math.sin(elapsed * 4.2 + el.phase) * 0.08;
          el.obj.scale.set(s, s, s);
          if (el.light) el.light.intensity = 1.5 + Math.sin(elapsed * 4.2 + el.phase) * 0.7;
        }
      }

      heroGroups.forEach((hg, uid) => {
        const isSel = uid === movingHeroRef.current;
        const ring = hg.getObjectByName('selectionRing') as THREE.Mesh | undefined;
        if (ring) {
          const mat = ring.material as THREE.MeshBasicMaterial;
          mat.opacity = isSel ? 0.65 + Math.sin(elapsed * 5.2) * 0.30 : 0.0;
          const sc = isSel ? 1.0 + Math.sin(elapsed * 5.2) * 0.07 : 1.0;
          ring.scale.set(sc, sc, 1);
        }
        const halo = hg.getObjectByName('heroHalo') as THREE.Mesh | undefined;
        if (halo) {
          const mat = halo.material as THREE.MeshBasicMaterial;
          mat.color.setHex(isSel ? 0x4ade80 : 0x38e8ff);
          mat.opacity = isSel ? 0.72 + Math.sin(elapsed * 5.2) * 0.22 : 0.56;
        }
        const rim = hg.getObjectByName('heroRim') as THREE.Mesh | undefined;
        if (rim) {
          const mat = rim.material as THREE.MeshStandardMaterial;
          mat.color.setHex(isSel ? 0x86efac : 0x7ef2ff);
          mat.emissive.setHex(isSel ? 0x22c55e : 0x22d3ee);
          mat.emissiveIntensity = isSel ? 2.2 + Math.sin(elapsed * 5.2) * 0.9 : 1.5;
        }
        const crystal = hg.getObjectByName('staffCrystal');
        if (crystal) {
          crystal.rotation.y = elapsed * 1.8;
          const s = 1 + Math.sin(elapsed * 3.5) * 0.12;
          crystal.scale.set(s, s, s);
        }
      });

      if (activeWalk) {
        activeWalk.progress += dt / activeWalk.duration;
        const t = Math.min(1, activeWalk.progress);
        const smoothT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

        // Sample position along the tile-hugging polyline
        const targetDist = smoothT * activeWalk.totalLen;
        const { waypoints, cumLens } = activeWalk;
        let segIdx = 0;
        while (segIdx < waypoints.length - 2 && cumLens[segIdx + 1] < targetDist) {
          segIdx++;
        }
        const segStart = waypoints[segIdx];
        const segEnd = waypoints[segIdx + 1];
        const segLen = Math.max(0.0001, cumLens[segIdx + 1] - cumLens[segIdx]);
        const segT = Math.min(1, Math.max(0, (targetDist - cumLens[segIdx]) / segLen));

        activeWalk.group.position.lerpVectors(segStart, segEnd, segT);

        // Smoothly rotate hero toward current segment direction
        const desiredAngle = Math.atan2(segEnd.x - segStart.x, segEnd.z - segStart.z);
        const curAngle = activeWalk.group.rotation.y;
        let diff = ((desiredAngle - curAngle + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        activeWalk.group.rotation.y = curAngle + diff * Math.min(1, dt * 12);

        const animBody = activeWalk.group.getObjectByName('animBody');
        if (animBody) {
          const stride = Math.sin(elapsed * 13);
          animBody.position.y = Math.abs(stride) * 0.10;
          animBody.rotation.z = stride * 0.06;
          animBody.rotation.x = 0.07; // slight natural forward lean while walking
          const leftLeg = animBody.getObjectByName('leftLeg');
          const rightLeg = animBody.getObjectByName('rightLeg');
          if (leftLeg) leftLeg.rotation.x = stride * 0.65;
          if (rightLeg) rightLeg.rotation.x = -stride * 0.65;
        }
        const staff = activeWalk.group.getObjectByName('wizardStaff');
        if (staff) staff.rotation.x = Math.sin(elapsed * 14) * 0.22;

        if (Math.random() < 0.35) {
          const sp = new THREE.Mesh(sparkleGeo, sparkleMat.clone());
          sp.position.set(
            activeWalk.group.position.x + (Math.random() - 0.5) * 0.22,
            0.22,
            activeWalk.group.position.z + (Math.random() - 0.5) * 0.22
          );
          scene.add(sp);
          sparkles.push({ mesh: sp, life: 1.0 });
        }

        if (t >= 1) {
          if (animBody) {
            animBody.position.y = 0;
            animBody.rotation.z = 0;
            animBody.rotation.x = 0;
            const leftLeg = animBody.getObjectByName('leftLeg');
            const rightLeg = animBody.getObjectByName('rightLeg');
            if (leftLeg) leftLeg.rotation.x = 0;
            if (rightLeg) rightLeg.rotation.x = 0;
          }
          if (staff) staff.rotation.x = 0;
          const finished = activeWalk;
          activeWalk = null;
          setWalkingStatus(null);

          // Atomically move hero AND discover destination tile if fogged (prevents stale-state snap-back!)
          let exploreTileUid: string | undefined;
          if (finished.targetTileUid) {
            const destTile = tileByUid.get(finished.targetTileUid);
            if (destTile && destTile.explored === false) {
              exploreTileUid = destTile.uid;
            }
          }
          callbacksRef.current.onMoveToken(
            finished.uid,
            finished.target2D.x,
            finished.target2D.y,
            exploreTileUid
          );
        }
      }

      for (let i = sparkles.length - 1; i >= 0; i--) {
        sparkles[i].life -= dt * 1.4;
        sparkles[i].mesh.position.y += dt * 0.25;
        (sparkles[i].mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, sparkles[i].life);
        if (sparkles[i].life <= 0) {
          scene.remove(sparkles[i].mesh);
          sparkles.splice(i, 1);
        }
      }

      controls.update();
      savedCameraRef.current = {
        pos: camera.position.clone(),
        target: controls.target.clone(),
      };
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, [layer, selectedTileUid, selectedTokenUid, showDioramaProps]);

  // Drag & Drop from left palette directly onto 3D ground plane!
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDropHover) setIsDropHover(true);
  };

  const handleDragLeave = () => setIsDropHover(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDropHover(false);
    const raw = e.dataTransfer.getData('application/vtm-board-item');
    if (!raw || !mountRef.current || !cameraRef.current) return;

    const rect = mountRef.current.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, cameraRef.current);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(groundPlane, hit)) {
      onDropBoardItem({ x: hit.x / SCALE, y: hit.z / SCALE }, raw);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative w-full h-full overflow-hidden bg-[#0f1511] transition-shadow ${
        isDropHover ? 'ring-2 ring-inset ring-amber-400/80' : ''
      }`}
    >
      <div ref={mountRef} className="w-full h-full" />

      {walkingStatus && (
        <div className="absolute top-14 sm:top-16 right-2.5 sm:right-3 z-20 px-3 py-1.5 rounded-lg bg-black/85 border border-amber-400/50 text-xs text-amber-200 font-semibold shadow-lg">
          {walkingStatus}
        </div>
      )}
    </div>
  );
};
