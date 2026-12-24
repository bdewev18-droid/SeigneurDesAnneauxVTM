import { PlacedTile } from '../types/game';
import { BUILTIN_TILE_ASSETS } from '../data/tileAssetsManifest';

export const CELL_SIZE = 156;
export const WORLD_TILE_SCALE = 0.62;
const NORMALS_DEG = [90, 150, 210, 270, 330, 30];
const SNAP_RADIUS_WORLD = 38;

export interface WorldEdge {
  wx: number;
  wy: number;
  normalDeg: number;
}

export interface SnapResult {
  gridX: number;
  gridY: number;
  snapped: boolean;
  seam?: { x: number; y: number; angleDeg: number };
}

export function getTileWorldDimensions(code: string, side: 'A' | 'B'): { width: number; height: number } | null {
  const key = `${code}${side}`.toUpperCase();
  const asset = BUILTIN_TILE_ASSETS[key];
  if (!asset) return null;
  return {
    width: Math.round(asset.w * WORLD_TILE_SCALE),
    height: Math.round(asset.h * WORLD_TILE_SCALE),
  };
}

export function getTileWorldEdges(tile: PlacedTile, overrideGridX?: number, overrideGridY?: number): WorldEdge[] {
  const key = `${tile.code}${tile.side}`.toUpperCase();
  const asset = BUILTIN_TILE_ASSETS[key];
  if (!asset || !asset.edges || asset.edges.length === 0) return [];

  const gx = overrideGridX ?? tile.gridX;
  const gy = overrideGridY ?? tile.gridY;
  const w = asset.w * WORLD_TILE_SCALE;
  const h = asset.h * WORLD_TILE_SCALE;
  const cx = gx * CELL_SIZE + w / 2;
  const cy = gy * CELL_SIZE + h / 2;

  const rad = (tile.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return asset.edges.map(([mx, my, normalIdx]) => {
    const sx = mx * WORLD_TILE_SCALE;
    const sy = my * WORLD_TILE_SCALE;
    const rx = sx * cos - sy * sin;
    const ry = sx * sin + sy * cos;
    const normalDeg = (((NORMALS_DEG[normalIdx] ?? 0) + tile.rotation) % 360 + 360) % 360;
    return {
      wx: cx + rx,
      wy: cy + ry,
      normalDeg,
    };
  });
}

/**
 * Magnetically snaps a moving tile edge-to-edge against any nearby stationary tile
 * when two outward normals are opposite (~180° apart) and their edge midpoints are within SNAP_RADIUS_WORLD.
 */
export function computeMagneticEdgeSnap(
  movingTile: PlacedTile,
  candGridX: number,
  candGridY: number,
  allTiles: PlacedTile[]
): SnapResult {
  const movingEdges = getTileWorldEdges(movingTile, candGridX, candGridY);
  if (movingEdges.length === 0) {
    return { gridX: candGridX, gridY: candGridY, snapped: false };
  }

  let bestDist = SNAP_RADIUS_WORLD;
  let bestDx = 0;
  let bestDy = 0;
  let bestSeam: { x: number; y: number; angleDeg: number } | undefined;

  for (const other of allTiles) {
    if (other.uid === movingTile.uid) continue;
    const otherEdges = getTileWorldEdges(other);
    if (otherEdges.length === 0) continue;

    for (const e1 of movingEdges) {
      for (const e2 of otherEdges) {
        // Opposite normals: e1.normalDeg ≈ e2.normalDeg + 180°
        const diff = Math.abs((((e1.normalDeg - e2.normalDeg + 180) % 360) + 540) % 360 - 180);
        if (diff > 14) continue;

        const dx = e2.wx - e1.wx;
        const dy = e2.wy - e1.wy;
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          bestDx = dx;
          bestDy = dy;
          bestSeam = {
            x: e2.wx,
            y: e2.wy,
            angleDeg: (e2.normalDeg + 90) % 360,
          };
        }
      }
    }
  }

  if (bestSeam) {
    return {
      gridX: Number((candGridX + bestDx / CELL_SIZE).toFixed(4)),
      gridY: Number((candGridY + bestDy / CELL_SIZE).toFixed(4)),
      snapped: true,
      seam: bestSeam,
    };
  }

  return {
    gridX: Number(candGridX.toFixed(3)),
    gridY: Number(candGridY.toFixed(3)),
    snapped: false,
  };
}
