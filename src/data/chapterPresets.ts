import { CampaignId, PlacedTile } from '../types/game';
import { uid } from '../lib/gameFactory';

export const TOTAL_CHAPTERS = 12;

export interface ChapterPreset {
  campaignId: CampaignId;
  chapter: number;
  title?: string;
  startingMap: 'journey' | 'battle';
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
 * Configurations de tuiles de départ par histoire et par chapitre.
 * À enrichir au fur et à mesure avec les dispositions de départ exactes de chaque chapitre.
 */
export const CHAPTER_PRESETS: ChapterPreset[] = [
  {
    campaignId: 'bones_of_arnor',
    chapter: 1,
    startingMap: 'journey',
    tiles: [{ code: '100', side: 'A', gridX: 0, gridY: 0, rotation: 0, explored: true }],
  },
];

export function getChapterPreset(campaignId: CampaignId | undefined, chapter: number): ChapterPreset | undefined {
  if (!campaignId) return undefined;
  return CHAPTER_PRESETS.find((p) => p.campaignId === campaignId && p.chapter === chapter);
}

export function buildChapterStartingTiles(campaignId: CampaignId | undefined, chapter: number): {
  activeMap: 'journey' | 'battle';
  journeyTiles: PlacedTile[];
  battleTiles: PlacedTile[];
} {
  const preset = getChapterPreset(campaignId, chapter);
  if (!preset) {
    return {
      activeMap: 'journey',
      journeyTiles: [],
      battleTiles: [
        { uid: uid(), code: 'C1', side: 'A', gridX: 0, gridY: 0, rotation: 0, locked: true },
      ],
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
    locked: false,
  }));

  if (preset.startingMap === 'battle') {
    return {
      activeMap: 'battle',
      journeyTiles: [],
      battleTiles: mapped,
    };
  }

  return {
    activeMap: 'journey',
    journeyTiles: mapped,
    battleTiles: [
      { uid: uid(), code: 'C1', side: 'A', gridX: 0, gridY: 0, rotation: 0, locked: true },
    ],
  };
}
