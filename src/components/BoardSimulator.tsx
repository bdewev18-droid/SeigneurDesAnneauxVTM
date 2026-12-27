import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid,
  Lock,
  Unlock,
  RotateCw,
  FlipHorizontal,
  Trash2,
  Search,
  Map as MapIcon,
  Swords,
  Shield,
  Skull,
  Image as ImageIcon,
  Upload,
  PanelLeftClose,
  PanelLeftOpen,
  Crown,
  Magnet,
  Plus,
  Minus,
  Eye,
  EyeOff,
  Box,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  Undo2,
  Moon,
  X,
} from 'lucide-react';
import {
  BoardState,
  CustomTileAsset,
  EnemyCondition,
  ExpansionId,
  GameSession,
  PlacedTile,
  PlacedToken,
} from '../types/game';
import { BIOME_STYLES, getRotatedCells, getTileTemplate, TILE_CATALOG } from '../data/tiles';
import { BUILTIN_TILE_ASSETS } from '../data/tileAssetsManifest';
import { SPECIAL_TILES_MANIFEST } from '../data/specialTilesManifest';
import { getHeroTemplate } from '../data/heroes';
import {
  CELL_SIZE,
  WORLD_TILE_SCALE,
  computeMagneticEdgeSnap,
  getTileWorldDimensions,
} from '../lib/hexSnap';
import { Board3DView } from './Board3DView';
import { ENEMY_CATALOG, INTERACTION_TOKENS, TERRAIN_TOKENS } from '../data/tokens';
import { EXPANSIONS } from '../data/expansions';
import { uid } from '../lib/gameFactory';
import {
  deleteTileAsset,
  fileToDataUrl,
  getAllTileAssets,
  inferTileKeyFromFilename,
  saveTileAsset,
} from '../lib/assetStore';

interface BoardSimulatorProps {
  session: GameSession;
  onUpdateSession: (updater: (s: GameSession) => GameSession) => void;
  compact?: boolean;
}

type PaletteTab = 'tiles' | 'enemies' | 'tokens' | 'scans';

type DragState =
  | { kind: 'pan'; startClientX: number; startClientY: number; startPanX: number; startPanY: number }
  | { kind: 'tile'; tileUid: string; startClientX: number; startClientY: number; origGridX: number; origGridY: number }
  | { kind: 'token'; tokenUid: string; startClientX: number; startClientY: number; origX: number; origY: number }
  | null;

export const BoardSimulator: React.FC<BoardSimulatorProps> = ({
  session,
  onUpdateSession,
  compact = false,
}) => {
  const { board, party } = session;
  const activeLayer = board.activeMap === 'journey' ? board.journey : board.battle;

  const [paletteOpen, setPaletteOpen] = useState(
    () => !compact && (typeof window !== 'undefined' ? window.innerWidth >= 768 : true)
  );
  const [paletteTab, setPaletteTab] = useState<PaletteTab>('tiles');
  const [searchQuery, setSearchQuery] = useState('');
  const [expansionFilter, setExpansionFilter] = useState<ExpansionId | 'all'>('all');

  const [zoom, setZoom] = useState(compact ? 0.72 : 0.88);
  const [pan, setPan] = useState({ x: 140, y: 110 });
  const [selectedTileUid, setSelectedTileUid] = useState<string | null>(null);
  const [selectedTokenUid, setSelectedTokenUid] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState>(null);
  const [isDropHover, setIsDropHover] = useState(false);
  const [activeSnapSeam, setActiveSnapSeam] = useState<{ x: number; y: number; angleDeg: number } | null>(null);
  const [is3D, setIs3D] = useState(true);
  const [lock2D, setLock2D] = useState(false);
  const [historyStack, setHistoryStack] = useState<BoardState[]>([]);
  const [pendingPlacementUids, setPendingPlacementUids] = useState<string[]>([]);
  const [returnTo3DAfterPlacement, setReturnTo3DAfterPlacement] = useState(false);

  const [customAssets, setCustomAssets] = useState<Record<string, CustomTileAsset>>({});
  const [manualScanKey, setManualScanKey] = useState('100A');
  const [customEnemyName, setCustomEnemyName] = useState('');

  const canvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getAllTileAssets().then(setCustomAssets);
  }, []);

  const pushHistorySnapshot = (snapshot: BoardState) => {
    const cloned: BoardState = JSON.parse(JSON.stringify(snapshot));
    setHistoryStack((prev) => [...prev.slice(-24), cloned]);
  };

  const handleUndo = () => {
    if (historyStack.length === 0) return;
    const previousBoard = historyStack[historyStack.length - 1];
    setHistoryStack((prev) => prev.slice(0, -1));
    onUpdateSession((s) => ({
      ...s,
      board: previousBoard,
    }));
  };

  const updateActiveLayer = (
    updater: (layer: { tiles: PlacedTile[]; tokens: PlacedToken[] }) => {
      tiles: PlacedTile[];
      tokens: PlacedToken[];
    },
    recordHistory = true
  ) => {
    if (recordHistory) {
      pushHistorySnapshot(board);
    }
    onUpdateSession((s) => {
      const key = s.board.activeMap;
      return {
        ...s,
        board: {
          ...s.board,
          [key]: updater(s.board[key]),
        },
      };
    });
  };

  const selectedTile = useMemo(
    () => activeLayer.tiles.find((t) => t.uid === selectedTileUid) || null,
    [activeLayer.tiles, selectedTileUid]
  );

  const selectedToken = useMemo(
    () => activeLayer.tokens.find((t) => t.uid === selectedTokenUid) || null,
    [activeLayer.tokens, selectedTokenUid]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (selectedTileUid) {
        if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          rotateTile(selectedTileUid, e.shiftKey ? -60 : 60);
        } else if (e.key.toLowerCase() === 'f') {
          e.preventDefault();
          flipTile(selectedTileUid);
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          removeTile(selectedTileUid);
        } else if (e.key === 'Enter' && pendingPlacementUids.length > 0) {
          e.preventDefault();
          confirmTilePlacement();
        }
      } else if (selectedTokenUid && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        removeToken(selectedTokenUid);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const getViewportCenterWorld = () => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const cx = rect ? rect.width / 2 : 400;
    const cy = rect ? rect.height / 2 : 300;
    return {
      x: (cx - pan.x) / zoom,
      y: (cy - pan.y) / zoom,
    };
  };

  const clientToWorld = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const localX = rect ? clientX - rect.left : clientX;
    const localY = rect ? clientY - rect.top : clientY;
    return {
      x: (localX - pan.x) / zoom,
      y: (localY - pan.y) / zoom,
    };
  };

  const confirmTilePlacement = () => {
    setPendingPlacementUids([]);
    if (returnTo3DAfterPlacement && !lock2D) {
      setIs3D(true);
      setReturnTo3DAfterPlacement(false);
    }
  };

  /** Computes a comfortable zoomed-out 2D view showing ALL tiles (so placing a new tile is effortless on mobile & desktop!) */
  const fit2DViewportForPlacement = (tilesList: PlacedTile[], fallbackWorld?: { x: number; y: number }) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const vw = rect && rect.width > 100 ? rect.width : typeof window !== 'undefined' ? window.innerWidth : 900;
    const vh = rect && rect.height > 100 ? rect.height : typeof window !== 'undefined' ? window.innerHeight - 80 : 650;
    const isMobile = vw < 640;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const t of tilesList) {
      const dims = getTileWorldDimensions(t.code, t.side);
      const w = dims ? dims.width : CELL_SIZE * 2;
      const h = dims ? dims.height : CELL_SIZE * 2;
      const x0 = t.gridX * CELL_SIZE;
      const y0 = t.gridY * CELL_SIZE;
      if (x0 < minX) minX = x0;
      if (x0 + w > maxX) maxX = x0 + w;
      if (y0 < minY) minY = y0;
      if (y0 + h > maxY) maxY = y0 + h;
    }

    if (!Number.isFinite(minX)) {
      const targetZ = isMobile ? 0.42 : 0.65;
      setZoom(targetZ);
      const cx = fallbackWorld?.x ?? 200;
      const cy = fallbackWorld?.y ?? 200;
      setPan({ x: Math.round(vw / 2 - cx * targetZ), y: Math.round(vh / 2 - cy * targetZ) });
      return;
    }

    const padX = isMobile ? 110 : 180;
    const padY = isMobile ? 210 : 180; // extra vertical breathing room for mobile top/bottom bars
    const spanW = Math.max(320, maxX - minX + padX);
    const spanH = Math.max(320, maxY - minY + padY);
    const fitZ = Math.min(vw / spanW, vh / spanH);
    const targetZ = Number(Math.min(isMobile ? 0.44 : 0.62, Math.max(0.22, fitZ)).toFixed(2));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setZoom(targetZ);
    setPan({
      x: Math.round(vw / 2 - cx * targetZ),
      y: Math.round(vh / 2 - cy * targetZ - (isMobile ? 24 : 0)),
    });
  };

  /** Automatically switch to top-down 2D view zoomed out cleanly for accurate placement/rotation */
  const enter2DPlacementMode = (worldX: number, worldY: number, itemUid: string) => {
    if (lock2D) return;
    if (is3D) {
      setReturnTo3DAfterPlacement(true);
      setIs3D(false);
      fit2DViewportForPlacement(activeLayer.tiles, { x: worldX, y: worldY });
    }
    setPendingPlacementUids((prev) => (prev.includes(itemUid) ? prev : [...prev, itemUid]));
  };

  const addTileToBoard = (code: string, side: 'A' | 'B' = 'A', worldPos?: { x: number; y: number }) => {
    const comingFrom3D = is3D;
    const isBatchPlacement = comingFrom3D || pendingPlacementUids.length > 0;

    let pos = worldPos;
    if (!pos) {
      if (isBatchPlacement && activeLayer.tiles.length > 0) {
        const last = activeLayer.tiles[activeLayer.tiles.length - 1];
        pos = {
          x: (last.gridX + 1.45) * CELL_SIZE + 140,
          y: (last.gridY + 0.35) * CELL_SIZE + 110,
        };
      } else {
        pos = getViewportCenterWorld();
      }
    }
    const dims = getTileWorldDimensions(code, side);
    const tileW = dims ? dims.width : CELL_SIZE * 2;
    const tileH = dims ? dims.height : CELL_SIZE * 2;
    const rawGridX = (pos.x - tileW / 2) / CELL_SIZE;
    const rawGridY = (pos.y - tileH / 2) / CELL_SIZE;

    const draftTile: PlacedTile = {
      uid: uid(),
      code,
      side,
      gridX: Number(rawGridX.toFixed(3)),
      gridY: Number(rawGridY.toFixed(3)),
      rotation: 0,
      locked: false,
      // New tiles added in 3D / placement mode arrive in Fog of War with their waving Exploration Flag!
      explored: isBatchPlacement ? false : true,
    };

    const snapped = board.snapToGrid
      ? computeMagneticEdgeSnap(draftTile, draftTile.gridX, draftTile.gridY, activeLayer.tiles)
      : { gridX: draftTile.gridX, gridY: draftTile.gridY, snapped: false };

    const newTile: PlacedTile = {
      ...draftTile,
      gridX: snapped.gridX,
      gridY: snapped.gridY,
    };
    updateActiveLayer((layer) => ({ ...layer, tiles: [...layer.tiles, newTile] }));
    setSelectedTileUid(newTile.uid);
    setSelectedTokenUid(null);

    // Switch to zoomed-out top-down 2D view showing the whole board + new tile for effortless placement!
    const allWithNew = [...activeLayer.tiles, newTile];
    if (comingFrom3D && !lock2D) {
      setReturnTo3DAfterPlacement(true);
      setIs3D(false);
      fit2DViewportForPlacement(allWithNew, {
        x: newTile.gridX * CELL_SIZE + tileW / 2,
        y: newTile.gridY * CELL_SIZE + tileH / 2,
      });
    } else if (typeof window !== 'undefined' && window.innerWidth < 768) {
      fit2DViewportForPlacement(allWithNew, {
        x: newTile.gridX * CELL_SIZE + tileW / 2,
        y: newTile.gridY * CELL_SIZE + tileH / 2,
      });
    }
    if (isBatchPlacement && !lock2D) {
      setPendingPlacementUids((prev) => [...prev, newTile.uid]);
    }
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setPaletteOpen(false);
    }
  };

  const rotateTile = (tileUid: string, delta = 60) => {
    const target = activeLayer.tiles.find((t) => t.uid === tileUid);
    updateActiveLayer((layer) => ({
      ...layer,
      tiles: layer.tiles.map((t) =>
        t.uid === tileUid ? { ...t, rotation: (((t.rotation + delta) % 360) + 360) % 360 } : t
      ),
    }));
    if (is3D && target) {
      const dims = getTileWorldDimensions(target.code, target.side);
      enter2DPlacementMode(
        target.gridX * CELL_SIZE + (dims ? dims.width / 2 : CELL_SIZE),
        target.gridY * CELL_SIZE + (dims ? dims.height / 2 : CELL_SIZE),
        target.uid
      );
    }
  };

  const flipTile = (tileUid: string) => {
    updateActiveLayer((layer) => ({
      ...layer,
      tiles: layer.tiles.map((t) => {
        if (t.uid !== tileUid) return t;
        const nextSide = t.side === 'A' ? 'B' : 'A';
        const nextKey = `${t.code}${nextSide}`.toUpperCase();
        return {
          ...t,
          side: nextSide,
          darkness: Boolean(SPECIAL_TILES_MANIFEST[nextKey]?.defaultDarkness),
        };
      }),
    }));
  };

  const toggleTileLock = (tileUid: string) => {
    updateActiveLayer((layer) => ({
      ...layer,
      tiles: layer.tiles.map((t) => (t.uid === tileUid ? { ...t, locked: !t.locked } : t)),
    }));
  };

  const toggleTileExplored = (tileUid: string) => {
    updateActiveLayer((layer) => ({
      ...layer,
      tiles: layer.tiles.map((t) =>
        t.uid === tileUid ? { ...t, explored: t.explored === false ? true : false } : t
      ),
    }));
  };

  const toggleTileDarkness = (tileUid: string) => {
    updateActiveLayer((layer) => ({
      ...layer,
      tiles: layer.tiles.map((t) => {
        if (t.uid !== tileUid) return t;
        const key = `${t.code}${t.side}`.toUpperCase();
        const current = t.darkness ?? Boolean(SPECIAL_TILES_MANIFEST[key]?.defaultDarkness);
        return { ...t, darkness: !current };
      }),
    }));
  };

  const nudgeTile = (tileUid: string, dxGrid: number, dyGrid: number) => {
    const movingTile = activeLayer.tiles.find((t) => t.uid === tileUid);
    if (!movingTile || board.lockAllTiles || movingTile.locked) return;
    const rawX = movingTile.gridX + dxGrid;
    const rawY = movingTile.gridY + dyGrid;
    const snap = board.snapToGrid
      ? computeMagneticEdgeSnap(movingTile, rawX, rawY, activeLayer.tiles)
      : { gridX: Number(rawX.toFixed(3)), gridY: Number(rawY.toFixed(3)), snapped: false };
    updateActiveLayer((layer) => ({
      ...layer,
      tiles: layer.tiles.map((t) =>
        t.uid === tileUid ? { ...t, gridX: snap.gridX, gridY: snap.gridY } : t
      ),
    }));
  };

  const handleDrop3DItem = (worldPos: { x: number; y: number }, rawJson: string) => {
    try {
      const payload = JSON.parse(rawJson);
      if (payload.kind === 'tile' && payload.code) {
        addTileToBoard(payload.code, payload.side || 'A', worldPos);
      } else if (payload.kind === 'token' && payload.token) {
        spawnToken(payload.token, worldPos);
      }
    } catch {
      // ignore invalid payload
    }
  };

  const removeTile = (tileUid: string) => {
    updateActiveLayer((layer) => ({
      ...layer,
      tiles: layer.tiles.filter((t) => t.uid !== tileUid),
    }));
    setPendingPlacementUids((prev) => prev.filter((id) => id !== tileUid));
    if (selectedTileUid === tileUid) setSelectedTileUid(null);
  };

  const spawnToken = (token: Omit<PlacedToken, 'uid' | 'x' | 'y'>, worldPos?: { x: number; y: number }) => {
    const comingFrom3D = is3D;
    let pos = worldPos;
    if (!pos) {
      if (comingFrom3D && activeLayer.tiles.length > 0) {
        // Place neatly near the center of the active/last tile so it's immediately visible in 2D placement!
        const last = activeLayer.tiles[activeLayer.tiles.length - 1];
        const dims = getTileWorldDimensions(last.code, last.side);
        pos = {
          x: last.gridX * CELL_SIZE + (dims ? dims.width / 2 : CELL_SIZE),
          y: last.gridY * CELL_SIZE + (dims ? dims.height / 2 : CELL_SIZE),
        };
      } else {
        pos = getViewportCenterWorld();
      }
    }
    const jitterX = worldPos ? 0 : (Math.random() - 0.5) * 30;
    const jitterY = worldPos ? 0 : (Math.random() - 0.5) * 30;
    const placed: PlacedToken = {
      ...token,
      uid: uid(),
      x: Math.round(pos.x + jitterX),
      y: Math.round(pos.y + jitterY),
      rotation: 0,
    };
    updateActiveLayer((layer) => ({ ...layer, tokens: [...layer.tokens, placed] }));
    setSelectedTokenUid(placed.uid);
    setSelectedTileUid(null);
    if (comingFrom3D || pendingPlacementUids.length > 0) {
      enter2DPlacementMode(placed.x, placed.y, placed.uid);
    }
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setPaletteOpen(false);
    }
  };

  const updateToken = (tokenUid: string, updater: (t: PlacedToken) => PlacedToken) => {
    updateActiveLayer((layer) => ({
      ...layer,
      tokens: layer.tokens.map((t) => (t.uid === tokenUid ? updater(t) : t)),
    }));
  };

  const removeToken = (tokenUid: string) => {
    updateActiveLayer((layer) => ({
      ...layer,
      tokens: layer.tokens.filter((t) => t.uid !== tokenUid),
    }));
    if (selectedTokenUid === tokenUid) setSelectedTokenUid(null);
  };

  // Pointer dragging (mouse + touch)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    setSelectedTileUid(null);
    setSelectedTokenUid(null);
    setDragState({
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
    });
  };

  const handleTilePointerDown = (e: React.PointerEvent, tile: PlacedTile) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedTileUid(tile.uid);
    setSelectedTokenUid(null);
    if (board.lockAllTiles || tile.locked) return;
    pushHistorySnapshot(board);
    setDragState({
      kind: 'tile',
      tileUid: tile.uid,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origGridX: tile.gridX,
      origGridY: tile.gridY,
    });
  };

  const handleTokenPointerDown = (e: React.PointerEvent, token: PlacedToken) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedTokenUid(token.uid);
    setSelectedTileUid(null);
    pushHistorySnapshot(board);
    setDragState({
      kind: 'token',
      tokenUid: token.uid,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: token.x,
      origY: token.y,
    });
  };

  // Global pointer tracking while dragging so fast movements never lose drag
  useEffect(() => {
    if (!dragState) return;
    const onMove = (e: PointerEvent) => {
      if (dragState.kind === 'pan') {
        setPan({
          x: dragState.startPanX + (e.clientX - dragState.startClientX),
          y: dragState.startPanY + (e.clientY - dragState.startClientY),
        });
      } else if (dragState.kind === 'tile') {
        const dxWorld = (e.clientX - dragState.startClientX) / zoom;
        const dyWorld = (e.clientY - dragState.startClientY) / zoom;
        const rawGridX = dragState.origGridX + dxWorld / CELL_SIZE;
        const rawGridY = dragState.origGridY + dyWorld / CELL_SIZE;

        const movingTile = activeLayer.tiles.find((t) => t.uid === dragState.tileUid);
        let nextGridX = Number(rawGridX.toFixed(3));
        let nextGridY = Number(rawGridY.toFixed(3));

        if (movingTile && board.snapToGrid) {
          const snap = computeMagneticEdgeSnap(movingTile, rawGridX, rawGridY, activeLayer.tiles);
          nextGridX = snap.gridX;
          nextGridY = snap.gridY;
          setActiveSnapSeam(snap.seam || null);
        } else {
          setActiveSnapSeam(null);
        }

        updateActiveLayer((layer) => ({
          ...layer,
          tiles: layer.tiles.map((t) =>
            t.uid === dragState.tileUid ? { ...t, gridX: nextGridX, gridY: nextGridY } : t
          ),
        }), false);
      } else if (dragState.kind === 'token') {
        const dxWorld = (e.clientX - dragState.startClientX) / zoom;
        const dyWorld = (e.clientY - dragState.startClientY) / zoom;
        updateActiveLayer((layer) => ({
          ...layer,
          tokens: layer.tokens.map((t) =>
            t.uid === dragState.tokenUid
              ? { ...t, x: Math.round(dragState.origX + dxWorld), y: Math.round(dragState.origY + dyWorld) }
              : t
          ),
        }), false);
      }
    };
    const onUp = () => {
      setDragState(null);
      setActiveSnapSeam(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  });

  // HTML5 Drag & Drop from left palette onto the board canvas
  const handleCanvasDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDropHover) setIsDropHover(true);
  };

  const handleCanvasDragLeave = () => {
    setIsDropHover(false);
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDropHover(false);
    const raw = e.dataTransfer.getData('application/vtm-board-item');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw);
      const worldPos = clientToWorld(e.clientX, e.clientY);
      if (payload.kind === 'tile' && payload.code) {
        addTileToBoard(payload.code, payload.side || 'A', worldPos);
      } else if (payload.kind === 'token' && payload.token) {
        spawnToken(payload.token, worldPos);
      }
    } catch {
      // ignore invalid drag payload
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setZoom((z) => Math.min(1.8, Math.max(0.35, Number((z + delta).toFixed(2)))));
  };

  const handleUploadScans = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const updated = { ...customAssets };
    let importedCount = 0;

    for (const file of Array.from(files)) {
      const inferred = inferTileKeyFromFilename(file.name) || (files.length === 1 ? manualScanKey.toUpperCase() : null);
      if (!inferred) continue;
      const dataUrl = await fileToDataUrl(file);
      const asset: CustomTileAsset = { key: inferred, dataUrl };
      await saveTileAsset(asset);
      updated[inferred] = asset;
      importedCount++;
    }

    setCustomAssets(updated);
    if (importedCount === 0) {
      alert('Nommez vos fichiers avec le code tuile (ex: 201A.png, 100B.webp, C1A.jpg) pour l’association automatique.');
    }
  };

  const handleRemoveScan = async (key: string) => {
    await deleteTileAsset(key);
    setCustomAssets((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const filteredTiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TILE_CATALOG.filter((t) => {
      if (t.boardType !== board.activeMap) return false;
      if (expansionFilter !== 'all' && t.expansion !== expansionFilter) return false;
      if (!q) return true;
      return (
        t.code.toLowerCase().includes(q) ||
        t.sideA.label.toLowerCase().includes(q) ||
        t.sideB.label.toLowerCase().includes(q)
      );
    });
  }, [board.activeMap, expansionFilter, searchQuery]);

  const filteredEnemies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ENEMY_CATALOG.filter((en) => {
      if (expansionFilter !== 'all' && en.expansion !== expansionFilter) return false;
      if (!q) return true;
      return en.name.toLowerCase().includes(q);
    });
  }, [expansionFilter, searchQuery]);

  const toggleCondition = (tokenUid: string, cond: EnemyCondition) => {
    updateToken(tokenUid, (t) => {
      const list = t.conditions || [];
      return {
        ...t,
        conditions: list.includes(cond) ? list.filter((c) => c !== cond) : [...list, cond],
      };
    });
  };

  const handleLoad3DDemoScene = () => {
    const t100A: PlacedTile = {
      uid: uid(),
      code: '100',
      side: 'A',
      gridX: 0,
      gridY: 0,
      rotation: 0,
      explored: true,
      locked: false,
    };
    const t100B: PlacedTile = {
      uid: uid(),
      code: '100',
      side: 'B',
      gridX: 1.48,
      gridY: 0.42,
      rotation: 0,
      explored: true,
      locked: false,
    };
    const t101B: PlacedTile = {
      uid: uid(),
      code: '101',
      side: 'B',
      gridX: -0.55,
      gridY: 1.4,
      rotation: 0,
      explored: true,
      locked: false,
    };
    const t101A: PlacedTile = {
      uid: uid(),
      code: '101',
      side: 'A',
      gridX: 0.9,
      gridY: 1.85,
      rotation: 0,
      explored: true,
      locked: false,
    };
    const gandalfTok: PlacedToken = {
      uid: uid(),
      category: 'hero',
      templateId: 'gandalf',
      label: 'Gandalf',
      x: 150,
      y: 110,
      color: '#8e99a6',
    };
    onUpdateSession((s) => ({
      ...s,
      board: {
        ...s.board,
        activeMap: 'journey',
        journey: {
          tiles: [t100A, t100B, t101B, t101A],
          tokens: [gandalfTok],
        },
      },
    }));
  };

  return (
    <div className="relative flex h-full min-h-0 w-full overflow-hidden bg-[#0e120e] select-none">
      {/* Left Collapsible Palette — slide-over drawer on mobile, docked sidebar on md+ */}
      {paletteOpen && (
        <>
          <div
            onClick={() => setPaletteOpen(false)}
            className="md:hidden fixed inset-0 top-14 z-30 bg-black/65 backdrop-blur-[2px]"
          />
          <aside className="fixed md:static top-14 bottom-0 left-0 z-40 md:z-20 w-[84vw] max-w-[320px] md:w-80 shrink-0 md:h-full min-h-0 border-r border-amber-500/20 bg-[#121612]/98 flex flex-col shadow-2xl md:shadow-none">
          {/* Palette Tabs */}
          <div className="grid grid-cols-4 border-b border-stone-800 bg-stone-950/60 p-1 gap-1">
            {[
              { id: 'tiles', label: 'Tuiles', icon: MapIcon },
              { id: 'enemies', label: 'Ennemis', icon: Skull },
              { id: 'tokens', label: 'Pions', icon: Shield },
              { id: 'scans', label: 'Scans', icon: ImageIcon },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setPaletteTab(tab.id as PaletteTab)}
                  className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] font-medium transition ${
                    paletteTab === tab.id
                      ? 'bg-amber-600/25 text-amber-200 border border-amber-500/40'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 mb-0.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search & Expansion Filter for Tiles / Enemies */}
          {(paletteTab === 'tiles' || paletteTab === 'enemies') && (
            <div className="p-2.5 space-y-2 border-b border-stone-800/80">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2.5" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={paletteTab === 'tiles' ? 'Code tuile (ex: 201, 304)...' : 'Chercher un ennemi...'}
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700/80 text-xs text-stone-100 focus:border-amber-500 outline-none"
                />
              </div>
              <select
                value={expansionFilter}
                onChange={(e) => setExpansionFilter(e.target.value as ExpansionId | 'all')}
                className="w-full px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700/80 text-xs text-stone-300 outline-none"
              >
                <option value="all">Toutes les extensions</option>
                {Object.entries(EXPANSIONS).map(([id, exp]) => (
                  <option key={id} value={id}>
                    {exp.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Palette Content */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {/* TILES TAB */}
            {paletteTab === 'tiles' && (
              <>
                <div className="text-[11px] text-stone-400 px-1 flex items-center justify-between">
                  <span>
                    {board.activeMap === 'journey' ? 'Tuiles de Voyage' : 'Plateaux de Combat'} ({filteredTiles.length})
                  </span>
                  <span className="text-amber-400/80">Clic ou Glisser-déposer</span>
                </div>
                {filteredTiles.map((tile) => {
                  const keyA = `${tile.code}A`.toUpperCase();
                  const keyB = `${tile.code}B`.toUpperCase();
                  const scanA = customAssets[keyA]?.dataUrl || BUILTIN_TILE_ASSETS[keyA]?.src;
                  const scanB = customAssets[keyB]?.dataUrl || BUILTIN_TILE_ASSETS[keyB]?.src;
                  return (
                    <div
                      key={tile.code}
                      className="rounded-xl bg-stone-900/70 border border-stone-800 hover:border-amber-500/35 p-2.5 space-y-2 transition"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-display font-bold text-sm text-amber-200">
                            {tile.boardType === 'battle' ? 'Plateau Combat' : tile.code}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-400">
                            {tile.boardType === 'battle' ? '2 faces · Duplicable' : `${tile.cells.length} cases`}
                          </span>
                        </div>
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded border"
                          style={{
                            borderColor: `${EXPANSIONS[tile.expansion].color}55`,
                            color: EXPANSIONS[tile.expansion].color,
                          }}
                        >
                          {EXPANSIONS[tile.expansion].short}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'application/vtm-board-item',
                              JSON.stringify({ kind: 'tile', code: tile.code, side: 'A' })
                            );
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          onClick={() => addTileToBoard(tile.code, 'A')}
                          className="px-2 py-1.5 rounded-lg bg-stone-800/90 hover:bg-amber-600/25 border border-stone-700 hover:border-amber-500/50 text-left transition space-y-1 cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold text-amber-100">
                            <span>{tile.boardType === 'battle' ? 'Herbe (A)' : 'Face A'}</span>
                            {scanA && <span className="text-[9px] text-emerald-400">HD</span>}
                          </div>
                          {scanA ? (
                            <img
                              src={scanA}
                              alt={keyA}
                              loading="lazy"
                              className={`w-full ${tile.boardType === 'battle' ? 'h-20' : 'h-12'} object-contain pointer-events-none`}
                            />
                          ) : (
                            <div className="text-[10px] text-stone-400 truncate">{tile.sideA.label}</div>
                          )}
                        </button>
                        <button
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'application/vtm-board-item',
                              JSON.stringify({ kind: 'tile', code: tile.code, side: 'B' })
                            );
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          onClick={() => addTileToBoard(tile.code, 'B')}
                          className="px-2 py-1.5 rounded-lg bg-stone-800/90 hover:bg-amber-600/25 border border-stone-700 hover:border-amber-500/50 text-left transition space-y-1 cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold text-amber-100">
                            <span>{tile.boardType === 'battle' ? 'Pavés (B)' : 'Face B'}</span>
                            {scanB && <span className="text-[9px] text-emerald-400">HD</span>}
                          </div>
                          {scanB ? (
                            <img
                              src={scanB}
                              alt={keyB}
                              loading="lazy"
                              className={`w-full ${tile.boardType === 'battle' ? 'h-20' : 'h-12'} object-contain pointer-events-none`}
                            />
                          ) : (
                            <div className="text-[10px] text-stone-400 truncate">{tile.sideB.label}</div>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            {/* ENEMIES TAB */}
            {paletteTab === 'enemies' && (
              <>
                <div className="flex gap-1.5 mb-2">
                  <input
                    value={customEnemyName}
                    onChange={(e) => setCustomEnemyName(e.target.value)}
                    placeholder="Ennemi personnalisé..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-100 outline-none"
                  />
                  <button
                    onClick={() => {
                      if (!customEnemyName.trim()) return;
                      spawnToken({
                        category: 'enemy',
                        templateId: 'custom_enemy',
                        label: customEnemyName.trim(),
                        color: '#b83b3b',
                        count: 1,
                        maxCount: 3,
                        damage: 0,
                        maxHp: 6,
                        elite: false,
                        conditions: [],
                      });
                      setCustomEnemyName('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-red-700/40 hover:bg-red-700/60 border border-red-500/40 text-red-100 text-xs font-semibold"
                  >
                    +
                  </button>
                </div>

                {filteredEnemies.map((en) => {
                  const enemyPayload = {
                    category: 'enemy' as const,
                    templateId: en.id,
                    label: en.name,
                    color: en.color,
                    count: en.isBoss ? 1 : 2,
                    maxCount: en.maxCount,
                    damage: 0,
                    maxHp: en.baseHp,
                    elite: Boolean(en.isBoss),
                    conditions: [],
                  };
                  return (
                  <button
                    key={en.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        'application/vtm-board-item',
                        JSON.stringify({ kind: 'token', token: enemyPayload })
                      );
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => spawnToken(enemyPayload)}
                    className="w-full p-2.5 rounded-xl bg-stone-900/75 hover:bg-red-950/35 border border-stone-800 hover:border-red-500/40 text-left transition flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-stone-100 truncate flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: en.color }} />
                        {en.name}
                      </div>
                      <div className="text-[10px] text-stone-400 mt-0.5">
                        PV {en.baseHp} • Arm {en.armor} • Sor {en.sorcery} • Vit {en.speed}
                      </div>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-400 shrink-0">
                      max {en.maxCount}
                    </span>
                  </button>
                  );
                })}
              </>
            )}

            {/* TOKENS & HEROES TAB */}
            {paletteTab === 'tokens' && (
              <div className="space-y-4">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-amber-300/90 font-semibold mb-1.5">
                    Héros de la Troupe
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {party.map((h) => {
                      const payload = {
                        category: 'hero' as const,
                        templateId: h.heroId,
                        label: h.name,
                        color: h.color,
                        heroUid: h.uid,
                      };
                      return (
                      <button
                        key={h.uid}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(
                            'application/vtm-board-item',
                            JSON.stringify({ kind: 'token', token: payload })
                          );
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() => spawnToken(payload)}
                        className="p-2 rounded-lg bg-stone-900/80 hover:bg-stone-800 border border-stone-700/80 text-xs font-medium text-stone-100 flex items-center gap-2 transition cursor-grab active:cursor-grabbing"
                      >
                        <span
                          className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: h.color }}
                        >
                          {h.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="truncate">{h.name}</span>
                      </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-wider text-amber-300/90 font-semibold mb-1.5">
                    Pions d’Interaction
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {INTERACTION_TOKENS.map((tok) => {
                      const payload = {
                        category: 'interaction' as const,
                        templateId: tok.id,
                        label: tok.label,
                        color: tok.color,
                        icon: tok.emoji,
                      };
                      return (
                      <button
                        key={tok.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(
                            'application/vtm-board-item',
                            JSON.stringify({ kind: 'token', token: payload })
                          );
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() => spawnToken(payload)}
                        className="p-2 rounded-lg bg-stone-900/80 hover:bg-stone-800 border border-stone-700/80 hover:border-amber-500/50 text-xs text-stone-200 flex items-center gap-2 transition cursor-grab active:cursor-grabbing"
                      >
                        {tok.image ? (
                          <img
                            src={tok.image}
                            alt={tok.label}
                            draggable={false}
                            className="w-7 h-7 object-contain shrink-0 drop-shadow pointer-events-none"
                          />
                        ) : (
                          <span>{tok.emoji}</span>
                        )}
                        <span className="truncate">{tok.label}</span>
                      </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-wider text-amber-300/90 font-semibold mb-1.5">
                    Terrains & Obstacles
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TERRAIN_TOKENS.map((ter) => {
                      const payload = {
                        category: 'terrain' as const,
                        templateId: ter.id,
                        label: ter.label,
                        color: ter.color,
                        icon: ter.emoji,
                      };
                      return (
                      <button
                        key={ter.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(
                            'application/vtm-board-item',
                            JSON.stringify({ kind: 'token', token: payload })
                          );
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() => spawnToken(payload)}
                        className="p-2 rounded-lg bg-stone-900/80 hover:bg-stone-800 border border-stone-700/80 hover:border-amber-500/50 text-xs text-stone-200 flex items-center gap-2 transition cursor-grab active:cursor-grabbing"
                      >
                        {ter.image ? (
                          <img
                            src={ter.image}
                            alt={ter.label}
                            draggable={false}
                            className="w-8 h-7 object-contain shrink-0 drop-shadow pointer-events-none"
                          />
                        ) : (
                          <span>{ter.emoji}</span>
                        )}
                        <span className="truncate">{ter.label}</span>
                      </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SCANS TAB */}
            {paletteTab === 'scans' && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/30 text-xs text-stone-300 space-y-2">
                  <div className="font-semibold text-amber-200">Importer vos scans de tuiles</div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Sélectionnez un ou plusieurs scans (PNG/WebP/JPG). Si le fichier contient le code (ex:{' '}
                    <code>201A.png</code>, <code>100B.webp</code>), il est associé automatiquement à la tuile !
                  </p>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-stone-400">Code si 1 fichier :</span>
                    <input
                      value={manualScanKey}
                      onChange={(e) => setManualScanKey(e.target.value.toUpperCase())}
                      className="w-20 px-2 py-1 rounded bg-stone-900 border border-stone-700 text-xs text-amber-200 uppercase"
                      placeholder="201A"
                    />
                  </div>
                  <label className="flex items-center justify-center gap-2 w-full py-2 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/50 text-amber-100 font-semibold cursor-pointer transition">
                    <Upload className="w-4 h-4" />
                    Choisir des images de tuiles
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => handleUploadScans(e.target.files)}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="text-[11px] text-stone-400 font-semibold">
                  Scans enregistrés ({Object.keys(customAssets).length})
                </div>
                {Object.keys(customAssets).length === 0 ? (
                  <div className="text-xs text-stone-500 text-center py-6 border border-dashed border-stone-800 rounded-xl">
                    Aucun scan importé. Le rendu vectoriel Terre du Milieu est utilisé par défaut.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {Object.values(customAssets).map((asset) => (
                      <div
                        key={asset.key}
                        className="rounded-lg bg-stone-900 border border-stone-800 overflow-hidden relative group"
                      >
                        <img src={asset.dataUrl} alt={asset.key} className="w-full h-20 object-cover" />
                        <div className="px-2 py-1 flex items-center justify-between text-[11px] font-bold text-amber-200">
                          <span>{asset.key}</span>
                          <button
                            onClick={() => handleRemoveScan(asset.key)}
                            className="text-stone-400 hover:text-red-400"
                            title="Supprimer ce scan"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

          {/* Juxtaposed Thin Vertical Pions / Terrains Dock (filtered to Voyage vs Combat — no tab switching needed!) */}
          <div className="hidden md:flex flex-col items-center w-[68px] shrink-0 h-full min-h-0 border-r border-amber-500/20 bg-[#0f130f]/95 py-2 px-1.5 gap-1.5 overflow-y-auto z-20">
            <div className="text-[9px] uppercase tracking-wider font-bold text-amber-300/80 text-center pb-1 border-b border-stone-800 w-full">
              {board.activeMap === 'journey' ? 'Pions' : 'Combat'}
            </div>

            {/* Party Heroes quick-spawn */}
            {party.map((h) => {
              const tpl = getHeroTemplate(h.heroId);
              const payload = {
                category: 'hero' as const,
                templateId: h.heroId,
                label: h.name,
                color: h.color,
                heroUid: h.uid,
              };
              return (
                <button
                  key={h.uid}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      'application/vtm-board-item',
                      JSON.stringify({ kind: 'token', token: payload })
                    );
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => spawnToken(payload)}
                  title={`Placer ${h.name}`}
                  className="w-12 h-12 rounded-xl bg-stone-900/90 hover:bg-amber-950/50 border border-amber-500/35 hover:border-amber-400 p-0.5 flex items-center justify-center transition cursor-grab active:cursor-grabbing shrink-0 overflow-hidden"
                >
                  {tpl?.portrait ? (
                    <img
                      src={tpl.portrait}
                      alt={h.name}
                      draggable={false}
                      className="w-full h-full object-cover object-top rounded-lg pointer-events-none"
                    />
                  ) : (
                    <span className="text-[11px] font-bold text-amber-200">
                      {h.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="w-8 h-px bg-stone-800 my-0.5 shrink-0" />

            {/* Mode-specific tokens: Interaction tokens for Journey Map, 3D Combat Terrains (+ Search/Threat) for Battle Map */}
            {(board.activeMap === 'journey'
              ? INTERACTION_TOKENS.map((t) => ({ ...t, cat: 'interaction' as const }))
              : [
                  ...TERRAIN_TOKENS.map((t) => ({ ...t, cat: 'terrain' as const })),
                  ...INTERACTION_TOKENS.filter((t) => t.id === 'search' || t.id === 'threat').map((t) => ({
                    ...t,
                    cat: 'interaction' as const,
                  })),
                ]
            ).map((item) => {
              const payload = {
                category: item.cat,
                templateId: item.id,
                label: item.label,
                color: item.color,
                icon: item.emoji,
              };
              return (
                <button
                  key={item.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      'application/vtm-board-item',
                      JSON.stringify({ kind: 'token', token: payload })
                    );
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => spawnToken(payload)}
                  title={item.label}
                  className="w-12 h-12 rounded-xl bg-stone-900/85 hover:bg-stone-800 border border-stone-700/80 hover:border-amber-400/70 p-1.5 flex items-center justify-center transition cursor-grab active:cursor-grabbing shrink-0"
                >
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.label}
                      draggable={false}
                      className="w-full h-full object-contain drop-shadow pointer-events-none"
                    />
                  ) : (
                    <span className="text-lg">{item.emoji}</span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Main Board Canvas */}
      <div className="relative flex-1 min-w-0 min-h-0 h-full overflow-hidden">
        {/* Top Floating Controls (wraps cleanly on narrow mobile screens -> zero overlap!) */}
        <div className="absolute top-2 left-2 right-2 z-20 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto min-w-0">
            <button
              onClick={() => setPaletteOpen((o) => !o)}
              className="p-2 rounded-xl bg-stone-950/90 border border-amber-500/30 text-amber-200 hover:bg-stone-900 shadow-lg transition shrink-0"
              title={paletteOpen ? 'Masquer la palette' : 'Ouvrir la palette'}
            >
              {paletteOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>

            {/* Active Chapter Mode Badge (locked per chapter — chosen at chapter start!) */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold shadow-lg shrink-0 whitespace-nowrap ${
                board.activeMap === 'journey'
                  ? 'bg-amber-950/90 border-amber-500/45 text-amber-100'
                  : 'bg-red-950/90 border-red-500/45 text-red-100'
              }`}
            >
              {board.activeMap === 'journey' ? (
                <>
                  <MapIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>Voyage ({board.journey.tiles.length})</span>
                </>
              ) : (
                <>
                  <Swords className="w-3.5 h-3.5 text-red-300 shrink-0" />
                  <span>Combat ({board.battle.tiles.length})</span>
                </>
              )}
            </div>
            {/* Switch 2D Flat <-> 2D Locked <-> 3D Living Diorama */}
            <div className="flex items-center bg-stone-950/90 border border-amber-500/35 rounded-xl p-0.5 sm:p-1 shadow-lg shrink-0">
              <button
                onClick={() => {
                  setLock2D(false);
                  setIs3D(false);
                }}
                className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                  !is3D && !lock2D
                    ? 'bg-amber-600/35 text-amber-100 border border-amber-400/50'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
                title="Vue 2D du dessus"
              >
                2D
              </button>
              <button
                onClick={() => {
                  setLock2D(true);
                  setIs3D(false);
                  setReturnTo3DAfterPlacement(false);
                  setPendingPlacementUids([]);
                }}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                  !is3D && lock2D
                    ? 'bg-sky-600/40 text-sky-100 border border-sky-400/60'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
                title="Verrouiller la vue 2D (ne jamais basculer automatiquement en 3D)"
              >
                <Lock className="w-3 h-3" />
                <span>2D</span>
              </button>
              <button
                onClick={() => {
                  setLock2D(false);
                  setIs3D(true);
                }}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                  is3D
                    ? 'bg-emerald-600/35 text-emerald-100 border border-emerald-400/50'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
                title="Passer en vue 3D animée"
              >
                <Box className="w-3.5 h-3.5 hidden sm:inline" />
                3D
              </button>
            </div>
            {/* Undo / Back last action button */}
            <button
              onClick={handleUndo}
              disabled={historyStack.length === 0}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-2 rounded-xl border text-[11px] sm:text-xs font-semibold shadow-lg transition shrink-0 ${
                historyStack.length > 0
                  ? 'bg-stone-950/90 hover:bg-amber-950/60 border-amber-500/40 text-amber-100 cursor-pointer'
                  : 'bg-stone-950/60 border-stone-800 text-stone-600 cursor-not-allowed'
              }`}
              title="Annuler la dernière action (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Retour</span>
              {historyStack.length > 0 && (
                <span className="text-[10px] px-1 rounded bg-amber-500/20 text-amber-300">
                  {historyStack.length}
                </span>
              )}
            </button>
          </div>

          {/* Right Toolbar: Grid / Snap / Lock / Zoom (hidden on mobile in 3D so zero overlap!) */}
          <div
            className={`${
              is3D ? 'hidden md:flex' : 'flex'
            } items-center gap-0.5 sm:gap-1 bg-stone-950/90 border border-amber-500/30 rounded-xl p-0.5 sm:p-1 shadow-lg pointer-events-auto shrink-0`}
          >
            <button
              onClick={() =>
                onUpdateSession((s) => ({ ...s, board: { ...s.board, showGrid: !s.board.showGrid } }))
              }
              className={`p-1.5 rounded-lg transition ${
                board.showGrid ? 'bg-amber-600/25 text-amber-200' : 'text-stone-400 hover:text-stone-200'
              }`}
              title="Afficher / masquer la grille"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                onUpdateSession((s) => ({ ...s, board: { ...s.board, snapToGrid: !s.board.snapToGrid } }))
              }
              className={`p-1.5 rounded-lg transition ${
                board.snapToGrid ? 'bg-amber-600/25 text-amber-200' : 'text-stone-400 hover:text-stone-200'
              }`}
              title="Aimantation arête-à-arête (emboîtement magnétique)"
            >
              <Magnet className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                onUpdateSession((s) => ({ ...s, board: { ...s.board, lockAllTiles: !s.board.lockAllTiles } }))
              }
              className={`p-1.5 rounded-lg transition ${
                board.lockAllTiles ? 'bg-red-600/30 text-red-200' : 'text-stone-400 hover:text-stone-200'
              }`}
              title={board.lockAllTiles ? 'Déverrouiller les tuiles' : 'Verrouiller toutes les tuiles'}
            >
              {board.lockAllTiles ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>
            <div className="w-px h-5 bg-stone-800 mx-0.5" />
            <button
              onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 rounded-lg text-stone-300 hover:bg-stone-800"
              title="Dézoomer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-mono text-stone-300 min-w-[34px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 rounded-lg text-stone-300 hover:bg-stone-800"
              title="Zoomer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => fit2DViewportForPlacement(activeLayer.tiles)}
              className="p-1.5 rounded-lg text-stone-300 hover:bg-stone-800"
              title="Recentrer la vue"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3D Living Diorama OR 2D Flat Board Canvas */}
        {is3D ? (
          <div className="absolute inset-0">
            <Board3DView
              layer={activeLayer}
              selectedTileUid={selectedTileUid}
              selectedTokenUid={selectedTokenUid}
              onSelectTile={(id) => {
                setSelectedTileUid(id);
                if (id) setSelectedTokenUid(null);
              }}
              onSelectToken={(id) => {
                setSelectedTokenUid(id);
                if (id) setSelectedTileUid(null);
              }}
              onMoveToken={(tokenUid, x, y, exploreTileUid) =>
                updateActiveLayer((layer) => ({
                  ...layer,
                  tokens: layer.tokens.map((t) =>
                    t.uid === tokenUid ? { ...t, x, y } : t
                  ),
                  tiles: exploreTileUid
                    ? layer.tiles.map((t) =>
                        t.uid === exploreTileUid ? { ...t, explored: true } : t
                      )
                    : layer.tiles,
                }))
              }
              onRequestExploreTile={(tileUid) => {
                updateActiveLayer((layer) => ({
                  ...layer,
                  tiles: layer.tiles.map((t) =>
                    t.uid === tileUid ? { ...t, explored: true } : t
                  ),
                }));
              }}
              onDropBoardItem={handleDrop3DItem}
              onLoadDemoScene={handleLoad3DDemoScene}
            />
          </div>
        ) : (
        <div
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onDragOver={handleCanvasDragOver}
          onDragLeave={handleCanvasDragLeave}
          onDrop={handleCanvasDrop}
          onWheel={handleWheel}
          className={`absolute inset-0 board-canvas-bg touch-none cursor-grab active:cursor-grabbing transition-shadow ${
            isDropHover ? 'ring-2 ring-inset ring-amber-400/70' : ''
          }`}
          style={
            board.showGrid
              ? {
                  backgroundSize: `${CELL_SIZE * zoom}px ${CELL_SIZE * zoom}px`,
                  backgroundPosition: `${pan.x}px ${pan.y}px`,
                  backgroundImage:
                    'linear-gradient(to right, rgba(212,175,95,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(212,175,95,0.08) 1px, transparent 1px)',
                }
              : undefined
          }
        >
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute top-0 left-0"
          >
            {/* TILES LAYER */}
            {activeLayer.tiles.map((tile) => {
              const template = getTileTemplate(tile.code);
              if (!template) return null;
              const assetKey = `${tile.code}${tile.side}`.toUpperCase();
              const customAsset = customAssets[assetKey];
              const builtinAsset = BUILTIN_TILE_ASSETS[assetKey];
              const scanSrc = customAsset?.dataUrl || builtinAsset?.src;

              const rotatedCells = getRotatedCells(template.cells, tile.rotation);
              const maxC = Math.max(...rotatedCells.map(([c]) => c));
              const maxR = Math.max(...rotatedCells.map(([, r]) => r));

              const width = builtinAsset
                ? Math.round(builtinAsset.w * WORLD_TILE_SCALE)
                : (maxC + 1) * CELL_SIZE;
              const height = builtinAsset
                ? Math.round(builtinAsset.h * WORLD_TILE_SCALE)
                : (maxR + 1) * CELL_SIZE;

              const sideInfo = tile.side === 'A' ? template.sideA : template.sideB;
              const biome = BIOME_STYLES[sideInfo.biome];
              const isSelected = selectedTileUid === tile.uid;

              const cellSet = new Set(rotatedCells.map(([c, r]) => `${c},${r}`));

              return (
                <div
                  key={tile.uid}
                  onPointerDown={(e) => handleTilePointerDown(e, tile)}
                  style={{
                    left: tile.gridX * CELL_SIZE,
                    top: tile.gridY * CELL_SIZE,
                    width,
                    height,
                    transform: scanSrc ? `rotate(${tile.rotation}deg)` : undefined,
                    transformOrigin: 'center center',
                  }}
                  className={`absolute ${
                    board.lockAllTiles || tile.locked ? 'cursor-default' : 'cursor-move'
                  } ${isSelected ? 'z-10' : 'z-0'}`}
                >
                  {/* Real transparent hexagonal scan (built-in from Drive or user uploaded) */}
                  {scanSrc ? (() => {
                    const special2D = SPECIAL_TILES_MANIFEST[assetKey];
                    const isDark2D =
                      tile.darkness ?? Boolean(special2D?.defaultDarkness);
                    const NORMALS_DEG_2D = [90, 150, 210, 270, 330, 30];
                    return (
                    <div className="w-full h-full relative">
                      <img
                        src={scanSrc}
                        alt={assetKey}
                        draggable={false}
                        style={{
                          filter: `${
                            tile.explored === false
                              ? 'brightness(0.32) saturate(0.25) contrast(1.1) '
                              : isDark2D
                              ? 'brightness(0.76) hue-rotate(-14deg) saturate(1.15) '
                              : ''
                          }${
                            isSelected
                              ? 'drop-shadow(0 0 10px rgba(245, 158, 11, 0.9)) drop-shadow(0 10px 20px rgba(0, 0, 0, 0.75))'
                              : isDark2D
                              ? 'drop-shadow(0 0 8px rgba(168, 85, 247, 0.55)) drop-shadow(0 6px 14px rgba(0, 0, 0, 0.75))'
                              : 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.65))'
                          }`,
                        }}
                        className="w-full h-full object-contain pointer-events-none select-none transition-[filter] duration-300"
                      />
                      {/* Highlight open arrow passages on special dark-border tiles in 2D! */}
                      {special2D?.isDarkBorder && builtinAsset && special2D.openEdges.map((eIdx) => {
                        const ed = builtinAsset.edges[eIdx];
                        if (!ed) return null;
                        const [mx, my, nIdx] = ed;
                        const deg = NORMALS_DEG_2D[nIdx] ?? 0;
                        const px = width / 2 + mx * WORLD_TILE_SCALE;
                        const py = height / 2 + my * WORLD_TILE_SCALE;
                        return (
                          <div
                            key={eIdx}
                            style={{
                              left: px - 10,
                              top: py - 10,
                              transform: `rotate(${deg}deg)`,
                            }}
                            className="absolute w-5 h-5 flex items-center justify-center pointer-events-none"
                          >
                            <div className="w-0 h-0 border-y-[6px] border-y-transparent border-l-[10px] border-l-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.95)]" />
                          </div>
                        );
                      })}
                      {/* Darkness (Ténèbres) badge on tile */}
                      {isDark2D && tile.explored !== false && (
                        <div className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-purple-950/90 border border-purple-400/70 text-[10px] font-bold text-purple-200 shadow-lg flex items-center gap-1 pointer-events-none">
                          <Moon className="w-3 h-3 text-purple-300" />
                          <span>Ténèbres</span>
                        </div>
                      )}
                      {tile.explored === false && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="px-2.5 py-1 rounded-full bg-black/80 border border-amber-500/45 text-[11px] font-display font-bold text-amber-200/90 shadow-lg flex items-center gap-1.5">
                            <EyeOff className="w-3.5 h-3.5 text-stone-400" />
                            <span>{assetKey} • Brouillard</span>
                          </div>
                        </div>
                      )}
                      {isSelected && (
                        <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 border border-amber-400/60 text-[11px] font-display font-bold text-amber-200 pointer-events-none">
                          {assetKey} • {tile.rotation}°
                        </div>
                      )}
                    </div>
                    );
                  })() : (
                    /* Vector Middle-earth interlocking polymino tile */
                    <div className="relative w-full h-full">
                      {rotatedCells.map(([c, r], idx) => {
                        const hasTop = cellSet.has(`${c},${r - 1}`);
                        const hasBottom = cellSet.has(`${c},${r + 1}`);
                        const hasLeft = cellSet.has(`${c - 1},${r}`);
                        const hasRight = cellSet.has(`${c + 1},${r}`);

                        return (
                          <div
                            key={`${c}-${r}`}
                            style={{
                              left: c * CELL_SIZE,
                              top: r * CELL_SIZE,
                              width: CELL_SIZE,
                              height: CELL_SIZE,
                              backgroundColor: biome.fill,
                              borderTop: hasTop
                                ? `1px dashed ${biome.stroke}66`
                                : `3px solid ${isSelected ? '#f59e0b' : biome.stroke}`,
                              borderBottom: hasBottom
                                ? `1px dashed ${biome.stroke}66`
                                : `3px solid ${isSelected ? '#f59e0b' : biome.stroke}`,
                              borderLeft: hasLeft
                                ? `1px dashed ${biome.stroke}66`
                                : `3px solid ${isSelected ? '#f59e0b' : biome.stroke}`,
                              borderRight: hasRight
                                ? `1px dashed ${biome.stroke}66`
                                : `3px solid ${isSelected ? '#f59e0b' : biome.stroke}`,
                              borderTopLeftRadius: !hasTop && !hasLeft ? 12 : 0,
                              borderTopRightRadius: !hasTop && !hasRight ? 12 : 0,
                              borderBottomLeftRadius: !hasBottom && !hasLeft ? 12 : 0,
                              borderBottomRightRadius: !hasBottom && !hasRight ? 12 : 0,
                            }}
                            className="absolute flex flex-col justify-between p-2.5 box-border shadow-inner"
                          >
                            {/* Subtle terrain texture */}
                            <div
                              className="absolute inset-2 rounded-lg opacity-20 pointer-events-none"
                              style={{
                                backgroundImage: `radial-gradient(${biome.accent} 1px, transparent 1px)`,
                                backgroundSize: '16px 16px',
                              }}
                            />

                            {idx === 0 && (
                              <div className="relative z-10 flex items-center justify-between gap-1">
                                <span
                                  className="px-1.5 py-0.5 rounded bg-black/60 border text-xs font-display font-bold"
                                  style={{ borderColor: `${biome.accent}66`, color: biome.accent }}
                                >
                                  {assetKey}
                                </span>
                                {tile.locked && <Lock className="w-3.5 h-3.5 text-amber-300/80" />}
                              </div>
                            )}

                            {idx === 0 && (
                              <div className="relative z-10 mt-auto">
                                <div className="font-display text-[11px] font-bold text-stone-100/90 leading-tight drop-shadow">
                                  {sideInfo.label}
                                </div>
                                <div className="text-[10px] text-stone-300/70">
                                  {biome.label}
                                  {sideInfo.features?.[0] ? ` • ${sideInfo.features[0]}` : ''}
                                </div>
                              </div>
                            )}

                            {idx > 0 && sideInfo.features?.[idx % sideInfo.features.length] && (
                              <div className="relative z-10 m-auto text-[10px] uppercase tracking-widest opacity-45 font-display text-stone-200">
                                {sideInfo.features[idx % sideInfo.features.length]}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* MAGNETIC EDGE SNAP INDICATOR */}
            {activeSnapSeam && (
              <div
                style={{
                  left: activeSnapSeam.x,
                  top: activeSnapSeam.y,
                  width: 78,
                  height: 6,
                  transform: `translate(-50%, -50%) rotate(${activeSnapSeam.angleDeg}deg)`,
                }}
                className="absolute z-30 rounded-full bg-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.95)] pointer-events-none"
              />
            )}

            {/* TOKENS & MINIATURES LAYER */}
            {activeLayer.tokens.map((token) => {
              const isSelected = selectedTokenUid === token.uid;
              const linkedHero = token.heroUid ? party.find((h) => h.uid === token.heroUid) : null;

              if (token.category === 'hero') {
                const heroTpl = getHeroTemplate(token.templateId);
                return (
                  <div
                    key={token.uid}
                    onPointerDown={(e) => handleTokenPointerDown(e, token)}
                    style={{ left: token.x, top: token.y, transform: 'translate(-50%, -50%)' }}
                    className={`absolute z-20 cursor-grab active:cursor-grabbing flex flex-col items-center ${
                      isSelected ? 'scale-110' : ''
                    } transition-transform`}
                  >
                    <div
                      style={{ backgroundColor: token.color }}
                      className={`w-13 h-13 rounded-full border-2 overflow-hidden flex items-center justify-center font-display font-bold text-sm text-white shadow-xl ${
                        isSelected
                          ? 'border-amber-300 ring-4 ring-amber-400/40'
                          : 'border-amber-300/80'
                      }`}
                    >
                      {heroTpl?.portrait ? (
                        <img
                          src={heroTpl.portrait}
                          alt={token.label}
                          draggable={false}
                          className="w-full h-full object-cover object-top pointer-events-none"
                        />
                      ) : (
                        token.label.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="mt-1 px-2 py-0.5 rounded-full bg-black/80 border border-amber-500/40 text-[10px] font-semibold text-amber-100 whitespace-nowrap shadow">
                      {token.label}
                    </div>
                  </div>
                );
              }

              if (token.category === 'enemy') {
                const count = token.count ?? 1;
                const damage = token.damage ?? 0;
                const maxHp = token.maxHp ?? 5;
                return (
                  <div
                    key={token.uid}
                    onPointerDown={(e) => handleTokenPointerDown(e, token)}
                    style={{ left: token.x, top: token.y, transform: 'translate(-50%, -50%)' }}
                    className={`absolute z-20 cursor-grab active:cursor-grabbing flex flex-col items-center ${
                      isSelected ? 'scale-105' : ''
                    } transition-transform`}
                  >
                    <div
                      style={{ backgroundColor: token.color }}
                      className={`relative w-14 h-14 rounded-xl border-2 flex flex-col items-center justify-center text-white shadow-xl ${
                        token.elite
                          ? 'border-amber-400 ring-2 ring-amber-400/50'
                          : isSelected
                          ? 'border-red-300 ring-4 ring-red-500/40'
                          : 'border-red-950/90'
                      }`}
                    >
                      {token.elite && (
                        <Crown className="w-3.5 h-3.5 text-amber-300 absolute -top-2.5 drop-shadow" />
                      )}
                      <Skull className="w-5 h-5 opacity-90" />
                      <span className="text-[11px] font-bold leading-none mt-0.5">×{count}</span>
                      {damage > 0 && (
                        <span className="absolute -bottom-2 -right-2 px-1.5 py-0.5 rounded-full bg-red-600 border border-white/60 text-[10px] font-bold shadow">
                          -{damage}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 px-2 py-0.5 rounded-md bg-black/85 border border-red-500/40 text-[10px] font-semibold text-red-100 whitespace-nowrap shadow">
                      {token.label} <span className="text-stone-400">({Math.max(0, maxHp - damage)}/{maxHp})</span>
                    </div>
                    {token.conditions && token.conditions.length > 0 && (
                      <div className="flex gap-1 mt-0.5">
                        {token.conditions.map((c) => (
                          <span
                            key={c}
                            className="px-1 py-0.2 rounded bg-purple-950/90 border border-purple-400/50 text-[9px] text-purple-200 uppercase"
                          >
                            {c === 'stunned' ? 'Étourdi' : c === 'sundered' ? 'Fracassé' : 'Renforcé'}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }

              // Interaction or Terrain token — proportional 2D shapes matching Battle Map case sizes!
              const tid = token.templateId.toLowerCase();
              const rot = token.rotation ?? 0;
              const isBorderLine = tid === 'wall' || tid === 'stream'; // 100% x 10% of battle case (200 x 26px)
              const isRectProp = tid === 'log' || tid === 'elevation' || tid === 'table' || tid === 'barrel'; // 50% x 20% (102 x 42px)
              const isRoundLarge =
                tid === 'rubble' ||
                tid === 'web' ||
                tid === 'mist' ||
                tid === 'bush' ||
                tid === 'pit' ||
                tid === 'fire' ||
                tid === 'boulder' ||
                tid === 'statue'; // 50% of battle case (98 x 98px)
              const isDifficult = tid === 'difficult';

              const shapeW = isBorderLine ? 200 : isRectProp ? 104 : isRoundLarge ? 96 : isDifficult ? 74 : 46;
              const shapeH = isBorderLine ? 26 : isRectProp ? 42 : isRoundLarge ? 96 : isDifficult ? 74 : 46;
              const tokImg =
                INTERACTION_TOKENS.find((t) => t.id === tid)?.image ||
                TERRAIN_TOKENS.find((t) => t.id === tid)?.image;

              return (
                <div
                  key={token.uid}
                  onPointerDown={(e) => handleTokenPointerDown(e, token)}
                  style={{ left: token.x, top: token.y, transform: 'translate(-50%, -50%)' }}
                  className={`absolute ${
                    tid === 'search' || tid === 'threat'
                      ? 'z-40'
                      : isBorderLine
                      ? 'z-30'
                      : 'z-20'
                  } cursor-grab active:cursor-grabbing flex flex-col items-center`}
                >
                  <div
                    style={{
                      width: shapeW,
                      height: shapeH,
                      transform: `rotate(${rot}deg)`,
                    }}
                    className={`relative flex items-center justify-center transition-shadow ${
                      tokImg
                        ? isSelected
                          ? 'ring-3 ring-amber-400/90 rounded-lg drop-shadow-[0_0_10px_rgba(245,185,66,0.7)]'
                          : 'drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)]'
                        : `${isBorderLine || isRectProp ? 'rounded-md' : 'rounded-full'} border-2 shadow-xl ${
                            isSelected ? 'border-amber-300 ring-4 ring-amber-400/45' : 'border-black/60'
                          }`
                    }`}
                  >
                    {tokImg ? (
                      <img
                        src={tokImg}
                        alt={token.label}
                        draggable={false}
                        className="w-full h-full object-fill pointer-events-none select-none"
                      />
                    ) : (
                      <span className="drop-shadow">{token.icon || '●'}</span>
                    )}
                  </div>
                  <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black/75 text-[9px] text-stone-200 whitespace-nowrap pointer-events-none">
                    {token.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* Top-Center 2D Placement Batch Validation Banner */}
        {!is3D && pendingPlacementUids.length > 0 && (
          <div className="absolute top-[96px] sm:top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-emerald-950/95 border border-emerald-400/60 shadow-2xl text-xs text-emerald-50 whitespace-nowrap">
            <span className="font-semibold hidden sm:inline">
              Placement vue du dessus ({pendingPlacementUids.length} élément
              {pendingPlacementUids.length > 1 ? 's' : ''})
            </span>
            <span className="text-emerald-200/80 hidden md:inline">
              • Déplacez, pivotez ou cliquez un autre élément pour grouper
            </span>
            <button
              onClick={confirmTilePlacement}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs shadow-md transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Valider {returnTo3DAfterPlacement ? '& retour 3D' : ''}
            </button>
          </div>
        )}

        {/* Bottom Floating Selection Inspector (works in BOTH 2D & 3D!) */}
        {selectedTile && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 parchment-panel gold-border-glow rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 shadow-2xl max-w-[95%]">
            {pendingPlacementUids.length > 0 && (
              <>
                <button
                  onClick={confirmTilePlacement}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs shadow-lg transition cursor-pointer"
                  title="Valider le placement et repasser en 3D (Entrée)"
                >
                  <Check className="w-3.5 h-3.5" />
                  Valider
                  {pendingPlacementUids.length > 1 ? ` (${pendingPlacementUids.length})` : ''}
                </button>
                <div className="w-px h-5 bg-stone-700" />
              </>
            )}
            <span className="font-display font-bold text-sm text-amber-200">
              Tuile {selectedTile.code}
              {selectedTile.side}
            </span>
            <span className="text-xs font-mono text-stone-400">{selectedTile.rotation}°</span>
            {is3D && (
              <>
                <div className="w-px h-5 bg-stone-700" />
                <button
                  onClick={() => {
                    const dims = getTileWorldDimensions(selectedTile.code, selectedTile.side);
                    enter2DPlacementMode(
                      selectedTile.gridX * CELL_SIZE + (dims ? dims.width / 2 : CELL_SIZE),
                      selectedTile.gridY * CELL_SIZE + (dims ? dims.height / 2 : CELL_SIZE),
                      selectedTile.uid
                    );
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-600/30 hover:bg-amber-600/50 border border-amber-400/50 text-amber-100 text-xs font-semibold transition cursor-pointer"
                  title="Passer en vue du dessus 2D pour déplacer et aimanter la tuile"
                >
                  Déplacer (2D)
                </button>
              </>
            )}
            <div className="w-px h-5 bg-stone-700" />
            <div className="flex items-center gap-1">
              <button
                onClick={() => rotateTile(selectedTile.uid, -60)}
                className="px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-amber-600/30 text-xs text-stone-100 transition"
                title="Pivoter -60° (Shift+R)"
              >
                -60°
              </button>
              <button
                onClick={() => rotateTile(selectedTile.uid, -5)}
                className="px-1.5 py-1.5 rounded-lg bg-stone-800/80 hover:bg-stone-700 text-[11px] text-stone-300 transition"
                title="Ajuster -5°"
              >
                -5°
              </button>
              <button
                onClick={() => rotateTile(selectedTile.uid, -1)}
                className="px-1.5 py-1.5 rounded-lg bg-stone-800/80 hover:bg-stone-700 text-[11px] text-stone-300 transition"
                title="Ajuster -1°"
              >
                -1°
              </button>
              <button
                onClick={() => rotateTile(selectedTile.uid, 1)}
                className="px-1.5 py-1.5 rounded-lg bg-stone-800/80 hover:bg-stone-700 text-[11px] text-stone-300 transition"
                title="Ajuster +1°"
              >
                +1°
              </button>
              <button
                onClick={() => rotateTile(selectedTile.uid, 5)}
                className="px-1.5 py-1.5 rounded-lg bg-stone-800/80 hover:bg-stone-700 text-[11px] text-stone-300 transition"
                title="Ajuster +5°"
              >
                +5°
              </button>
              <button
                onClick={() => rotateTile(selectedTile.uid, 60)}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-amber-600/30 text-xs text-stone-100 transition"
                title="Pivoter +60° (R)"
              >
                <RotateCw className="w-3.5 h-3.5" />
                +60°
              </button>
            </div>
            <button
              onClick={() => flipTile(selectedTile.uid)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-amber-600/30 text-xs text-stone-100 transition"
              title="Retourner A/B (F)"
            >
              <FlipHorizontal className="w-3.5 h-3.5" />
              Face {selectedTile.side === 'A' ? 'B' : 'A'}
            </button>
            <button
              onClick={() => toggleTileExplored(selectedTile.uid)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs transition ${
                selectedTile.explored === false
                  ? 'bg-stone-700/80 text-stone-200 border border-stone-500/60'
                  : 'bg-emerald-950/60 text-emerald-200 border border-emerald-500/40'
              }`}
              title="Basculer Tuile Découverte / Brouillard (non explorée)"
            >
              {selectedTile.explored === false ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {selectedTile.explored === false ? 'Brouillard' : 'Découverte'}
            </button>
            {(() => {
              const selKey = `${selectedTile.code}${selectedTile.side}`.toUpperCase();
              const isDark =
                selectedTile.darkness ?? Boolean(SPECIAL_TILES_MANIFEST[selKey]?.defaultDarkness);
              return (
                <button
                  onClick={() => toggleTileDarkness(selectedTile.uid)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                    isDark
                      ? 'bg-purple-950/85 text-purple-200 border border-purple-400/60 shadow-[0_0_12px_rgba(168,85,247,0.35)]'
                      : 'bg-stone-800/90 text-stone-300 border border-stone-700 hover:border-purple-500/50'
                  }`}
                  title="Activer / retirer l'effet Ténèbres sur cette tuile"
                >
                  <Moon className={`w-3.5 h-3.5 ${isDark ? 'text-purple-300' : 'text-stone-400'}`} />
                  <span>Ténèbres</span>
                </button>
              );
            })()}
            <button
              onClick={() => toggleTileLock(selectedTile.uid)}
              className={`p-1.5 rounded-lg transition ${
                selectedTile.locked ? 'bg-amber-600/30 text-amber-200' : 'bg-stone-800 text-stone-300'
              }`}
              title="Verrouiller cette tuile"
            >
              {selectedTile.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => removeTile(selectedTile.uid)}
              className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-800/70 text-red-200 transition"
              title="Retirer du plateau (Suppr)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {selectedToken && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 parchment-panel gold-border-glow rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-center gap-2.5 shadow-2xl max-w-[92%]">
            {pendingPlacementUids.length > 0 && (
              <>
                <button
                  onClick={confirmTilePlacement}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs shadow-lg transition cursor-pointer"
                  title="Valider le placement et repasser en 3D (Entrée)"
                >
                  <Check className="w-3.5 h-3.5" />
                  Valider
                  {pendingPlacementUids.length > 1 ? ` (${pendingPlacementUids.length})` : ''}
                </button>
                <div className="w-px h-5 bg-stone-700" />
              </>
            )}
            <span className="font-display font-bold text-sm text-amber-200">{selectedToken.label}</span>

            {/* Move & Rotation controls — automatically switch to top-down 2D view when clicked from 3D! */}
            {selectedToken.category !== 'hero' && (
              <>
                <div className="w-px h-5 bg-stone-700" />
                <div className="flex items-center gap-1.5 text-xs">
                  {is3D && (
                    <button
                      onClick={() =>
                        enter2DPlacementMode(selectedToken.x, selectedToken.y, selectedToken.uid)
                      }
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600/30 hover:bg-amber-600/50 border border-amber-400/50 text-amber-100 font-semibold transition cursor-pointer"
                      title="Passer en vue du dessus 2D pour déplacer librement"
                    >
                      Déplacer (2D)
                    </button>
                  )}
                  <button
                    onClick={() => {
                      updateToken(selectedToken.uid, (t) => ({
                        ...t,
                        rotation: ((((t.rotation ?? 0) - 45) % 360) + 360) % 360,
                      }));
                      if (is3D) enter2DPlacementMode(selectedToken.x, selectedToken.y, selectedToken.uid);
                    }}
                    className="px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-amber-600/30 text-stone-200 cursor-pointer"
                    title="Pivoter -45°"
                  >
                    -45°
                  </button>
                  <button
                    onClick={() => {
                      updateToken(selectedToken.uid, (t) => ({
                        ...t,
                        rotation: (((t.rotation ?? 0) + 90) % 360 + 360) % 360,
                      }));
                      if (is3D) enter2DPlacementMode(selectedToken.x, selectedToken.y, selectedToken.uid);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-amber-600/30 text-stone-100 font-semibold cursor-pointer"
                    title="Pivoter +90° (aligner sur la ligne blanche)"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    +90°
                  </button>
                </div>
              </>
            )}

            {selectedToken.category === 'enemy' && (
              <>
                <div className="w-px h-5 bg-stone-700" />
                {/* Count */}
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-stone-400">Fig:</span>
                  <button
                    onClick={() =>
                      updateToken(selectedToken.uid, (t) => ({
                        ...t,
                        count: Math.max(1, (t.count ?? 1) - 1),
                      }))
                    }
                    className="p-1 rounded bg-stone-800 hover:bg-stone-700"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-bold text-stone-100 w-4 text-center">{selectedToken.count ?? 1}</span>
                  <button
                    onClick={() =>
                      updateToken(selectedToken.uid, (t) => ({
                        ...t,
                        count: Math.min(t.maxCount ?? 3, (t.count ?? 1) + 1),
                      }))
                    }
                    className="p-1 rounded bg-stone-800 hover:bg-stone-700"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                {/* Damage */}
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-red-300">Dégâts:</span>
                  <button
                    onClick={() =>
                      updateToken(selectedToken.uid, (t) => ({
                        ...t,
                        damage: Math.max(0, (t.damage ?? 0) - 1),
                      }))
                    }
                    className="p-1 rounded bg-stone-800 hover:bg-stone-700"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-bold text-red-300 min-w-[20px] text-center">
                    {selectedToken.damage ?? 0}
                  </span>
                  <button
                    onClick={() =>
                      updateToken(selectedToken.uid, (t) => ({
                        ...t,
                        damage: (t.damage ?? 0) + 1,
                      }))
                    }
                    className="p-1 rounded bg-red-900/60 hover:bg-red-800/70"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                {/* Elite toggle */}
                <button
                  onClick={() =>
                    updateToken(selectedToken.uid, (t) => ({ ...t, elite: !t.elite }))
                  }
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs border transition ${
                    selectedToken.elite
                      ? 'bg-amber-600/30 border-amber-400 text-amber-200'
                      : 'bg-stone-800 border-stone-700 text-stone-400'
                  }`}
                >
                  <Crown className="w-3 h-3" />
                  Élite
                </button>

                {/* Conditions */}
                <button
                  onClick={() => toggleCondition(selectedToken.uid, 'stunned')}
                  className={`px-2 py-1 rounded-lg text-[11px] border ${
                    selectedToken.conditions?.includes('stunned')
                      ? 'bg-purple-700/40 border-purple-400 text-purple-100'
                      : 'bg-stone-800 border-stone-700 text-stone-400'
                  }`}
                >
                  Étourdi
                </button>
                <button
                  onClick={() => toggleCondition(selectedToken.uid, 'sundered')}
                  className={`px-2 py-1 rounded-lg text-[11px] border ${
                    selectedToken.conditions?.includes('sundered')
                      ? 'bg-orange-700/40 border-orange-400 text-orange-100'
                      : 'bg-stone-800 border-stone-700 text-stone-400'
                  }`}
                >
                  Fracassé
                </button>
              </>
            )}

            <button
              onClick={() => removeToken(selectedToken.uid)}
              className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-800/70 text-red-200 transition cursor-pointer"
              title="Retirer du plateau (Suppr)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setSelectedTokenUid(null)}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-600/70 text-stone-200 text-xs font-semibold transition cursor-pointer"
              title="Désélectionner (pour cliquer sur une tuile)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
