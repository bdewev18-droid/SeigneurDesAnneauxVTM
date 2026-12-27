import { CampaignId, HeroState, PlacedTile, PlacedToken } from '../types/game';
import { uid } from '../lib/gameFactory';

export const TOTAL_CHAPTERS = 12;

export interface ChapterPreset {
  campaignId: CampaignId;
  chapter: number;
  title?: string;
  startingMap: 'journey' | 'battle';
  /** World-px center (x, y) where the party heroes start in this chapter */
  heroSpawn: { x: number; y: number };
  tiles: Array<{
    code: string;
    side: 'A' | 'B';
    gridX: number;
    gridY: number;
    rotation: number;
    explored?: boolean;
  }>;
}

/**
 * Configurations de tuiles de départ officielles par histoire et par chapitre.
 * On place uniquement la ou les tuiles de départ fixes (les autres tuiles dépendent des extensions).
 */
export const CHAPTER_PRESETS: ChapterPreset[] = [
  {
    // Les Os d'Arnor — Chapitre 1 : tuile 302A seule, héros au milieu (zone 2)
    campaignId: 'bones_of_arnor',
    chapter: 1,
    startingMap: 'journey',
    heroSpawn: { x: 245, y: 192 },
    tiles: [{ code: '302', side: 'A', gridX: 0, gridY: 0, rotation: 0, explored: true }],
  },
  {
    // À la Poursuite de la Couronne de Braise — Chapitre 1 : 2 plateaux combat verts (Clairière) côte à côte,
    // héros dans la case en bas à gauche du plateau gauche.
    campaignId: 'hunt_ember_crown',
    chapter: 1,
    startingMap: 'battle',
    heroSpawn: { x: 98, y: 491 },
    tiles: [
      { code: 'C2', side: 'A', gridX: 0, gridY: 0, rotation: 0, explored: true },
      { code: 'C2', side: 'A', gridX: 3.7, gridY: 0, rotation: 0, explored: true },
    ],
  },
  {
    // Sombres Chemins — Chapitre 1 : tuile 402A seule, héros dans la zone la plus rocheuse (haut-gauche).
    campaignId: 'shadowed_paths',
    chapter: 1,
    startingMap: 'journey',
    heroSpawn: { x: 169, y: 147 },
    tiles: [{ code: '402', side: 'A', gridX: 0, gridY: 0, rotation: 0, explored: true }],
  },
  {
    // Guerre Ouverte — Chapitre 1 : 1 seul plateau combat face marron (Cour & Ruines),
    // héros dans la zone basse en bas à gauche.
    campaignId: 'spreading_war',
    chapter: 1,
    startingMap: 'battle',
    heroSpawn: { x: 98, y: 491 },
    tiles: [{ code: 'C2', side: 'B', gridX: 0, gridY: 0, rotation: 0, explored: true }],
  },
];

export function getChapterPreset(campaignId: CampaignId | undefined, chapter: number): ChapterPreset | undefined {
  if (!campaignId) return undefined;
  return CHAPTER_PRESETS.find((p) => p.campaignId === campaignId && p.chapter === chapter);
}

/** Places 1–5 hero tokens neatly clustered around the chapter starting zone */
export function buildStartingHeroTokens(
  party: HeroState[],
  spawn: { x: number; y: number }
): PlacedToken[] {
  const offsets: Array<[number, number]> = [
    [0, 0],
    [-30, 18],
    [30, 18],
    [-26, -24],
    [26, -24],
  ];
  return party.map((h, idx) => {
    const [dx, dy] = offsets[idx % offsets.length];
    return {
      uid: uid(),
      category: 'hero' as const,
      templateId: h.heroId,
      label: h.name,
      x: Math.round(spawn.x + dx),
      y: Math.round(spawn.y + dy),
      color: h.color,
      heroUid: h.uid,
    };
  });
}

export function buildChapterStartingTiles(campaignId: CampaignId | undefined, chapter: number): {
  activeMap: 'journey' | 'battle';
  journeyTiles: PlacedTile[];
  battleTiles: PlacedTile[];
  heroSpawn: { x: number; y: number };
} {
  const preset = getChapterPreset(campaignId, chapter);
  if (!preset) {
    return {
      activeMap: 'journey',
      journeyTiles: [],
      battleTiles: [
        { uid: uid(), code: 'C1', side: 'A', gridX: 0, gridY: 0, rotation: 0, explored: true, locked: true },
      ],
      heroSpawn: { x: 140, y: 140 },
    };
  }

  const mapped: PlacedTile[] = preset.tiles.map((t) => ({
    uid: uid(),
    code: t.code,
    side: t.side,
    gridX: t.gridX,
    gridY: t.gridY,
    rotation: t.rotation,
    explored: t.explored ?? true,
    locked: true,
  }));

  if (preset.startingMap === 'battle') {
    return {
      activeMap: 'battle',
      journeyTiles: [],
      battleTiles: mapped,
      heroSpawn: preset.heroSpawn,
    };
  }

  return {
    activeMap: 'journey',
    journeyTiles: mapped,
    battleTiles: [
      { uid: uid(), code: 'C1', side: 'A', gridX: 0, gridY: 0, rotation: 0, explored: true, locked: true },
    ],
    heroSpawn: preset.heroSpawn,
  };
}
