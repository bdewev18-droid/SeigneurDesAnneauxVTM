import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Footprints, Sparkles, RotateCcw } from 'lucide-react';
import { BoardLayerState, PlacedTile, PlacedToken } from '../types/game';
import { BUILTIN_TILE_ASSETS } from '../data/tileAssetsManifest';
import { CELL_SIZE, WORLD_TILE_SCALE } from '../lib/hexSnap';

interface Board3DViewProps {
  layer: BoardLayerState;
  onMoveToken: (tokenUid: string, x: number, y: number) => void;
  onLoadDemoScene?: () => void;
}

const SCALE = 0.02; // 100px 2D -> 2.0 units 3D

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

/** Build a stylized 3D Pine / Oak tree */
function createTree3D(variant: 'pine' | 'autumn' | 'dark', scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06 * scale, 0.09 * scale, 0.42 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x4a3320, roughness: 0.9 })
  );
  trunk.position.y = 0.21 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const foliageColor =
    variant === 'autumn' ? 0x9e6b28 : variant === 'dark' ? 0x1d3b26 : 0x2f5e35;
  const foliageMat = new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.85 });

  if (variant === 'autumn') {
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 * scale, 0), foliageMat);
    crown.position.y = 0.56 * scale;
    crown.castShadow = true;
    g.add(crown);
  } else {
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.34 * scale, 0.55 * scale, 7), foliageMat);
    c1.position.y = 0.54 * scale;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.25 * scale, 0.45 * scale, 7), foliageMat);
    c2.position.y = 0.82 * scale;
    c2.castShadow = true;
    g.add(c1, c2);
  }
  g.userData.swayOffset = Math.random() * Math.PI * 2;
  return g;
}

/** Build a weathered stone rock */
function createRock3D(scale = 1): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.22 * scale, 0),
    new THREE.MeshStandardMaterial({ color: 0x6e6a62, roughness: 0.95 })
  );
  m.scale.set(1.2, 0.65, 1.0);
  m.position.y = 0.1 * scale;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Build ancient Arnor ruin pillar / broken arch */
function createRuinPillar3D(height = 0.85): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7d7668, roughness: 0.92 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.32), stoneMat);
  base.position.y = 0.07;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, height, 8), stoneMat);
  col.position.y = 0.14 + height / 2;
  col.castShadow = true;
  g.add(base, col);
  return g;
}

/** Populate specific 3D diorama props for tiles 100A, 100B, 101A, 101B */
function addTileScenery3D(
  tileGroup: THREE.Group,
  key: string,
  swayList: THREE.Object3D[],
  waterList: THREE.Mesh[],
  lightList: THREE.PointLight[]
) {
  if (key === '100A') {
    // Sentier de l'Eriador: trees along borders + autumn bush + rocks
    const trees: Array<[number, number, 'pine' | 'autumn', number]> = [
      [-1.55, -0.55, 'pine', 1.05],
      [-1.2, 0.72, 'autumn', 0.95],
      [0.35, -1.05, 'pine', 1.1],
      [1.35, -0.45, 'autumn', 1.0],
      [1.55, 0.55, 'pine', 0.9],
      [-0.45, 1.05, 'pine', 0.85],
    ];
    for (const [tx, tz, v, s] of trees) {
      const tr = createTree3D(v, s);
      tr.position.set(tx, 0.14, tz);
      tileGroup.add(tr);
      swayList.push(tr);
    }
    const r1 = createRock3D(0.9);
    r1.position.set(0.8, 0.14, 0.65);
    tileGroup.add(r1);
  } else if (key === '100B') {
    // Clairière Sombre: dense dark pines + mossy boulders
    const trees: Array<[number, number, number]> = [
      [-1.0, -0.8, 1.15],
      [0.95, -0.9, 1.05],
      [-1.1, 0.65, 1.0],
      [1.05, 0.75, 1.1],
      [0.0, -1.35, 0.95],
    ];
    for (const [tx, tz, s] of trees) {
      const tr = createTree3D('dark', s);
      tr.position.set(tx, 0.14, tz);
      tileGroup.add(tr);
      swayList.push(tr);
    }
    const r1 = createRock3D(1.1);
    r1.position.set(-0.25, 0.14, 0.75);
    tileGroup.add(r1);
  } else if (key === '101A') {
    // Gué du Ruisseau: shimmering animated stream + stepping stones + pines
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 2.55),
      new THREE.MeshStandardMaterial({
        color: 0x2d8bb8,
        emissive: 0x0d364d,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.35,
        transparent: true,
        opacity: 0.72,
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.rotation.z = 0.45;
    water.position.set(0.1, 0.16, 0);
    tileGroup.add(water);
    waterList.push(water);

    for (const [sx, sz] of [[-0.2, -0.25], [0.15, 0.1], [0.45, 0.35]]) {
      const st = createRock3D(0.65);
      st.position.set(sx, 0.15, sz);
      tileGroup.add(st);
    }
    for (const [tx, tz] of [[-1.15, -0.5], [-0.95, 0.85], [1.15, -0.65], [1.0, 0.7]]) {
      const tr = createTree3D('pine', 0.95);
      tr.position.set(tx, 0.14, tz);
      tileGroup.add(tr);
      swayList.push(tr);
    }
  } else if (key === '101B') {
    // Ruines d'Arnor: stone pillars, broken arch, flickering brazier light
    const p1 = createRuinPillar3D(1.0);
    p1.position.set(-0.75, 0.14, -0.8);
    const p2 = createRuinPillar3D(0.65);
    p2.position.set(0.82, 0.14, -0.55);
    const p3 = createRuinPillar3D(0.85);
    p3.position.set(-0.6, 0.14, 0.95);
    tileGroup.add(p1, p2, p3);

    // Broken lintel beam
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x736c5e, roughness: 0.95 })
    );
    lintel.position.set(-0.4, 0.24, -0.8);
    lintel.rotation.z = -0.35;
    lintel.castShadow = true;
    tileGroup.add(lintel);

    // Warm flickering ember brazier
    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff8c2b })
    );
    ember.position.set(0.55, 0.28, 0.55);
    tileGroup.add(ember);

    const torchLight = new THREE.PointLight(0xff8c33, 1.8, 4.5);
    torchLight.position.set(0.55, 0.65, 0.55);
    tileGroup.add(torchLight);
    lightList.push(torchLight);

    const tr = createTree3D('dark', 0.9);
    tr.position.set(0.95, 0.14, 0.85);
    tileGroup.add(tr);
    swayList.push(tr);
  }
}

/** Build detailed 3D Gandalf miniature (or stylized hero miniature) */
function createHeroMiniature3D(token: PlacedToken): THREE.Group {
  const group = new THREE.Group();
  const isGandalf =
    token.templateId.toLowerCase().includes('gandalf') ||
    token.label.toLowerCase().includes('gandalf');

  // Gilded tabletop miniature base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0x262118, roughness: 0.6, metalness: 0.35 })
  );
  base.position.y = 0.06;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Selection ring around base
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.49, 0.6, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf5b942,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.name = 'selectionRing';
  group.add(ring);

  // Animated body sub-group (for walking bounce & sway!)
  const body = new THREE.Group();
  body.name = 'animBody';
  group.add(body);

  if (isGandalf) {
    // Flowing grey wizard robe
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x6f7782, roughness: 0.85 });
    const cloakMat = new THREE.MeshStandardMaterial({ color: 0x4f5661, roughness: 0.9 });

    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 12), robeMat);
    robe.position.y = 0.56;
    robe.castShadow = true;
    body.add(robe);

    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), cloakMat);
    shoulders.scale.set(1.1, 0.65, 0.9);
    shoulders.position.y = 0.92;
    shoulders.castShadow = true;
    body.add(shoulders);

    // Head
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xe6c4a3, roughness: 0.7 })
    );
    head.position.y = 1.14;
    head.castShadow = true;
    body.add(head);

    // Long white beard!
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.8 })
    );
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.94, 0.12);
    body.add(beard);

    // Iconic pointed Gandalf wizard hat!
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.04, 18), cloakMat);
    brim.position.y = 1.24;
    brim.rotation.x = -0.08;
    brim.castShadow = true;
    body.add(brim);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.56, 12), cloakMat);
    spire.position.set(0, 1.51, -0.04);
    spire.rotation.x = -0.18;
    spire.castShadow = true;
    body.add(spire);

    // Wizard Staff + Glowing Crystal Orb!
    const staffGroup = new THREE.Group();
    staffGroup.name = 'wizardStaff';
    staffGroup.position.set(0.32, 0.12, 0.12);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.038, 1.45, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3e21, roughness: 0.9 })
    );
    pole.position.y = 0.72;
    pole.castShadow = true;
    staffGroup.add(pole);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0x9be7ff })
    );
    crystal.position.y = 1.5;
    crystal.name = 'staffCrystal';
    staffGroup.add(crystal);

    const staffLight = new THREE.PointLight(0x7dd8ff, 2.2, 5.5);
    staffLight.position.y = 1.55;
    staffGroup.add(staffLight);

    body.add(staffGroup);
  } else {
    // Stylized colored 3D Hero miniature
    const heroColor = new THREE.Color(token.color || '#3e7a52');
    const cloak = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.85, 12),
      new THREE.MeshStandardMaterial({ color: heroColor, roughness: 0.8 })
    );
    cloak.position.y = 0.52;
    cloak.castShadow = true;
    body.add(cloak);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xe8c7a7, roughness: 0.7 })
    );
    head.position.y = 1.06;
    head.castShadow = true;
    body.add(head);

    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.025, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xd9b152, metalness: 0.7, roughness: 0.3 })
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 1.16;
    body.add(crown);
  }

  return group;
}

/** Build 3D Enemy or Interaction/Terrain token */
function createOtherToken3D(token: PlacedToken): THREE.Group {
  const g = new THREE.Group();
  const color = new THREE.Color(token.color || '#a83c32');

  if (token.category === 'enemy') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.45, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b1515, roughness: 0.6 })
    );
    base.position.y = 0.06;
    g.add(base);

    const body = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2 })
    );
    body.position.y = 0.52;
    body.scale.set(1, 1.35, 1);
    body.castShadow = true;
    g.add(body);

    if (token.elite) {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.04, 8, 18),
        new THREE.MeshBasicMaterial({ color: 0xf5c542 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 1.05;
      g.add(halo);
    }
  } else {
    // Floating glowing token gem (Exploration / Search / Threat / Terrain)
    const gem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.08, 20),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      })
    );
    gem.position.y = 0.34;
    gem.castShadow = true;
    gem.userData.floatBaseY = 0.34;
    g.add(gem);
  }
  return g;
}

export const Board3DView: React.FC<Board3DViewProps> = ({
  layer,
  onMoveToken,
  onLoadDemoScene,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedHeroUid, setSelectedHeroUid] = useState<string | null>(null);
  const [walkingStatus, setWalkingStatus] = useState<string | null>(null);

  const selectedHeroRef = useRef<string | null>(null);
  selectedHeroRef.current = selectedHeroUid;

  const onMoveTokenRef = useRef(onMoveToken);
  onMoveTokenRef.current = onMoveToken;

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    // Scene & Atmosphere
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c110d);
    scene.fog = new THREE.FogExp2(0x0c110d, 0.028);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(4, 11, 12);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = 4;
    controls.maxDistance = 35;
    controlsRef.current = controls;

    // Lighting (Warm Middle-earth sun + cool sky fill)
    const hemiLight = new THREE.HemisphereLight(0xd9e8ff, 0x262015, 0.85);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffe5b4, 1.5);
    dirLight.position.set(10, 18, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 45;
    const d = 16;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    scene.add(dirLight);

    // Subtle tabletop plane to receive shadows
    const tablePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.MeshStandardMaterial({ color: 0x0f1410, roughness: 0.95 })
    );
    tablePlane.rotation.x = -Math.PI / 2;
    tablePlane.position.y = -0.02;
    tablePlane.receiveShadow = true;
    scene.add(tablePlane);

    // Build 3D Tiles
    const textureLoader = new THREE.TextureLoader();
    const swayObjects: THREE.Object3D[] = [];
    const waterMeshes: THREE.Mesh[] = [];
    const flickerLights: THREE.PointLight[] = [];
    const clickableTileMeshes: THREE.Object3D[] = [];
    const heroGroups = new Map<string, THREE.Group>();
    const floatTokens: THREE.Object3D[] = [];

    let sumX = 0;
    let sumZ = 0;
    let tileCount = 0;

    for (const tile of layer.tiles) {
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
      const planeW = w * SCALE;
      const planeH = h * SCALE;

      const isFog = tile.explored === false;

      if (asset) {
        const tex = textureLoader.load(asset.src);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;

        // Top textured surface
        const topMat = new THREE.MeshStandardMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.35,
          roughness: 0.85,
          color: isFog ? new THREE.Color(0x45454a) : new THREE.Color(0xffffff),
        });
        const topMesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), topMat);
        topMesh.rotation.x = -Math.PI / 2;
        topMesh.position.y = 0.14;
        topMesh.receiveShadow = true;
        topMesh.userData.isTileSurface = true;
        tileGroup.add(topMesh);
        clickableTileMeshes.push(topMesh);

        // Subtle 3D thickness under-slab (gives tactile physical cardboard depth!)
        const underMat = new THREE.MeshStandardMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.35,
          color: 0x262119,
          roughness: 0.95,
        });
        for (const dy of [0.09, 0.04]) {
          const slab = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), underMat);
          slab.rotation.x = -Math.PI / 2;
          slab.position.y = dy;
          slab.castShadow = true;
          tileGroup.add(slab);
        }
      }

      // Add rich 3D scenery for 100A, 100B, 101A, 101B when explored!
      if (!isFog) {
        addTileScenery3D(tileGroup, key, swayObjects, waterMeshes, flickerLights);
      } else {
        // Fog mist puffs above unexplored tile
        for (let i = 0; i < 4; i++) {
          const mist = new THREE.Mesh(
            new THREE.SphereGeometry(0.55 + Math.random() * 0.35, 10, 8),
            new THREE.MeshBasicMaterial({ color: 0x22272c, transparent: true, opacity: 0.28 })
          );
          mist.scale.set(1.6, 0.35, 1.6);
          mist.position.set((Math.random() - 0.5) * 2.2, 0.42, (Math.random() - 0.5) * 1.8);
          tileGroup.add(mist);
          swayObjects.push(mist);
        }
      }
    }

    // Center camera on the placed tiles
    if (tileCount > 0) {
      const cx = sumX / tileCount;
      const cz = sumZ / tileCount;
      controls.target.set(cx, 0.2, cz);
      camera.position.set(cx + 3.5, 9.5, cz + 10.5);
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
        const other3D = createOtherToken3D(tok);
        other3D.position.set(tx, 0.14, tz);
        scene.add(other3D);
        if (tok.category !== 'enemy') floatTokens.push(other3D);
      }
    }

    // Auto-select Gandalf (or first hero) so user can click a tile immediately to walk!
    const firstHero =
      layer.tokens.find((t) => t.category === 'hero' && t.label.toLowerCase().includes('gandalf')) ||
      layer.tokens.find((t) => t.category === 'hero');
    if (firstHero && !selectedHeroRef.current) {
      setSelectedHeroUid(firstHero.uid);
    }

    // Walking Animation State
    let activeWalk: {
      uid: string;
      group: THREE.Group;
      start: THREE.Vector3;
      end: THREE.Vector3;
      progress: number;
      duration: number;
      target2D: { x: number; y: number };
    } | null = null;

    // Sparkle footstep particles
    const sparkles: Array<{ mesh: THREE.Mesh; life: number }> = [];
    const sparkleGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xfde08d, transparent: true, opacity: 0.9 });

    // Raycasting for clicking Heroes & Tile destinations
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      // Ignore orbit drags
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // 1. Check if user clicked a Hero miniature
      const heroMeshes = Array.from(heroGroups.values());
      const heroHits = raycaster.intersectObjects(heroMeshes, true);
      if (heroHits.length > 0) {
        let obj: THREE.Object3D | null = heroHits[0].object;
        while (obj && !obj.userData.heroUid) obj = obj.parent;
        if (obj?.userData.heroUid) {
          setSelectedHeroUid(obj.userData.heroUid);
          return;
        }
      }

      // 2. Check if user clicked on a 3D Tile surface -> walk selected hero there!
      const selUid = selectedHeroRef.current;
      if (!selUid) return;
      const heroGroup = heroGroups.get(selUid);
      if (!heroGroup) return;

      const tileHits = raycaster.intersectObjects(clickableTileMeshes, false);
      if (tileHits.length > 0) {
        const hitPt = tileHits[0].point;
        const start = heroGroup.position.clone();
        const end = new THREE.Vector3(hitPt.x, 0.14, hitPt.z);
        const dist = start.distanceTo(end);
        if (dist < 0.15) return;

        activeWalk = {
          uid: selUid,
          group: heroGroup,
          start,
          end,
          progress: 0,
          duration: Math.min(2.2, Math.max(0.55, dist * 0.28)),
          target2D: { x: Math.round(hitPt.x / SCALE), y: Math.round(hitPt.z / SCALE) },
        };
        setWalkingStatus(`${heroGroup.userData.heroLabel || 'Héros'} en marche...`);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize observer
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

    // Animation Loop
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Gentle breeze on trees & mist
      for (const obj of swayObjects) {
        const off = obj.userData.swayOffset || 0;
        obj.rotation.z = Math.sin(elapsed * 1.4 + off) * 0.035;
      }

      // Shimmering water
      for (const wMesh of waterMeshes) {
        const mat = wMesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.35 + Math.sin(elapsed * 2.6) * 0.15;
      }

      // Flickering ruin brazier
      for (const l of flickerLights) {
        l.intensity = 1.6 + Math.sin(elapsed * 9.0) * 0.35 + Math.cos(elapsed * 14.0) * 0.2;
      }

      // Floating interaction tokens
      for (const ft of floatTokens) {
        ft.position.y = 0.14 + Math.sin(elapsed * 2.4) * 0.06;
        ft.rotation.y += dt * 0.8;
      }

      // Update Hero selection rings & idle staff crystal pulse
      heroGroups.forEach((hg, uid) => {
        const ring = hg.getObjectByName('selectionRing') as THREE.Mesh | undefined;
        if (ring) {
          const mat = ring.material as THREE.MeshBasicMaterial;
          const isSel = uid === selectedHeroRef.current;
          mat.opacity = isSel ? 0.65 + Math.sin(elapsed * 4.5) * 0.25 : 0.0;
        }
        const crystal = hg.getObjectByName('staffCrystal');
        if (crystal) {
          crystal.rotation.y = elapsed * 1.8;
          const s = 1 + Math.sin(elapsed * 3.5) * 0.12;
          crystal.scale.set(s, s, s);
        }
      });

      // Active Hero Walking Animation!
      if (activeWalk) {
        activeWalk.progress += dt / activeWalk.duration;
        const t = Math.min(1, activeWalk.progress);
        const smoothT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

        activeWalk.group.position.lerpVectors(activeWalk.start, activeWalk.end, smoothT);

        // Smoothly face walking direction
        const angle = Math.atan2(
          activeWalk.end.x - activeWalk.start.x,
          activeWalk.end.z - activeWalk.start.z
        );
        activeWalk.group.rotation.y = angle;

        // Animated walking stride bounce & staff swing
        const animBody = activeWalk.group.getObjectByName('animBody');
        if (animBody) {
          const stride = Math.sin(elapsed * 14);
          animBody.position.y = Math.abs(stride) * 0.14;
          animBody.rotation.z = stride * 0.08;
        }
        const staff = activeWalk.group.getObjectByName('wizardStaff');
        if (staff) {
          staff.rotation.x = Math.sin(elapsed * 14) * 0.22;
        }

        // Spawn golden footstep sparkle
        if (Math.random() < 0.35) {
          const sp = new THREE.Mesh(sparkleGeo, sparkleMat.clone());
          sp.position.set(
            activeWalk.group.position.x + (Math.random() - 0.5) * 0.25,
            0.22,
            activeWalk.group.position.z + (Math.random() - 0.5) * 0.25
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
          onMoveTokenRef.current(finished.uid, finished.target2D.x, finished.target2D.y);
        }
      }

      // Fade sparkles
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
  }, [layer]);

  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    const t = controlsRef.current.target;
    cameraRef.current.position.set(t.x + 3.5, 9.5, t.z + 10.5);
    controlsRef.current.update();
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0c110d]">
      <div ref={mountRef} className="w-full h-full" />

      {/* Bottom 3D Interactive HUD */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 parchment-panel gold-border-glow rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-center gap-3 shadow-2xl max-w-[94%]">
        <div className="flex items-center gap-2 text-xs text-amber-100">
          <Footprints className="w-4 h-4 text-amber-300 shrink-0" />
          <span>
            {walkingStatus ? (
              <strong className="text-amber-300">{walkingStatus}</strong>
            ) : (
              <>
                <strong>Mode 3D</strong> : cliquez un héros puis une tuile pour le faire marcher • Glisser pour tourner
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {onLoadDemoScene && (
            <button
              onClick={onLoadDemoScene}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-600/30 hover:bg-amber-600/45 border border-amber-400/50 text-amber-100 text-xs font-semibold transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Scène démo (100A/101B + Gandalf)
            </button>
          )}
          <button
            onClick={handleResetCamera}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 transition"
            title="Recentrer caméra 3D"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
