import { EnemyTemplate } from '../types/game';

export interface InteractionTokenTemplate {
  id: string;
  label: string;
  short: string;
  color: string;
  emoji: string;
}

export const INTERACTION_TOKENS: InteractionTokenTemplate[] = [
  { id: 'search', label: 'Recherche', short: 'REC', color: '#4da3c4', emoji: '👁️' },
  { id: 'threat', label: 'Menace', short: 'MEN', color: '#d93829', emoji: '💥' },
  { id: 'person_elf', label: 'Elfe (sans arc)', short: 'ELF', color: '#5fa876', emoji: '🧝' },
  { id: 'person_elf_bow', label: 'Elfe (avec arc)', short: 'ARC', color: '#3f8a58', emoji: '🏹' },
  { id: 'person_hobbit', label: 'Hobbit', short: 'HOB', color: '#8f9e46', emoji: '🦶' },
  { id: 'person_man', label: 'Homme barbu', short: 'HOM', color: '#7a6348', emoji: '🧔' },
  { id: 'difficult', label: 'Sol accidenté', short: 'ACC', color: '#d49a38', emoji: '⚠️' },
  { id: 'explore', label: 'Découverte', short: 'DÉC', color: '#829c46', emoji: '🧭' },
];

export const TERRAIN_TOKENS: InteractionTokenTemplate[] = [
  // Terrains 50% de case combat (grands modèles 3D)
  { id: 'rubble', label: 'Décombres', short: 'DÉC', color: '#706356', emoji: '⛰️' },
  { id: 'web', label: 'Toile d’Araignée', short: 'TOI', color: '#9994a8', emoji: '🕸️' },
  { id: 'mist', label: 'Brume', short: 'BRU', color: '#d8d4c8', emoji: '🌫️' },
  { id: 'bush', label: 'Buisson', short: 'BUI', color: '#3b7346', emoji: '🌿' },
  { id: 'pit', label: 'Gouffre', short: 'GOU', color: '#2b2d38', emoji: '🕳️' },
  { id: 'fire', label: 'Foyer / Feu', short: 'FOY', color: '#e06924', emoji: '🔥' },
  { id: 'boulder', label: 'Rocher', short: 'ROC', color: '#8a8680', emoji: '🪨' },
  { id: 'statue', label: 'Statue', short: 'STA', color: '#9c9586', emoji: '🗿' },
  // Terrains rectangulaires 20% × 50% de case combat
  { id: 'log', label: 'Bûche', short: 'BÛC', color: '#755330', emoji: '🪵' },
  { id: 'elevation', label: 'Élévation', short: 'ÉLÉ', color: '#7a6d56', emoji: '🗻' },
  { id: 'table', label: 'Table', short: 'TAB', color: '#8c5d36', emoji: '🪑' },
  { id: 'barrel', label: 'Tonneaux', short: 'TON', color: '#a36e3b', emoji: '🛢️' },
  // Terrains bordure 100% × 10% (sur la ligne blanche entre 2 cases)
  { id: 'wall', label: 'Mur (jointure)', short: 'MUR', color: '#8a7f70', emoji: '🧱' },
  { id: 'stream', label: 'Rivière (jointure)', short: 'RIV', color: '#2b7ba8', emoji: '🌊' },
];

export const ENEMY_CATALOG: EnemyTemplate[] = [
  // Boîte de base
  { id: 'orc_scout', name: 'Orque Éclaireur', expansion: 'base', maxCount: 3, baseHp: 3, armor: 0, sorcery: 0, speed: 2, color: '#a83c32' },
  { id: 'orc_hunter', name: 'Orque Chasseur', expansion: 'base', maxCount: 3, baseHp: 5, armor: 1, sorcery: 0, speed: 2, color: '#b84435' },
  { id: 'orc_marauder', name: 'Orque Maraudeur', expansion: 'base', maxCount: 3, baseHp: 6, armor: 2, sorcery: 0, speed: 1, color: '#8c2b23' },
  { id: 'goblin_scout', name: 'Gobelin Éclaireur', expansion: 'base', maxCount: 3, baseHp: 3, armor: 0, sorcery: 0, speed: 3, color: '#6e8c3a' },
  { id: 'ruffian', name: 'Brigand / Bandit', expansion: 'base', maxCount: 3, baseHp: 4, armor: 1, sorcery: 0, speed: 2, color: '#8f6236' },
  { id: 'warg', name: 'Warg', expansion: 'base', maxCount: 3, baseHp: 5, armor: 0, sorcery: 0, speed: 3, color: '#6e5239' },
  { id: 'wight', name: 'Être des Galgals', expansion: 'base', maxCount: 2, baseHp: 6, armor: 0, sorcery: 2, speed: 1, color: '#4d6d85' },
  { id: 'hill_troll', name: 'Troll des Collines', expansion: 'base', maxCount: 1, baseHp: 12, armor: 2, sorcery: 0, speed: 1, color: '#5e6b4f', isBoss: true },
  { id: 'gulgotar', name: 'Gulgotar (Chef)', expansion: 'villains_eriador', maxCount: 1, baseHp: 14, armor: 2, sorcery: 0, speed: 2, color: '#9c2424', isBoss: true },
  { id: 'atirin', name: 'Atarin (Chef)', expansion: 'villains_eriador', maxCount: 1, baseHp: 11, armor: 1, sorcery: 2, speed: 2, color: '#5c3c85', isBoss: true },

  // Sombres Chemins & Habitants des Ténèbres
  { id: 'giant_spider', name: 'Araignée Géante', expansion: 'shadowed_paths', maxCount: 3, baseHp: 5, armor: 0, sorcery: 1, speed: 2, color: '#4a3d5c' },
  { id: 'orc_taskmaster', name: 'Orque Garde-Chiourme', expansion: 'shadowed_paths', maxCount: 3, baseHp: 6, armor: 1, sorcery: 1, speed: 2, color: '#9e382e' },
  { id: 'pit_goblin', name: 'Gobelin des Fosses', expansion: 'shadowed_paths', maxCount: 3, baseHp: 4, armor: 0, sorcery: 0, speed: 3, color: '#557534' },
  { id: 'shadowman', name: 'Homme de l’Ombre', expansion: 'shadowed_paths', maxCount: 2, baseHp: 7, armor: 1, sorcery: 2, speed: 2, color: '#3b374d' },
  { id: 'cave_troll', name: 'Troll des Cavernes', expansion: 'shadowed_paths', maxCount: 1, baseHp: 14, armor: 3, sorcery: 0, speed: 1, color: '#4f5e5c', isBoss: true },
  { id: 'nameless_thing', name: 'Chose Sans Nom', expansion: 'shadowed_paths', maxCount: 1, baseHp: 13, armor: 1, sorcery: 3, speed: 2, color: '#5a3a6e', isBoss: true },
  { id: 'balrog', name: 'Fléau de Durin (Balrog)', expansion: 'shadowed_paths', maxCount: 1, baseHp: 22, armor: 3, sorcery: 3, speed: 2, color: '#d9481c', isBoss: true },
  { id: 'supplicant', name: 'Suppliant de Morgoth', expansion: 'dwellers_darkness', maxCount: 1, baseHp: 12, armor: 1, sorcery: 3, speed: 2, color: '#6b2a66', isBoss: true },

  // Guerre Ouverte & Fléaux des Terres Désolées
  { id: 'dunlending', name: 'Homme du Pays de Dun', expansion: 'spreading_war', maxCount: 3, baseHp: 5, armor: 1, sorcery: 0, speed: 2, color: '#8a4c2a' },
  { id: 'haradrim', name: 'Guerrier Haradrim', expansion: 'spreading_war', maxCount: 3, baseHp: 6, armor: 1, sorcery: 0, speed: 2, color: '#b53a2a' },
  { id: 'uruk_hai', name: 'Uruk-haï', expansion: 'spreading_war', maxCount: 3, baseHp: 7, armor: 2, sorcery: 0, speed: 2, color: '#6e2323' },
  { id: 'warg_rider', name: 'Chevaucheur de Warg', expansion: 'spreading_war', maxCount: 3, baseHp: 6, armor: 1, sorcery: 0, speed: 3, color: '#7a4b2b' },
  { id: 'siege_tower', name: 'Engin / Bélier de Siège', expansion: 'spreading_war', maxCount: 1, baseHp: 15, armor: 3, sorcery: 0, speed: 1, color: '#5e4c3b', isBoss: true },
  { id: 'oliphant', name: 'Mûmakil / Oliphant', expansion: 'spreading_war', maxCount: 1, baseHp: 20, armor: 3, sorcery: 0, speed: 2, color: '#735942', isBoss: true },
  { id: 'fell_beast', name: 'Ombre Ailée / Nazgûl', expansion: 'spreading_war', maxCount: 1, baseHp: 18, armor: 2, sorcery: 4, speed: 3, color: '#2b2236', isBoss: true },
  { id: 'mouth_sauron', name: 'Émissaire de l’Ombre', expansion: 'scourges_wastes', maxCount: 1, baseHp: 15, armor: 2, sorcery: 3, speed: 2, color: '#4f1e2e', isBoss: true },
];
