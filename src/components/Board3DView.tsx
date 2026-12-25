import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Footprints, Sparkles, RotateCcw, X } from 'lucide-react';
import { BoardLayerState, PlacedTile, PlacedToken } from '../types/game';
import { BUILTIN_TILE_ASSETS } from '../data/tileAssetsManifest';
import { TILES_3D_MANIFEST } from '../data/tiles3dManifest';
import { CELL_SIZE, WORLD_TILE_SCALE } from '../lib/hexSnap';

interface Board3DViewProps {
  layer: BoardLayerState;
  selectedTileUid: string | null;
  selectedTokenUid: string | null;
  onSelectTile: (tileUid: string | null) => void;
  onSelectToken: (tokenUid: string | null) => void;
  onMoveToken: (tokenUid: string, x: number, y: number) => void;
  onRequestExploreTile: (tileUid: string, heroName: string) => void;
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
    float wave = sin(pos.x * 7.5 + uTime * 2.2) * 0.008 + cos(pos.y * 6.5 - uTime * 1.8) * 0.008;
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
    float r1 = sin(p.x * 16.0 + t * 2.4 + sin(p.y * 9.0 - t * 1.3));
    float r2 = cos(p.y * 19.0 - t * 2.1 + cos(p.x * 11.0 + t * 1.7));
    float r3 = sin((p.x + p.y) * 24.0 + t * 3.1);
    return (r1 * 0.45 + r2 * 0.35 + r3 * 0.20);
  }

  void main() {
    float mask = texture2D(uWaterMask, vUv).r;
    if (mask < 0.08) discard;

    vec2 flowUv = vWorldPos.xz * 1.4;
    float h0 = ripple(flowUv, uTime);
    float hx = ripple(flowUv + vec2(0.04, 0.0), uTime);
    float hz = ripple(flowUv + vec2(0.0, 0.04), uTime);

    vec3 normal = normalize(vec3((h0 - hx) * 1.6, 1.0, (h0 - hz) * 1.6));
    vec3 lightDir = normalize(vec3(0.55, 0.85, 0.45));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 halfVec = normalize(lightDir + viewDir);

    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
    float spec = pow(max(dot(normal, halfVec), 0.0), 42.0);

    vec3 deepColor = vec3(0.11, 0.27, 0.38);
    vec3 shallowColor = vec3(0.24, 0.47, 0.56);
    vec3 skyReflect = vec3(0.68, 0.82, 0.90);
    vec3 sunGlint = vec3(1.0, 0.94, 0.78);

    vec3 col = mix(shallowColor, deepColor, smoothstep(0.15, 0.75, mask));
    col = mix(col, skyReflect, fresnel * 0.48);
    col += sunGlint * spec * 0.95;

    float foamEdge = smoothstep(0.08, 0.30, mask) * (1.0 - smoothstep(0.30, 0.55, mask));
    float foamWave = 0.6 + 0.4 * sin(vWorldPos.x * 18.0 + vWorldPos.z * 14.0 + uTime * 3.0);
    col = mix(col, vec3(0.86, 0.92, 0.94), foamEdge * foamWave * 0.45);

    if (uFogged > 0.5) {
      col *= 0.25;
    }

    float alpha = smoothstep(0.08, 0.32, mask) * 0.78;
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

let cachedFlagTexture: THREE.CanvasTexture | null = null;
function getExplorationFlagTexture(): THREE.CanvasTexture {
  if (cachedFlagTexture) return cachedFlagTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Rich parchment-gold Middle-earth banner
  const grad = ctx.createLinearGradient(0, 0, 256, 160);
  grad.addColorStop(0, '#423018');
  grad.addColorStop(0.5, '#6b4d23');
  grad.addColorStop(1, '#3d2c15');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 160);

  // Gold embroidered border
  ctx.strokeStyle = '#f2ca68';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 144);

  // Glowing 8-point Exploration Compass Star in the center
  ctx.save();
  ctx.translate(128, 80);
  ctx.strokeStyle = '#f5d682';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fff0be';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const len = i % 2 === 0 ? 46 : 28;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  cachedFlagTexture = new THREE.CanvasTexture(canvas);
  cachedFlagTexture.colorSpace = THREE.SRGBColorSpace;
  return cachedFlagTexture;
}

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

  // Waving banner cloth
  const flagMat = new THREE.ShaderMaterial({
    vertexShader: FLAG_VERTEX_SHADER,
    fragmentShader: FLAG_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    uniforms: {
      uFlagTex: { value: getExplorationFlagTexture() },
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

function createHeroMiniature3D(token: PlacedToken): THREE.Group {
  const group = new THREE.Group();
  const isGandalf =
    token.templateId.toLowerCase().includes('gandalf') ||
    token.label.toLowerCase().includes('gandalf');

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.46, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0x262118, roughness: 0.6, metalness: 0.35 })
  );
  base.position.y = 0.06;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.47, 0.6, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf5b942,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.name = 'selectionRing';
  group.add(ring);

  const body = new THREE.Group();
  body.name = 'animBody';
  group.add(body);

  if (isGandalf) {
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x6f7782, roughness: 0.85 });
    const cloakMat = new THREE.MeshStandardMaterial({ color: 0x4f5661, roughness: 0.9 });

    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.92, 12), robeMat);
    robe.position.y = 0.54;
    robe.castShadow = true;
    body.add(robe);

    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), cloakMat);
    shoulders.scale.set(1.1, 0.65, 0.9);
    shoulders.position.y = 0.88;
    shoulders.castShadow = true;
    body.add(shoulders);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xe6c4a3, roughness: 0.7 })
    );
    head.position.y = 1.1;
    head.castShadow = true;
    body.add(head);

    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.8 })
    );
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.9, 0.11);
    body.add(beard);

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 18), cloakMat);
    brim.position.y = 1.2;
    brim.rotation.x = -0.08;
    brim.castShadow = true;
    body.add(brim);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.54, 12), cloakMat);
    spire.position.set(0, 1.46, -0.04);
    spire.rotation.x = -0.18;
    spire.castShadow = true;
    body.add(spire);

    const staffGroup = new THREE.Group();
    staffGroup.name = 'wizardStaff';
    staffGroup.position.set(0.3, 0.12, 0.12);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.036, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3e21, roughness: 0.9 })
    );
    pole.position.y = 0.7;
    pole.castShadow = true;
    staffGroup.add(pole);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.1, 0),
      new THREE.MeshBasicMaterial({ color: 0x9be7ff })
    );
    crystal.position.y = 1.44;
    crystal.name = 'staffCrystal';
    staffGroup.add(crystal);

    const staffLight = new THREE.PointLight(0x7dd8ff, 2.0, 5.2);
    staffLight.position.y = 1.5;
    staffGroup.add(staffLight);

    body.add(staffGroup);
  } else {
    const heroColor = new THREE.Color(token.color || '#3e7a52');
    const cloak = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.82, 12),
      new THREE.MeshStandardMaterial({ color: heroColor, roughness: 0.8 })
    );
    cloak.position.y = 0.5;
    cloak.castShadow = true;
    body.add(cloak);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xe8c7a7, roughness: 0.7 })
    );
    head.position.y = 1.02;
    head.castShadow = true;
    body.add(head);

    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.024, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xd9b152, metalness: 0.7, roughness: 0.3 })
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 1.12;
    body.add(crown);
  }

  return group;
}

function createOtherToken3D(token: PlacedToken, isSelected: boolean): THREE.Group {
  const g = new THREE.Group();
  g.userData.tokenUid = token.uid;
  const color = new THREE.Color(token.color || '#a83c32');

  if (token.category === 'enemy') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.43, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: isSelected ? 0x8f2424 : 0x3b1515, roughness: 0.6 })
    );
    base.position.y = 0.06;
    g.add(base);

    const body = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.3, 0),
      new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2 })
    );
    body.position.y = 0.5;
    body.scale.set(1, 1.35, 1);
    body.castShadow = true;
    g.add(body);

    if (token.elite) {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.04, 8, 18),
        new THREE.MeshBasicMaterial({ color: 0xf5c542 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 1.0;
      g.add(halo);
    }
  } else {
    const gem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.08, 20),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: isSelected ? 0.85 : 0.35,
        roughness: 0.3,
      })
    );
    gem.position.y = 0.42;
    gem.castShadow = true;
    g.add(gem);
  }

  if (isSelected) {
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.55, 24),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, side: THREE.DoubleSide })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = 0.05;
    g.add(selRing);
  }
  return g;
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
  onLoadDemoScene,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [movingHeroUid, setMovingHeroUid] = useState<string | null>(null);
  const [walkingStatus, setWalkingStatus] = useState<string | null>(null);
  const [isDropHover, setIsDropHover] = useState(false);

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

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b100c);
    scene.fog = new THREE.FogExp2(0x0b100c, 0.02);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 150);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minDistance = 3.5;
    controls.maxDistance = 40;
    controlsRef.current = controls;

    // Warm Middle-earth lighting
    const hemiLight = new THREE.HemisphereLight(0xdfeeff, 0x262015, 0.8);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffe4b3, 1.85);
    dirLight.position.set(12, 13, 9);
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

    const tablePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x0e130f, roughness: 0.96 })
    );
    tablePlane.rotation.x = -Math.PI / 2;
    tablePlane.position.y = -0.22;
    tablePlane.receiveShadow = true;
    scene.add(tablePlane);

    const textureLoader = new THREE.TextureLoader();
    const waterShaderMaterials: THREE.ShaderMaterial[] = [];
    const mistShaderMaterials: THREE.ShaderMaterial[] = [];
    const flagShaderMaterials: THREE.ShaderMaterial[] = [];
    const clickableTileMeshes: THREE.Object3D[] = [];
    const clickableFlagGroups: THREE.Object3D[] = [];
    const clickableOtherTokens: THREE.Object3D[] = [];
    const heroGroups = new Map<string, THREE.Group>();
    const floatTokens: THREE.Object3D[] = [];
    const tileByUid = new Map<string, PlacedTile>();

    let sumX = 0;
    let sumZ = 0;
    let tileCount = 0;

    for (const tile of layer.tiles) {
      tileByUid.set(tile.uid, tile);
      const { x, y, w, h } = tileCenter2D(tile);
      const wx = x * SCALE;
      const wz = y * SCALE;
      sumX += wx;
      sumZ += wz;
      tileCount++;

      const tileGroup = new THREE.Group();
      tileGroup.position.set(wx, 0, wz);
      tileGroup.rotation.y = (-tile.rotation * Math.PI) / 180;
      scene.add(tileGroup);

      const key = `${tile.code}${tile.side}`.toUpperCase();
      const asset = BUILTIN_TILE_ASSETS[key];
      const info3D = TILES_3D_MANIFEST[key];
      const planeW = w * SCALE;
      const planeH = h * SCALE;
      const isFog = tile.explored === false;
      const isSelectedTile = tile.uid === selectedTileUid;

      if (asset) {
        // Use compass-inpainted albedo when available!
        const albedoUrl = info3D ? `./assets/tiles_3d/${key}_albedo.webp` : asset.src;
        const tex = textureLoader.load(albedoUrl);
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
            displacementScale: 0.58,
            displacementBias: -0.21,
            normalMap: normalTex,
            normalScale: new THREE.Vector2(1.4, 1.4),
            transparent: true,
            alphaTest: 0.38,
            roughness: 0.88,
            metalness: 0.04,
            color: isFog ? new THREE.Color(0x3a434d) : new THREE.Color(0xffffff),
            emissive: isSelectedTile ? new THREE.Color(0x523708) : new THREE.Color(0x000000),
            emissiveIntensity: isSelectedTile ? 0.5 : 0,
          });
          const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
          terrainMesh.rotation.x = -Math.PI / 2;
          terrainMesh.position.y = 0.08;
          terrainMesh.castShadow = true;
          terrainMesh.receiveShadow = true;
          terrainMesh.userData.tileUid = tile.uid;
          tileGroup.add(terrainMesh);
          clickableTileMeshes.push(terrainMesh);

          // Realistic GLSL Animated Water Shader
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
          const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH, 40, 40), waterMat);
          waterMesh.rotation.x = -Math.PI / 2;
          waterMesh.position.y = 0.015;
          tileGroup.add(waterMesh);
          waterShaderMaterials.push(waterMat);
        } else {
          const topMat = new THREE.MeshStandardMaterial({
            map: tex,
            transparent: true,
            alphaTest: 0.35,
            roughness: 0.86,
            color: isFog ? new THREE.Color(0x3a434d) : new THREE.Color(0xffffff),
            emissive: isSelectedTile ? new THREE.Color(0x523708) : new THREE.Color(0x000000),
            emissiveIntensity: isSelectedTile ? 0.5 : 0,
          });
          const topMesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), topMat);
          topMesh.rotation.x = -Math.PI / 2;
          topMesh.position.y = 0.08;
          topMesh.receiveShadow = true;
          topMesh.userData.tileUid = tile.uid;
          tileGroup.add(topMesh);
          clickableTileMeshes.push(topMesh);
        }

        // Solid tactile thickness slabs
        const underMat = new THREE.MeshStandardMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.35,
          color: isSelectedTile ? 0xb58328 : 0x241f18,
          roughness: 0.95,
        });
        for (const dy of [-0.04, -0.10, -0.16]) {
          const slab = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), underMat);
          slab.rotation.x = -Math.PI / 2;
          slab.position.y = dy;
          slab.castShadow = true;
          tileGroup.add(slab);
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
          mistPlane.position.y = 0.42;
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
      const cx = sumX / tileCount;
      const cz = sumZ / tileCount;
      controls.target.set(cx, 0.1, cz);
      camera.position.set(cx + 3.2, 8.6, cz + 9.6);
      controls.update();
    } else {
      controls.target.set(2, 0.1, 2);
      camera.position.set(5, 9, 11);
      controls.update();
    }

    // Build 3D Tokens & Heroes
    for (const tok of layer.tokens) {
      const tx = tok.x * SCALE;
      const tz = tok.y * SCALE;
      if (tok.category === 'hero') {
        const hero3D = createHeroMiniature3D(tok);
        hero3D.position.set(tx, 0.14, tz);
        hero3D.userData.heroUid = tok.uid;
        hero3D.userData.heroLabel = tok.label;
        scene.add(hero3D);
        heroGroups.set(tok.uid, hero3D);
      } else {
        const other3D = createOtherToken3D(tok, tok.uid === selectedTokenUid);
        other3D.position.set(tx, 0.14, tz);
        scene.add(other3D);
        clickableOtherTokens.push(other3D);
        if (tok.category !== 'enemy') floatTokens.push(other3D);
      }
    }

    // Walking Animation State
    let activeWalk: {
      uid: string;
      heroLabel: string;
      group: THREE.Group;
      start: THREE.Vector3;
      end: THREE.Vector3;
      progress: number;
      duration: number;
      target2D: { x: number; y: number };
      targetTileUid?: string;
    } | null = null;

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
            const start = heroGroup.position.clone();
            const end = new THREE.Vector3(flagWorld.x, 0.14, flagWorld.z);
            const dist = start.distanceTo(end);
            activeWalk = {
              uid: mHeroUid,
              heroLabel: heroGroup.userData.heroLabel || 'Héros',
              group: heroGroup,
              start,
              end,
              progress: 0,
              duration: Math.min(2.0, Math.max(0.45, dist * 0.28)),
              target2D: { x: Math.round(flagWorld.x / SCALE), y: Math.round(flagWorld.z / SCALE) },
              targetTileUid: fTileUid,
            };
            setWalkingStatus(`${activeWalk.heroLabel} saisit le drapeau...`);
          } else {
            // Even without a hero selected, clicking the flag prompts to explore or selects the tile
            callbacksRef.current.onSelectTile(fTileUid);
            callbacksRef.current.onSelectToken(null);
            callbacksRef.current.onRequestExploreTile(fTileUid, 'La troupe');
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
          // Walk selected hero onto this tile!
          const heroGroup = heroGroups.get(mHeroUid)!;
          const start = heroGroup.position.clone();
          const end = new THREE.Vector3(hitPt.x, Math.max(0.14, hitPt.y), hitPt.z);
          const dist = start.distanceTo(end);
          if (dist >= 0.15) {
            activeWalk = {
              uid: mHeroUid,
              heroLabel: heroGroup.userData.heroLabel || 'Héros',
              group: heroGroup,
              start,
              end,
              progress: 0,
              duration: Math.min(2.2, Math.max(0.5, dist * 0.28)),
              target2D: { x: Math.round(hitPt.x / SCALE), y: Math.round(hitPt.z / SCALE) },
              targetTileUid: tUid,
            };
            setWalkingStatus(`${activeWalk.heroLabel} en marche...`);
          }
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

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      for (const wm of waterShaderMaterials) wm.uniforms.uTime.value = elapsed;
      for (const mm of mistShaderMaterials) mm.uniforms.uTime.value = elapsed;
      for (const fm of flagShaderMaterials) fm.uniforms.uTime.value = elapsed;

      for (const ft of floatTokens) {
        ft.position.y = 0.14 + Math.sin(elapsed * 2.4) * 0.06;
        ft.rotation.y += dt * 0.8;
      }

      heroGroups.forEach((hg, uid) => {
        const ring = hg.getObjectByName('selectionRing') as THREE.Mesh | undefined;
        if (ring) {
          const mat = ring.material as THREE.MeshBasicMaterial;
          const isSel = uid === movingHeroRef.current;
          mat.opacity = isSel ? 0.65 + Math.sin(elapsed * 4.5) * 0.25 : 0.0;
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

        activeWalk.group.position.lerpVectors(activeWalk.start, activeWalk.end, smoothT);
        const angle = Math.atan2(
          activeWalk.end.x - activeWalk.start.x,
          activeWalk.end.z - activeWalk.start.z
        );
        activeWalk.group.rotation.y = angle;

        const animBody = activeWalk.group.getObjectByName('animBody');
        if (animBody) {
          const stride = Math.sin(elapsed * 14);
          animBody.position.y = Math.abs(stride) * 0.13;
          animBody.rotation.z = stride * 0.07;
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
          }
          if (staff) staff.rotation.x = 0;
          const finished = activeWalk;
          activeWalk = null;
          setWalkingStatus(null);
          callbacksRef.current.onMoveToken(finished.uid, finished.target2D.x, finished.target2D.y);

          // If hero arrived on an unexplored (fogged) tile -> trigger Exploration Flag confirmation popin!
          if (finished.targetTileUid) {
            const destTile = tileByUid.get(finished.targetTileUid);
            if (destTile && destTile.explored === false) {
              callbacksRef.current.onRequestExploreTile(destTile.uid, finished.heroLabel);
            }
          }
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
  }, [layer, selectedTileUid, selectedTokenUid]);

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

  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    const t = controlsRef.current.target;
    cameraRef.current.position.set(t.x + 3.2, 8.6, t.z + 9.6);
    controlsRef.current.update();
  };

  const movingHero = layer.tokens.find((t) => t.uid === movingHeroUid);

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative w-full h-full overflow-hidden bg-[#0b100c] transition-shadow ${
        isDropHover ? 'ring-2 ring-inset ring-amber-400/80' : ''
      }`}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Center Active Hero Walking Banner */}
      {movingHero && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-amber-950/90 border border-amber-400/60 text-xs text-amber-100 shadow-xl flex items-center gap-2">
          <Footprints className="w-3.5 h-3.5 text-amber-300" />
          <span>
            <strong>{movingHero.label}</strong> sélectionné — cliquez une tuile ou un drapeau pour le déplacer
          </span>
          <button
            onClick={() => setMovingHeroUid(null)}
            className="p-0.5 rounded-full hover:bg-black/40 text-amber-300"
            title="Quitter le mode déplacement (Échap)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Subtle Bottom-Right 3D Controls (doesn't overlap tile selection bar!) */}
      <div className="absolute top-16 right-3 z-20 flex flex-col items-end gap-1.5">
        {walkingStatus && (
          <div className="px-3 py-1 rounded-lg bg-black/80 border border-amber-400/50 text-xs text-amber-200 font-semibold">
            {walkingStatus}
          </div>
        )}
        <div className="flex items-center gap-1.5">
          {onLoadDemoScene && (
            <button
              onClick={onLoadDemoScene}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-stone-950/90 hover:bg-amber-950/60 border border-amber-500/40 text-amber-100 text-xs font-semibold shadow-lg transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Scène démo 3D
            </button>
          )}
          <button
            onClick={handleResetCamera}
            className="p-2 rounded-xl bg-stone-950/90 hover:bg-stone-800 border border-amber-500/30 text-stone-200 shadow-lg transition cursor-pointer"
            title="Recentrer caméra 3D"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
