export type AppMode = 'home' | 'board' | 'deck' | 'both';
export type PlayMode = 'board' | 'deck' | 'both';

export type ExpansionId =
  | 'base'
  | 'shadowed_paths'
  | 'spreading_war'
  | 'villains_eriador'
  | 'dwellers_darkness'
  | 'scourges_wastes';

export type StatKey = 'might' | 'agility' | 'wisdom' | 'spirit' | 'wit';

export type CardSymbol = 'success' | 'fate' | 'none';

export type SkillCardCategory = 'basic' | 'hero' | 'role' | 'title' | 'weakness' | 'custom';

export interface SkillCard {
  uid: string;
  templateId: string;
  name: string;
  nameEn?: string;
  nameFr?: string;
  category: SkillCardCategory;
  symbol: CardSymbol;
  xpCost: number;
  cardNumber?: string;
  ownerLabel?: string;
  trait?: string;
  traitEn?: string;
  traitFr?: string;
  effect: string;
  effectEn?: string;
  effectFr?: string;
  preparedText?: string;
  roleId?: string;
  heroId?: string;
}

export interface EquipmentItem {
  uid: string;
  name: string;
  nameEn?: string;
  nameFr?: string;
  slot: 'weapon' | 'armor' | 'trinket' | 'mount';
  tier: number;
  traits?: string;
  effect: string;
  effectEn?: string;
  effectFr?: string;
  equipped: boolean;
}

export interface AfflictionCard {
  uid: string;
  type: 'damage' | 'fear';
  name: string;
  nameEn?: string;
  nameFr?: string;
  faceUp: boolean;
  effect: string;
  effectEn?: string;
  effectFr?: string;
}

export interface HeroTemplate {
  id: string;
  name: string;
  nameEn?: string;
  lexiconName?: string;
  portrait?: string;
  title: string;
  expansion: ExpansionId;
  color: string;
  stats: Record<StatKey, number>;
  maxDamage: number;
  maxFear: number;
  maxInspiration?: number;
  abilityName: string;
  abilityText: string;
  abilityTextEn?: string;
  defaultRoleId: string;
  startingWeapon: string;
  startingArmor: string;
  heroCards: Array<{
    id: string;
    name: string;
    symbol: CardSymbol;
    trait?: string;
    effect: string;
  }>;
}

export interface RoleTemplate {
  id: string;
  name: string;
  expansion: ExpansionId;
  description: string;
  startingCards: Array<{
    id: string;
    name: string;
    symbol: CardSymbol;
    xpCost: number;
    trait?: string;
    effect: string;
  }>;
  upgradeCards: Array<{
    id: string;
    name: string;
    symbol: CardSymbol;
    xpCost: number;
    trait?: string;
    effect: string;
  }>;
}

export interface ActiveTestState {
  stat: StatKey;
  modifier: number;
  revealedCards: SkillCard[];
  convertedFates: number;
  bonusSuccesses: number;
}

export interface RallyState {
  drawnCards: SkillCard[];
  maxPrepare: number;
  preparedCount: number;
}

export interface HeroState {
  uid: string;
  heroId: string;
  name: string;
  roleId: string;
  color: string;
  stats: Record<StatKey, number>;
  maxDamage: number;
  maxFear: number;
  inspiration: number;
  maxInspiration: number;
  xp: number;
  actionsRemaining: number;
  deck: SkillCard[];
  discard: SkillCard[];
  prepared: SkillCard[];
  activeTest: ActiveTestState | null;
  rallyState: RallyState | null;
  damageCards: AfflictionCard[];
  fearCards: AfflictionCard[];
  equipment: EquipmentItem[];
  notes: string;
}

export type TileBiome =
  | 'plains'
  | 'forest'
  | 'ruins'
  | 'river'
  | 'mountain'
  | 'cave'
  | 'settlement'
  | 'marsh'
  | 'battle_indoor'
  | 'battle_outdoor';

export interface TileTemplate {
  code: string; // e.g. '100', '201', 'B1'
  boardType: 'journey' | 'battle';
  expansion: ExpansionId;
  /** Grid cells occupied by this tile in [col, row] coordinates (0-indexed) */
  cells: Array<[number, number]>;
  sideA: {
    label: string;
    biome: TileBiome;
    features?: string[];
  };
  sideB: {
    label: string;
    biome: TileBiome;
    features?: string[];
  };
}

export interface TileZoneEffect {
  uid: string;
  kind: 'darkness' | 'difficult';
  /** Normalized 0..1 local tile coordinates (rotates automatically with the tile) */
  u: number;
  v: number;
}

export interface PlacedTile {
  uid: string;
  code: string;
  side: 'A' | 'B';
  gridX: number;
  gridY: number;
  rotation: number;
  locked?: boolean;
  explored?: boolean;
  darkness?: boolean;
  difficultTerrain?: boolean;
  /** Per-zone Darkness & Difficult Terrain markers (replaces whole-tile tinting) */
  zoneEffects?: TileZoneEffect[];
  zIndex?: number;
}

export type TokenCategory = 'interaction' | 'terrain' | 'hero' | 'enemy';

export type EnemyCondition = 'stunned' | 'sundered' | 'empowered';
export type EnemyBannerId =
  | 'fist'
  | 'eye'
  | 'rune'
  | 'skull'
  | 'wolf'
  | 'spire'
  | 'horn'
  | 'leaf'
  | 'claw'
  | 'thorn'
  | 'fang';

export interface EnemyTemplate {
  id: string;
  name: string;
  expansion: ExpansionId;
  maxCount: number;
  baseHp: number;
  armor: number;
  sorcery: number;
  speed: number;
  color: string;
  isBoss?: boolean;
  image?: string;
}

export interface PlacedToken {
  uid: string;
  category: TokenCategory;
  templateId: string;
  label: string;
  x: number; // world coordinates (px)
  y: number; // world coordinates (px)
  rotation?: number; // degrees for rectangular terrains (wall, river, table, barrels, log, elevation)
  color: string;
  icon?: string;
  /** Enemy specific fields */
  count?: number;
  maxCount?: number;
  damage?: number;
  maxHp?: number;
  elite?: boolean;
  conditions?: EnemyCondition[];
  /** Optional war-banner clipped onto an enemy group to distinguish identical units */
  banner?: EnemyBannerId;
  /** Hero link */
  heroUid?: string;
  /** General note */
  note?: string;
}

export interface BoardLayerState {
  tiles: PlacedTile[];
  tokens: PlacedToken[];
}

export interface BoardState {
  activeMap: 'journey' | 'battle';
  journey: BoardLayerState;
  battle: BoardLayerState;
  snapToGrid: boolean;
  showGrid: boolean;
  lockAllTiles: boolean;
}

export type TurnPhase = 'action' | 'shadow' | 'rally';

export type CampaignId =
  | 'bones_of_arnor'
  | 'hunt_ember_crown'
  | 'shadowed_paths'
  | 'haunting_dale'
  | 'spreading_war'
  | 'poison_promise';

export type CampaignStatus = 'in_progress' | 'completed' | 'archived';

export interface CampaignNoteEntry {
  id: string;
  scope: 'adventure' | 'chapter';
  chapter: number; // 1..12 when scope === 'chapter', 0 for 'adventure'
  title: string;
  content: string;
  pinned?: boolean;
  updatedAt: string;
}

export type RelationNodeRole = 'ally' | 'enemy' | 'neutral' | 'location' | 'clue';

export interface RelationGroup {
  id: string;
  name: string;
  color: string;
  scope: 'adventure' | 'chapter';
  chapter: number;
}

export interface RelationNode {
  id: string;
  name: string;
  subtitle?: string;
  role: RelationNodeRole;
  groupId?: string;
  scope: 'adventure' | 'chapter';
  chapter: number;
  x: number;
  y: number;
}

export interface RelationEdge {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  color?: string;
}

export interface RelationGraphState {
  groups: RelationGroup[];
  nodes: RelationNode[];
  edges: RelationEdge[];
}

export interface GameSession {
  id: string;
  name: string;
  campaignId?: CampaignId;
  campaignName: string;
  chapter?: number;
  status?: CampaignStatus;
  historyNotes?: string;
  notesEntries?: CampaignNoteEntry[];
  relationGraph?: RelationGraphState;
  mode: PlayMode;
  round: number;
  phase: TurnPhase;
  lore: number;
  threat: number;
  party: HeroState[];
  board: BoardState;
  updatedAt: string;
  /** Per-section timestamps for conflict-free live multi-browser sync */
  sectionUpdatedAt?: {
    board?: string;
    notes?: string;
    relations?: string;
    meta?: string;
  };
}

export interface CustomTileAsset {
  key: string; // e.g. '201A'
  dataUrl: string;
  scale?: number;
  offsetX?: number;
  offsetY?: number;
}
