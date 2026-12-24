import {
  AfflictionCard,
  CampaignId,
  GameSession,
  HeroState,
  PlayMode,
  SkillCard,
} from '../types/game';
import {
  BASIC_SKILL_CARDS,
  DAMAGE_DECK_TEMPLATES,
  FEAR_DECK_TEMPLATES,
  getCampaignByIdOrName,
} from '../data/expansions';
import { getHeroTemplate, HERO_CATALOG } from '../data/heroes';
import { getRoleTemplate, ROLE_CATALOG } from '../data/roles';
import {
  LexiconSkillCard,
  OFFICIAL_DAMAGE_FEAR,
  OFFICIAL_SKILL_CARDS,
} from '../data/lexiconData';

const ROLE_LEXICON_OWNER: Record<string, string> = {
  captain: 'Captain',
  guardian: 'Guardian',
  hunter: 'Hunter',
  pathfinder: 'Pathfinder',
  burglar: 'Burglar',
  musician: 'Musician',
  herbalist: 'Herbalist',
  smith: 'Smith',
  delver: 'Delver',
  meddler: 'Meddler',
  traveller: 'Traveller',
  rider: 'Rider',
  beastfriend: 'Beast-Friend',
  shieldmaiden: 'Shieldmaiden',
  soldier: 'Soldier',
  guide: 'Guide',
  lorekeeper: 'Lorekeeper',
};

export function lexiconToSkillCard(lc: LexiconSkillCard): SkillCard {
  return {
    uid: uid(),
    templateId: lc.id,
    name: lc.nameFr || lc.nameEn,
    nameEn: lc.nameEn,
    nameFr: lc.nameFr || lc.nameEn,
    category: lc.category,
    symbol: lc.symbol,
    xpCost: lc.xpCost,
    cardNumber: lc.number || undefined,
    ownerLabel: lc.owner || undefined,
    trait: lc.traitFr || lc.traitEn || undefined,
    traitEn: lc.traitEn || undefined,
    traitFr: lc.traitFr || undefined,
    effect: lc.abilityFr || lc.abilityEn,
    effectEn: lc.abilityEn,
    effectFr: lc.abilityFr || lc.abilityEn,
  };
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createHeroState(heroId: string, roleId?: string): HeroState {
  const hero = getHeroTemplate(heroId) || HERO_CATALOG[0];
  const role = getRoleTemplate(roleId || hero.defaultRoleId) || ROLE_CATALOG[0];

  const cards: SkillCard[] = [];

  // 1. Official 6 Basic Skill Cards from Lexicon (fallback to BASIC_SKILL_CARDS)
  const officialBasic = OFFICIAL_SKILL_CARDS.filter((c) => c.category === 'basic').slice(0, 6);
  if (officialBasic.length >= 6) {
    for (const bc of officialBasic) cards.push(lexiconToSkillCard(bc));
  } else {
    for (const basic of BASIC_SKILL_CARDS) {
      for (let i = 0; i < basic.count; i++) {
        cards.push({
          uid: uid(),
          templateId: basic.id,
          name: basic.name,
          category: 'basic',
          symbol: basic.symbol,
          xpCost: 0,
          trait: basic.trait,
          effect: basic.effect,
        });
      }
    }
  }

  // 2. Official 5 Hero Skill Cards from Lexicon (fallback to hero.heroCards)
  const heroLexName = (hero.lexiconName || hero.name).toLowerCase();
  const officialHeroCards = OFFICIAL_SKILL_CARDS.filter(
    (c) => c.category === 'hero' && c.owner.toLowerCase() === heroLexName
  );
  if (officialHeroCards.length > 0) {
    for (const hc of officialHeroCards) cards.push({ ...lexiconToSkillCard(hc), heroId: hero.id });
  } else {
    for (const hc of hero.heroCards) {
      cards.push({
        uid: uid(),
        templateId: hc.id,
        name: hc.name,
        category: 'hero',
        symbol: hc.symbol,
        xpCost: 0,
        trait: hc.trait,
        effect: hc.effect,
        heroId: hero.id,
      });
    }
  }

  // 3. Official 3 Role Starting Cards (XP === 0) from Lexicon (fallback to role.startingCards)
  const roleLexOwner = (ROLE_LEXICON_OWNER[role.id] || role.name).toLowerCase();
  const officialRoleStart = OFFICIAL_SKILL_CARDS.filter(
    (c) => c.category === 'role' && c.owner.toLowerCase() === roleLexOwner && c.xpCost === 0
  );
  if (officialRoleStart.length > 0) {
    for (const rc of officialRoleStart) cards.push({ ...lexiconToSkillCard(rc), roleId: role.id });
  } else {
    for (const rc of role.startingCards) {
      cards.push({
        uid: uid(),
        templateId: rc.id,
        name: rc.name,
        category: 'role',
        symbol: rc.symbol,
        xpCost: rc.xpCost,
        trait: rc.trait,
        effect: rc.effect,
        roleId: role.id,
      });
    }
  }

  return {
    uid: uid(),
    heroId: hero.id,
    name: hero.name,
    roleId: role.id,
    color: hero.color,
    stats: { ...hero.stats },
    maxDamage: hero.maxDamage,
    maxFear: hero.maxFear,
    inspiration: 0,
    maxInspiration: hero.maxInspiration ?? 4,
    xp: 0,
    actionsRemaining: 2,
    deck: shuffle(cards),
    discard: [],
    prepared: [],
    activeTest: null,
    rallyState: null,
    damageCards: [],
    fearCards: [],
    equipment: [
      {
        uid: uid(),
        name: hero.startingWeapon,
        nameFr: hero.startingWeapon,
        nameEn: hero.startingWeapon,
        slot: 'weapon',
        tier: 1,
        effect: 'Arme de départ du héros.',
        effectFr: 'Arme de départ du héros.',
        effectEn: 'Hero starting weapon.',
        equipped: true,
      },
      {
        uid: uid(),
        name: hero.startingArmor,
        nameFr: hero.startingArmor,
        nameEn: hero.startingArmor,
        slot: 'armor',
        tier: 1,
        effect: 'Protection de départ du héros.',
        effectFr: 'Protection de départ du héros.',
        effectEn: 'Hero starting armor.',
        equipped: true,
      },
    ],
    notes: '',
  };
}

export function drawRandomAffliction(type: 'damage' | 'fear', faceUp = false): AfflictionCard {
  const officialPool = OFFICIAL_DAMAGE_FEAR.filter((c) => c.type === type);
  if (officialPool.length > 0) {
    const pick = officialPool[Math.floor(Math.random() * officialPool.length)];
    return {
      uid: uid(),
      type,
      name: pick.nameFr || pick.nameEn,
      nameEn: pick.nameEn,
      nameFr: pick.nameFr || pick.nameEn,
      faceUp,
      effect: pick.descriptionFr || pick.descriptionEn,
      effectEn: pick.descriptionEn,
      effectFr: pick.descriptionFr || pick.descriptionEn,
    };
  }
  const pool = type === 'damage' ? DAMAGE_DECK_TEMPLATES : FEAR_DECK_TEMPLATES;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return {
    uid: uid(),
    type,
    name: pick.name,
    faceUp,
    effect: pick.effect,
  };
}

export function createNewSession(
  name = 'Expédition en Eriador',
  campaignId: CampaignId = 'bones_of_arnor',
  mode: PlayMode = 'both',
  heroIds: string[] = ['aragorn', 'legolas']
): GameSession {
  const campaign = getCampaignByIdOrName(campaignId);
  const party = heroIds.map((id) => createHeroState(id));

  const heroTokens = party.map((h, idx) => ({
    uid: uid(),
    category: 'hero' as const,
    templateId: h.heroId,
    label: h.name,
    x: 90 + idx * 54,
    y: 90,
    color: h.color,
    heroUid: h.uid,
  }));

  return {
    id: uid(),
    name,
    campaignId: campaign.id,
    campaignName: campaign.name,
    chapter: 1,
    status: 'in_progress',
    historyNotes: '',
    mode,
    round: 1,
    phase: 'action',
    lore: 0,
    threat: 0,
    party,
    board: {
      activeMap: 'journey',
      journey: {
        tiles: [
          {
            uid: uid(),
            code: '100',
            side: 'A',
            gridX: 0,
            gridY: 0,
            rotation: 0,
            locked: false,
          },
        ],
        tokens: [
          ...heroTokens,
          {
            uid: uid(),
            category: 'interaction',
            templateId: 'explore',
            label: 'Exploration',
            x: 245,
            y: 90,
            color: '#d4a64a',
            icon: '🧭',
          },
        ],
      },
      battle: {
        tiles: [
          {
            uid: uid(),
            code: 'C1',
            side: 'A',
            gridX: 0,
            gridY: 0,
            rotation: 0,
            locked: true,
          },
        ],
        tokens: [],
      },
      snapToGrid: false,
      showGrid: false,
      lockAllTiles: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

const LOCAL_SESSIONS_KEY = 'vtm_local_sessions_v1';
const LOCAL_ACTIVE_ID_KEY = 'vtm_active_session_id_v1';

export function loadLocalSessions(): GameSession[] {
  try {
    const raw = localStorage.getItem(LOCAL_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalSessions(sessions: GameSession[]): void {
  try {
    localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // ignore quota errors
  }
}

export function loadActiveSessionId(): string | null {
  try {
    return localStorage.getItem(LOCAL_ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function saveActiveSessionId(id: string | null): void {
  try {
    if (id) localStorage.setItem(LOCAL_ACTIVE_ID_KEY, id);
    else localStorage.removeItem(LOCAL_ACTIVE_ID_KEY);
  } catch {
    // ignore
  }
}
