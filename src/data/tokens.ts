import { EnemyBannerId, EnemyTemplate } from '../types/game';

export interface EnemyBannerTemplate {
  id: EnemyBannerId;
  label: string;
  color: string;
  image: string;
}

export const ENEMY_BANNERS: EnemyBannerTemplate[] = [
  { id: 'fist', label: 'Poing (Gris)', color: '#9e9585', image: './assets/banners/banner_1.png' },
  { id: 'eye', label: 'Œil (Rouge)', color: '#c9382c', image: './assets/banners/banner_2.png' },
  { id: 'rune', label: 'Rune (Jaune)', color: '#d4a828', image: './assets/banners/banner_3.png' },
  { id: 'skull', label: 'Crâne (Violet)', color: '#8b4ca8', image: './assets/banners/banner_4.png' },
  { id: 'wolf', label: 'Loup (Marron)', color: '#8c5630', image: './assets/banners/banner_5.png' },
  { id: 'spire', label: 'Flamme (Noir)', color: '#52525b', image: './assets/banners/banner_6.png' },
  { id: 'horn', label: 'Démon (Orange)', color: '#d96b27', image: './assets/banners/banner_7.png' },
  { id: 'leaf', label: 'Flèche (Vert clair)', color: '#74a826', image: './assets/banners/banner_8.png' },
  { id: 'claw', label: 'Croissant (Pourpre)', color: '#a83279', image: './assets/banners/banner_9.png' },
  { id: 'thorn', label: 'Épine (Vert forêt)', color: '#2e8544', image: './assets/banners/banner_10.png' },
  { id: 'fang', label: 'Griffes (Bleu)', color: '#3366b8', image: './assets/banners/banner_11.png' },
];

export interface InteractionTokenTemplate {
  id: string;
  label: string;
  short: string;
  color: string;
  emoji: string;
  image?: string;
}

export const INTERACTION_TOKENS: InteractionTokenTemplate[] = [
  { id: 'search', label: 'Recherche', short: 'REC', color: '#4da3c4', emoji: '👁️', image: './assets/tokens/search.webp' },
  { id: 'threat', label: 'Menace', short: 'MEN', color: '#d93829', emoji: '💥', image: './assets/tokens/threat.webp' },
  { id: 'person_elf', label: 'Elfe (sans arc)', short: 'ELF', color: '#5fa876', emoji: '🧝', image: './assets/tokens/person_elf.webp' },
  { id: 'person_elf_bow', label: 'Elfe (avec arc)', short: 'ARC', color: '#3f8a58', emoji: '🏹', image: './assets/tokens/person_elf_bow.webp' },
  { id: 'person_hobbit', label: 'Hobbit', short: 'HOB', color: '#8f9e46', emoji: '🦶', image: './assets/tokens/person_hobbit.webp' },
  { id: 'person_man', label: 'Homme barbu', short: 'HOM', color: '#7a6348', emoji: '🧔', image: './assets/tokens/person_man.webp' },
];

export const TERRAIN_TOKENS: InteractionTokenTemplate[] = [
  // Terrains 50% de case combat (grands modèles 3D)
  { id: 'rubble', label: 'Décombres', short: 'DÉC', color: '#706356', emoji: '⛰️', image: './assets/tokens/rubble.webp' },
  { id: 'web', label: 'Toile d’Araignée', short: 'TOI', color: '#9994a8', emoji: '🕸️', image: './assets/tokens/web.webp' },
  { id: 'mist', label: 'Brume', short: 'BRU', color: '#d8d4c8', emoji: '🌫️', image: './assets/tokens/mist.webp' },
  { id: 'bush', label: 'Buisson', short: 'BUI', color: '#3b7346', emoji: '🌿', image: './assets/tokens/bush.webp' },
  { id: 'pit', label: 'Gouffre', short: 'GOU', color: '#2b2d38', emoji: '🕳️', image: './assets/tokens/pit.webp' },
  { id: 'fire', label: 'Foyer / Feu', short: 'FOY', color: '#e06924', emoji: '🔥', image: './assets/tokens/fire.webp' },
  { id: 'boulder', label: 'Rocher', short: 'ROC', color: '#8a8680', emoji: '🪨', image: './assets/tokens/boulder.webp' },
  { id: 'statue', label: 'Statue', short: 'STA', color: '#9c9586', emoji: '🗿', image: './assets/tokens/statue.webp' },
  { id: 'fountain', label: 'Fontaine / Puits', short: 'FON', color: '#9c835e', emoji: '⛲', image: './assets/tokens/fountain.webp' },
  { id: 'pond', label: 'Mare / Marais', short: 'MAR', color: '#3b5963', emoji: '💧', image: './assets/tokens/pond.webp' },
  { id: 'fortified', label: 'Fortifié', short: 'FOR', color: '#a8422b', emoji: '🏰', image: './assets/tokens/fortified.webp' },
  // Terrains rectangulaires 20% × 50% de case combat
  { id: 'log', label: 'Bûche', short: 'BÛC', color: '#755330', emoji: '🪵', image: './assets/tokens/log.webp' },
  { id: 'elevation', label: 'Élévation', short: 'ÉLÉ', color: '#7a6d56', emoji: '🗻', image: './assets/tokens/elevation.webp' },
  { id: 'table', label: 'Table', short: 'TAB', color: '#8c5d36', emoji: '🪑', image: './assets/tokens/table.webp' },
  { id: 'barrel', label: 'Tonneaux', short: 'TON', color: '#a36e3b', emoji: '🛢️', image: './assets/tokens/barrel.webp' },
  // Terrains bordure 100% × 10% (sur la ligne blanche entre 2 cases)
  { id: 'wall', label: 'Mur (jointure)', short: 'MUR', color: '#8a7f70', emoji: '🧱', image: './assets/tokens/wall.webp' },
  { id: 'stream', label: 'Rivière (jointure)', short: 'RIV', color: '#2b7ba8', emoji: '🌊', image: './assets/tokens/stream.webp' },
];

export const ENEMY_CATALOG: EnemyTemplate[] = [
  // Boîte de base
  { id: 'orc_scout', name: 'Orque Éclaireur', expansion: 'base', maxCount: 3, baseHp: 3, armor: 0, sorcery: 0, speed: 2, color: '#a83c32' },
  { id: 'orc_hunter', name: 'Orque Chasseur', expansion: 'base', maxCount: 3, baseHp: 5, armor: 1, sorcery: 0, speed: 2, color: '#b84435', image: './assets/enemies/orc_hunter.webp' },
  { id: 'orc_marauder', name: 'Orque Maraudeur', expansion: 'base', maxCount: 3, baseHp: 6, armor: 2, sorcery: 0, speed: 1, color: '#8c2b23', image: './assets/enemies/orc_marauder.webp' },
  { id: 'goblin_scout', name: 'Gobelin Éclaireur', expansion: 'base', maxCount: 3, baseHp: 3, armor: 0, sorcery: 0, speed: 3, color: '#6e8c3a', image: './assets/enemies/goblin_scout.webp' },
  { id: 'ruffian', name: 'Brigand / Bandit', expansion: 'base', maxCount: 3, baseHp: 4, armor: 1, sorcery: 0, speed: 2, color: '#8f6236', image: './assets/enemies/ruffian.webp' },
  { id: 'warg', name: 'Warg', expansion: 'base', maxCount: 3, baseHp: 5, armor: 0, sorcery: 0, speed: 3, color: '#6e5239', image: './assets/enemies/warg.webp' },
  { id: 'krok', name: 'Krok (Chef Warg)', expansion: 'villains_eriador', maxCount: 1, baseHp: 11, armor: 1, sorcery: 0, speed: 3, color: '#5c4028', isBoss: true, image: './assets/enemies/krok.webp' },
  { id: 'wight', name: 'Être des Galgals', expansion: 'base', maxCount: 2, baseHp: 6, armor: 0, sorcery: 2, speed: 1, color: '#4d6d85', image: './assets/enemies/wight.webp' },
  { id: 'hill_troll', name: 'Troll des Collines', expansion: 'base', maxCount: 1, baseHp: 12, armor: 2, sorcery: 0, speed: 1, color: '#5e6b4f', isBoss: true, image: './assets/enemies/hill_troll.webp' },
  { id: 'gulgotar', name: 'Gulgotar (Chef)', expansion: 'villains_eriador', maxCount: 1, baseHp: 14, armor: 2, sorcery: 0, speed: 2, color: '#9c2424', isBoss: true, image: './assets/enemies/gulgotar.webp' },
  { id: 'atirin', name: 'Atarin (Chef)', expansion: 'villains_eriador', maxCount: 1, baseHp: 11, armor: 1, sorcery: 2, speed: 2, color: '#5c3c85', isBoss: true, image: './assets/enemies/atirin.webp' },

  // Sombres Chemins & Habitants des Ténèbres
  { id: 'spider', name: 'Araignée', expansion: 'shadowed_paths', maxCount: 3, baseHp: 4, armor: 0, sorcery: 0, speed: 2, color: '#3d334d', image: './assets/enemies/spider.webp' },
  { id: 'giant_spider', name: 'Araignée Géante', expansion: 'shadowed_paths', maxCount: 3, baseHp: 5, armor: 0, sorcery: 1, speed: 2, color: '#4a3d5c', image: './assets/enemies/giant_spider.webp' },
  { id: 'orc_taskmaster', name: 'Orque Garde-Chiourme', expansion: 'shadowed_paths', maxCount: 3, baseHp: 6, armor: 1, sorcery: 1, speed: 2, color: '#9e382e', image: './assets/enemies/orc_taskmaster.webp' },
  { id: 'pit_goblin', name: 'Gobelin des Fosses', expansion: 'shadowed_paths', maxCount: 3, baseHp: 4, armor: 0, sorcery: 0, speed: 3, color: '#557534', image: './assets/enemies/pit_goblin.webp' },
  { id: 'shadowman', name: 'Homme de l’Ombre', expansion: 'shadowed_paths', maxCount: 2, baseHp: 7, armor: 1, sorcery: 2, speed: 2, color: '#3b374d', image: './assets/enemies/shadowman.webp' },
  { id: 'cave_troll', name: 'Troll des Cavernes', expansion: 'shadowed_paths', maxCount: 1, baseHp: 14, armor: 3, sorcery: 0, speed: 1, color: '#4f5e5c', isBoss: true, image: './assets/enemies/cave_troll.webp' },
  { id: 'nameless_thing', name: 'Chose Sans Nom', expansion: 'shadowed_paths', maxCount: 1, baseHp: 13, armor: 1, sorcery: 3, speed: 2, color: '#5a3a6e', isBoss: true, image: './assets/enemies/nameless_thing.webp' },
  { id: 'balrog', name: 'Fléau de Durin (Balrog)', expansion: 'shadowed_paths', maxCount: 1, baseHp: 22, armor: 3, sorcery: 3, speed: 2, color: '#d9481c', isBoss: true, image: './assets/enemies/balrog.webp' },
  { id: 'supplicant', name: 'Suppliant de Morgoth', expansion: 'dwellers_darkness', maxCount: 1, baseHp: 12, armor: 1, sorcery: 3, speed: 2, color: '#6b2a66', isBoss: true, image: './assets/enemies/supplicant.webp' },
  { id: 'ursa', name: 'Ursa (Chef)', expansion: 'dwellers_darkness', maxCount: 1, baseHp: 12, armor: 2, sorcery: 3, speed: 2, color: '#4d9c52', isBoss: true, image: './assets/enemies/ursa.webp' },
  { id: 'oli', name: 'Oli (Chef Troll)', expansion: 'dwellers_darkness', maxCount: 1, baseHp: 16, armor: 3, sorcery: 0, speed: 1, color: '#5b665c', isBoss: true, image: './assets/enemies/oli.webp' },

  // Guerre Ouverte & Fléaux des Terres Désolées
  { id: 'dunlending', name: 'Homme du Pays de Dun', expansion: 'spreading_war', maxCount: 3, baseHp: 5, armor: 1, sorcery: 0, speed: 2, color: '#8a4c2a' },
  { id: 'haradrim', name: 'Guerrier Haradrim', expansion: 'spreading_war', maxCount: 3, baseHp: 6, armor: 1, sorcery: 0, speed: 2, color: '#b53a2a', image: './assets/enemies/haradrim.webp' },
  { id: 'uruk_hai', name: 'Uruk-haï', expansion: 'spreading_war', maxCount: 3, baseHp: 7, armor: 2, sorcery: 0, speed: 2, color: '#6e2323', image: './assets/enemies/uruk_hai.webp' },
  { id: 'warg_rider', name: 'Chevaucheur de Warg', expansion: 'spreading_war', maxCount: 3, baseHp: 6, armor: 1, sorcery: 0, speed: 3, color: '#7a4b2b', image: './assets/enemies/warg_rider.webp' },
  { id: 'siege_tower', name: 'Engin / Bélier de Siège', expansion: 'spreading_war', maxCount: 1, baseHp: 15, armor: 3, sorcery: 0, speed: 1, color: '#5e4c3b', isBoss: true, image: './assets/enemies/siege_tower.webp' },
  { id: 'oliphant', name: 'Mûmakil / Oliphant', expansion: 'spreading_war', maxCount: 1, baseHp: 20, armor: 3, sorcery: 0, speed: 2, color: '#735942', isBoss: true, image: './assets/enemies/oliphant.webp' },
  { id: 'fell_beast_wild', name: 'Bête Ailée (Guerre Ouverte)', expansion: 'spreading_war', maxCount: 1, baseHp: 16, armor: 2, sorcery: 2, speed: 3, color: '#3b2e4a', isBoss: true, image: './assets/enemies/fell_beast_wild.webp' },
  { id: 'fell_beast', name: 'Ombre Ailée / Nazgûl', expansion: 'scourges_wastes', maxCount: 1, baseHp: 18, armor: 2, sorcery: 4, speed: 3, color: '#2b2236', isBoss: true, image: './assets/enemies/fell_beast.webp' },
  { id: 'mouth_sauron', name: 'Émissaire de l’Ombre', expansion: 'scourges_wastes', maxCount: 1, baseHp: 15, armor: 2, sorcery: 3, speed: 2, color: '#4f1e2e', isBoss: true },
  { id: 'eadris', name: 'Eadris (Chef)', expansion: 'scourges_wastes', maxCount: 1, baseHp: 12, armor: 2, sorcery: 1, speed: 2, color: '#7c2d3a', isBoss: true, image: './assets/enemies/eadris.webp' },
  { id: 'angon', name: 'Seigneur Angon (Chef)', expansion: 'scourges_wastes', maxCount: 1, baseHp: 14, armor: 3, sorcery: 1, speed: 2, color: '#3f2e3e', isBoss: true, image: './assets/enemies/angon.webp' },
];
