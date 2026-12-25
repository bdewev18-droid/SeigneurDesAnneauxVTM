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

/** Tiles that have pre-generated pixel-accurate height, normal & water maps in public/assets/tiles_3d/ */
const TILES_WITH_3D_MAPS = new Set(['100A', '100B', '101A', '101B']);

const WATER_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform float uTime;
  void main() {
    vUv = uv;
    vec3 pos = position;
    // Gentle real-time water wave ripples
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

  // Smooth procedural ripple height for realistic specular glints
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

    // Fresnel & sparkling sun glints
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
    float spec = pow(max(dot(normal, halfVec), 0.0), 42.0);

    // Rich realistic Middle-earth river palette (deep teal-blue + shimmering sky reflection)
    vec3 deepColor = vec3(0.11, 0.27, 0.38);
    vec3 shallowColor = vec3(0.24, 0.47, 0.56);
    vec3 skyReflect = vec3(0.68, 0.82, 0.90);
    vec3 sunGlint = vec3(1.0, 0.94, 0.78);

    vec3 col = mix(shallowColor, deepColor, smoothstep(0.15, 0.75, mask));
    col = mix(col, skyReflect, fresnel * 0.48);
    col += sunGlint * spec * 0.95;

    // Animated shoreline foam right along the riverbanks
    float foamEdge = smoothstep(0.08, 0.30, mask) * (1.0 - smoothstep(0.30, 0.55, mask));
    float foamWave = 0.6 + 0.4 * sin(vWorldPos.x * 18.0 + vWorldPos.z * 14.0 + uTime * 3.0);
    col = mix(col, vec3(0.86, 0.92, 0.94), foamEdge * foamWave * 0.45);

    if (uFogged > 0.5) {
      col *= 0.28;
    }

    float alpha = smoothstep(0.08, 0.32, mask) * 0.78;
    gl_FragColor = vec4(col, alpha);
  }
`;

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

/** Build detailed 3D Gandalf miniature (or stylized hero miniature; ready for .glb override later) */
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
    new THREE.RingGeometry(0.47, 0.58, 32),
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

function createOtherToken3D(token: PlacedToken): THREE.Group {
  const g = new THREE.Group();
  const color = new THREE.Color(token.color || '#a83c32');

  if (token.category === 'enemy') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.43, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b1515, roughness: 0.6 })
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
        emissiveIntensity: 0.35,
        roughness: 0.3,
      })
    );
    gem.position.y = 0.42;
    gem.castShadow = true;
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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b100c);
    scene.fog = new THREE.FogExp2(0x0b100c, 0.022);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(4, 10, 11);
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
    controls.maxDistance = 36;
    controlsRef.current = controls;

    // Warm Golden Middle-earth Sun + Sky Hemisphere
    const hemiLight = new THREE.HemisphereLight(0xdfeeff, 0x262015, 0.78);
    scene.add(hemiLight);

    // Low raking sun angle accentuates the sculpted 3D relief & normal maps!
    const dirLight = new THREE.DirectionalLight(0xffe4b3, 1.85);
    dirLight.position.set(12, 13, 9);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 45;
    const d = 16;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    // Subtle dark tabletop plane beneath the tiles
    const tablePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: 0x0e130f, roughness: 0.96 })
    );
    tablePlane.rotation.x = -Math.PI / 2;
    tablePlane.position.y = -0.22;
    tablePlane.receiveShadow = true;
    scene.add(tablePlane);

    const textureLoader = new THREE.TextureLoader();
    const waterShaderMaterials: THREE.ShaderMaterial[] = [];
    const mistObjects: THREE.Object3D[] = [];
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

        const has3DMaps = TILES_WITH_3D_MAPS.has(key);

        if (has3DMaps) {
          const heightTex = textureLoader.load(`./assets/tiles_3d/${key}_height.png`);
          const normalTex = textureLoader.load(`./assets/tiles_3d/${key}_normal.png`);
          const waterTex = textureLoader.load(`./assets/tiles_3d/${key}_water.png`);

          // High-resolution displaced 3D terrain mesh matching EVERY tree, cliff, path & carved riverbed!
          const terrainGeo = new THREE.PlaneGeometry(planeW, planeH, 144, 144);
          const terrainMat = new THREE.MeshStandardMaterial({
            map: tex,
            displacementMap: heightTex,
            displacementScale: 0.62,
            displacementBias: -0.22, // Flat outer border (0.36) sits at y ≈ 0.0; rivers sink to -0.18; trees rise to +0.38!
            normalMap: normalTex,
            normalScale: new THREE.Vector2(1.45, 1.45),
            transparent: true,
            alphaTest: 0.38,
            roughness: 0.88,
            metalness: 0.04,
            color: isFog ? new THREE.Color(0x42444a) : new THREE.Color(0xffffff),
          });
          const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
          terrainMesh.rotation.x = -Math.PI / 2;
          terrainMesh.position.y = 0.08;
          terrainMesh.castShadow = true;
          terrainMesh.receiveShadow = true;
          terrainMesh.userData.isTileSurface = true;
          tileGroup.add(terrainMesh);
          clickableTileMeshes.push(terrainMesh);

          // Realistic animated GLSL Water Shader nestled inside the carved riverbeds & forest ponds!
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
          const waterGeo = new THREE.PlaneGeometry(planeW, planeH, 48, 48);
          const waterMesh = new THREE.Mesh(waterGeo, waterMat);
          waterMesh.rotation.x = -Math.PI / 2;
          waterMesh.position.y = 0.015; // Sits naturally inside the carved riverbed!
          tileGroup.add(waterMesh);
          waterShaderMaterials.push(waterMat);
        } else {
          // Standard 3D textured hex tile for other tiles not yet relief-mapped
          const topMat = new THREE.MeshStandardMaterial({
            map: tex,
            transparent: true,
            alphaTest: 0.35,
            roughness: 0.86,
            color: isFog ? new THREE.Color(0x42444a) : new THREE.Color(0xffffff),
          });
          const topMesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), topMat);
          topMesh.rotation.x = -Math.PI / 2;
          topMesh.position.y = 0.08;
          topMesh.receiveShadow = true;
          topMesh.userData.isTileSurface = true;
          tileGroup.add(topMesh);
          clickableTileMeshes.push(topMesh);
        }

        // Solid tactile cardboard/stone thickness slab underneath the tile
        const underMat = new THREE.MeshStandardMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.35,
          color: 0x241f18,
          roughness: 0.95,
        });
        for (const dy of [-0.04, -0.10, -0.16]) {
          const slab = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), underMat);
          slab.rotation.x = -Math.PI / 2;
          slab.position.y = dy;
          slab.castShadow = true;
          tileGroup.add(slab);
        }
      }

      if (isFog) {
        for (let i = 0; i < 4; i++) {
          const mist = new THREE.Mesh(
            new THREE.SphereGeometry(0.55 + Math.random() * 0.3, 10, 8),
            new THREE.MeshBasicMaterial({ color: 0x1e242b, transparent: true, opacity: 0.28 })
          );
          mist.scale.set(1.6, 0.32, 1.6);
          mist.position.set((Math.random() - 0.5) * 2.2, 0.45, (Math.random() - 0.5) * 1.8);
          mist.userData.swayOffset = Math.random() * Math.PI * 2;
          tileGroup.add(mist);
          mistObjects.push(mist);
        }
      }
    }

    if (tileCount > 0) {
      const cx = sumX / tileCount;
      const cz = sumZ / tileCount;
      controls.target.set(cx, 0.1, cz);
      camera.position.set(cx + 3.2, 8.2, cz + 9.2);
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

      const selUid = selectedHeroRef.current;
      if (!selUid) return;
      const heroGroup = heroGroups.get(selUid);
      if (!heroGroup) return;

      const tileHits = raycaster.intersectObjects(clickableTileMeshes, false);
      if (tileHits.length > 0) {
        const hitPt = tileHits[0].point;
        const start = heroGroup.position.clone();
        const end = new THREE.Vector3(hitPt.x, Math.max(0.12, hitPt.y), hitPt.z);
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

      // Update real-time animated water shaders!
      for (const wm of waterShaderMaterials) {
        wm.uniforms.uTime.value = elapsed;
      }

      // Gently drifting fog mist
      for (const m of mistObjects) {
        const off = m.userData.swayOffset || 0;
        m.position.y = 0.45 + Math.sin(elapsed * 1.1 + off) * 0.05;
      }

      // Floating interaction tokens
      for (const ft of floatTokens) {
        ft.position.y = 0.14 + Math.sin(elapsed * 2.4) * 0.06;
        ft.rotation.y += dt * 0.8;
      }

      // Hero selection rings & staff crystal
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

      // Active Hero Walking Animation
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
          onMoveTokenRef.current(finished.uid, finished.target2D.x, finished.target2D.y);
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
    cameraRef.current.position.set(t.x + 3.2, 8.2, t.z + 9.2);
    controlsRef.current.update();
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b100c]">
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
                <strong>Relief 3D + Eau animée (100/101)</strong> • Glisser pour tourner • Clic tuile pour marcher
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
              Scène démo (100A/B + 101A/B)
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
