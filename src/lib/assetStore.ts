import { CustomTileAsset } from '../types/game';

const DB_NAME = 'vtm_custom_assets_db';
const STORE_NAME = 'tile_assets';
const DB_VERSION = 1;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllTileAssets(): Promise<Record<string, CustomTileAsset>> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const map: Record<string, CustomTileAsset> = {};
        for (const item of req.result as CustomTileAsset[]) {
          map[item.key.toUpperCase()] = item;
        }
        resolve(map);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

export async function saveTileAsset(asset: CustomTileAsset): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ ...asset, key: asset.key.toUpperCase() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteTileAsset(key: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key.toUpperCase());
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Extract tile key like "201A", "100B", "C1A" from a filename such as "tile_201a.png" or "201A.webp"
 */
export function inferTileKeyFromFilename(filename: string): string | null {
  const base = filename.replace(/\.[^.]+$/, '').toUpperCase();
  const match = base.match(/(C?[1-5]\d{0,2}[AB])/);
  if (match) return match[1];
  const simple = base.match(/(\d{3}[AB])/);
  return simple ? simple[1] : null;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
  });
}
