import { TileBiome, TileTemplate } from '../types/game';

export const BIOME_STYLES: Record<
  TileBiome,
  { fill: string; stroke: string; pattern: string; accent: string; label: string }
> = {
  plains: { fill: '#2c3d28', stroke: '#5d7a4f', pattern: '#3b5134', accent: '#9cc47e', label: 'Plaines' },
  forest: { fill: '#1b3123', stroke: '#3c6b4b', pattern: '#244230', accent: '#6fb382', label: 'Forêt' },
  ruins: { fill: '#33312c', stroke: '#7a7262', pattern: '#454139', accent: '#c4b496', label: 'Ruines' },
  river: { fill: '#1f3640', stroke: '#4a7c91', pattern: '#284754', accent: '#7ec4db', label: 'Rivière' },
  mountain: { fill: '#35312e', stroke: '#7d6e60', pattern: '#47403b', accent: '#bfa58e', label: 'Montagne' },
  cave: { fill: '#211f26', stroke: '#5d5470', pattern: '#2d2a36', accent: '#9e8ec2', label: 'Caverne' },
  settlement: { fill: '#3d3324', stroke: '#9c7c49', pattern: '#524430', accent: '#e3bd78', label: 'Bourg / Camp' },
  marsh: { fill: '#243026', stroke: '#546b50', pattern: '#304032', accent: '#8db382', label: 'Marais' },
  battle_indoor: { fill: '#2b2623', stroke: '#8c7456', pattern: '#3a322d', accent: '#d9b88c', label: 'Combat (Intérieur)' },
  battle_outdoor: { fill: '#253224', stroke: '#6c8759', pattern: '#31422e', accent: '#b4d197', label: 'Combat (Extérieur)' },
};

/**
 * Catalogue complet des tuiles de Voyage (Base 100-400, Sombres Chemins, Guerre Ouverte)
 * et des plateaux de Combat (C1-C4).
 * Les formes polyminos (cells) permettent un emboîtement précis sur la grille avec rotation 90°.
 */
export const TILE_CATALOG: TileTemplate[] = [
  // === BOÎTE DE BASE (100 - 400) ===
  {
    code: '100',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0]],
    sideA: { label: 'Sentier de l’Eriador', biome: 'plains', features: ['Chemin', 'Prairie'] },
    sideB: { label: 'Clairière Sombre', biome: 'forest', features: ['Arbres', 'Buissons'] },
  },
  {
    code: '101',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0]],
    sideA: { label: 'Gué du Ruisseau', biome: 'river', features: ['Rivière', 'Gué'] },
    sideB: { label: 'Ruines d’Arnor', biome: 'ruins', features: ['Muret', 'Pierres'] },
  },
  {
    code: '200',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [0, 1]],
    sideA: { label: 'Carrefour des Collines', biome: 'plains', features: ['Croisement', 'Colline'] },
    sideB: { label: 'Sous-bois Épais', biome: 'forest', features: ['Bois', 'Sentier'] },
  },
  {
    code: '201',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [1, 1]],
    sideA: { label: 'Pont de Pierre', biome: 'river', features: ['Pont', 'Berge'] },
    sideB: { label: 'Tour Effondrée', biome: 'ruins', features: ['Tour', 'Décombres'] },
  },
  {
    code: '202',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [2, 0]],
    sideA: { label: 'Route Royale', biome: 'plains', features: ['Route', 'Talus'] },
    sideB: { label: 'Ravine Boisée', biome: 'forest', features: ['Ravin', 'Fourré'] },
  },
  {
    code: '203',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [0, 1]],
    sideA: { label: 'Hameau Isolé', biome: 'settlement', features: ['Chaumière', 'Enclos'] },
    sideB: { label: 'Marécage Brumeux', biome: 'marsh', features: ['Tourbière', 'Brume'] },
  },
  {
    code: '204',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [1, 1]],
    sideA: { label: 'Crête Rocheuse', biome: 'mountain', features: ['Rochers', 'Pente'] },
    sideB: { label: 'Souterrain Ancien', biome: 'cave', features: ['Galerie', 'Pilier'] },
  },
  {
    code: '205',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [2, 0]],
    sideA: { label: 'Berge Sinueuse', biome: 'river', features: ['Courant', 'Roseaux'] },
    sideB: { label: 'Allée des Statues', biome: 'ruins', features: ['Statue', 'Pavés'] },
  },
  {
    code: '206',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [0, 1]],
    sideA: { label: 'Orée de la Forêt', biome: 'forest', features: ['Lisière', 'Souche'] },
    sideB: { label: 'Campement Abandonné', biome: 'settlement', features: ['Feu', 'Tente'] },
  },
  {
    code: '207',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [1, 1]],
    sideA: { label: 'Landes Venteuses', biome: 'plains', features: ['Bruyère', 'Rocher'] },
    sideB: { label: 'Caverne Humide', biome: 'cave', features: ['Stalactites', 'Fosse'] },
  },
  {
    code: '208',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [2, 0]],
    sideA: { label: 'Col des Hauts', biome: 'mountain', features: ['Défilé', 'Éboulis'] },
    sideB: { label: 'Bosquet Ancien', biome: 'forest', features: ['Chêne', 'Mousse'] },
  },
  {
    code: '209',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [0, 1]],
    sideA: { label: 'Place du Village', biome: 'settlement', features: ['Puits', 'Auberge'] },
    sideB: { label: 'Crypte Oubliée', biome: 'ruins', features: ['Tombeau', 'Arche'] },
  },
  {
    code: '300',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
    sideA: { label: 'Grande Clairière', biome: 'plains', features: ['Croisement', 'Prairie'] },
    sideB: { label: 'Bastion en Ruines', biome: 'ruins', features: ['Cour', 'Rempart'] },
  },
  {
    code: '301',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [2, 0], [1, 1]],
    sideA: { label: 'Confluence', biome: 'river', features: ['Rivière', 'Îlot'] },
    sideB: { label: 'Cœur de la Forêt', biome: 'forest', features: ['Futaie', 'Fourré'] },
  },
  {
    code: '302',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [1, 1], [2, 1]],
    sideA: { label: 'Sentier Escarpé', biome: 'mountain', features: ['Falaise', 'Corniche'] },
    sideB: { label: 'Fondrières', biome: 'marsh', features: ['Eau stagnante', 'Ponton'] },
  },
  {
    code: '303',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [2, 0], [0, 1]],
    sideA: { label: 'Ferme Fortifiée', biome: 'settlement', features: ['Grange', 'Palissade'] },
    sideB: { label: 'Salle Souterraine', biome: 'cave', features: ['Gouffre', 'Colonnes'] },
  },
  {
    code: '304',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
    sideA: { label: 'Tertres Funéraires', biome: 'ruins', features: ['Tertre', 'Menhir'] },
    sideB: { label: 'Vallon Verdoyant', biome: 'plains', features: ['Ruisseau', 'Colline'] },
  },
  {
    code: '305',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [2, 0], [2, 1]],
    sideA: { label: 'Bois Tordu', biome: 'forest', features: ['Racines', 'Sentier'] },
    sideB: { label: 'Gorge Profonde', biome: 'mountain', features: ['Paroi', 'Passage'] },
  },
  {
    code: '400',
    boardType: 'journey',
    expansion: 'base',
    cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]],
    sideA: { label: 'Citadelle d’Amon Sûl', biome: 'ruins', features: ['Sommet', 'Anneau de pierre'] },
    sideB: { label: 'Grand Bourg de Bree', biome: 'settlement', features: ['Place', 'Portail'] },
  },

  // === SOMBRES CHEMINS (Shadowed Paths - 102..404) ===
  {
    code: '102',
    boardType: 'journey',
    expansion: 'shadowed_paths',
    cells: [[0, 0], [1, 0]],
    sideA: { label: 'Sentier de Mirkwood', biome: 'forest', features: ['Toiles', 'Obscurité'] },
    sideB: { label: 'Couloir de la Moria', biome: 'cave', features: ['Dalles', 'Fissure'] },
  },
  {
    code: '210',
    boardType: 'journey',
    expansion: 'shadowed_paths',
    cells: [[0, 0], [1, 0], [0, 1]],
    sideA: { label: 'Nid d’Araignées', biome: 'forest', features: ['Cocons', 'Troncs'] },
    sideB: { label: 'Puits de Mine', biome: 'cave', features: ['Fosse', 'Échafaudage'] },
  },
  {
    code: '211',
    boardType: 'journey',
    expansion: 'shadowed_paths',
    cells: [[0, 0], [1, 0], [1, 1]],
    sideA: { label: 'Rivière Enchantée', biome: 'river', features: ['Eau noire', 'Barque'] },
    sideB: { label: 'Salle des Piliers', biome: 'cave', features: ['Colonnes', 'Escalier'] },
  },
  {
    code: '212',
    boardType: 'journey',
    expansion: 'shadowed_paths',
    cells: [[0, 0], [1, 0], [2, 0]],
    sideA: { label: 'Chemin des Elfes', biome: 'forest', features: ['Lanterne', 'Arche'] },
    sideB: { label: 'Pont de Khazad', biome: 'cave', features: ['Pont étroit', 'Abîme'] },
  },
  {
    code: '306',
    boardType: 'journey',
    expansion: 'shadowed_paths',
    cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
    sideA: { label: 'Clairière Corrompue', biome: 'marsh', features: ['Brume', 'Souches'] },
    sideB: { label: 'Forge Naine', biome: 'cave', features: ['Enclume', 'Fosse de feu'] },
  },
  {
    code: '307',
    boardType: 'journey',
    expansion: 'shadowed_paths',
    cells: [[0, 0], [1, 0], [2, 0], [1, 1]],
    sideA: { label: 'Avant-poste Sylvestre', biome: 'settlement', features: ['Plateforme', 'Échelle'] },
    sideB: { label: 'Tombeau de Balin', biome: 'ruins', features: ['Sarcophage', 'Puits'] },
  },
  {
    code: '401',
    boardType: 'journey',
    expansion: 'shadowed_paths',
    cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]],
    sideA: { label: 'Cœur de la Forêt Noire', biome: 'forest', features: ['Arbre géant', 'Ténèbres'] },
    sideB: { label: 'Grande Salle de la Moria', biome: 'cave', features: ['Colonnes', 'Gouffre'] },
  },

  // === GUERRE OUVERTE (Spreading War - 103..502) ===
  {
    code: '103',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0]],
    sideA: { label: 'Plaine du Rohan', biome: 'plains', features: ['Herbes hautes', 'Piste'] },
    sideB: { label: 'Rempart du Gondor', biome: 'ruins', features: ['Muraille', 'Créneaux'] },
  },
  {
    code: '213',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [0, 1]],
    sideA: { label: 'Gué de l’Isen', biome: 'river', features: ['Gué', 'Tranchée'] },
    sideB: { label: 'Campement de Guerre', biome: 'settlement', features: ['Tentes', 'Barricade'] },
  },
  {
    code: '214',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [1, 1]],
    sideA: { label: 'Collines d’Emyn Muil', biome: 'mountain', features: ['Escarpement', 'Faille'] },
    sideB: { label: 'Village Incendié', biome: 'settlement', features: ['Ruines', 'Brasier'] },
  },
  {
    code: '308',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
    sideA: { label: 'Steppe des Cavaliers', biome: 'plains', features: ['Plaine ouverte', 'Tertre'] },
    sideB: { label: 'Cour d’Osgiliath', biome: 'ruins', features: ['Dôme brisé', 'Quai'] },
  },
  {
    code: '309',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [2, 0], [0, 1]],
    sideA: { label: 'Marais des Morts', biome: 'marsh', features: ['Feux follets', 'Boue'] },
    sideB: { label: 'Forteresse Assiégée', biome: 'ruins', features: ['Porte', 'Tranchée'] },
  },
  {
    code: '402',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]],
    sideA: { label: 'Champ de Bataille', biome: 'plains', features: ['Tranchées', 'Bannières'] },
    sideB: { label: 'Cité en Ruines', biome: 'ruins', features: ['Place', 'Pont détruit'] },
  },
  {
    code: '500',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
    sideA: { label: 'Grand Fort de la Marche', biome: 'settlement', features: ['Palissade', 'Cour centrale'] },
    sideB: { label: 'Bastion de l’Ombre', biome: 'mountain', features: ['Faille', 'Tour noire'] },
  },

  {
    code: '215',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [0, 1]],
    sideA: { label: 'Tuile 215A — Route de Guerre', biome: 'plains', features: ['Plaine', 'Sentier'] },
    sideB: { label: 'Tuile 215B — Avant-poste', biome: 'ruins', features: ['Ruines', 'Guet'] },
  },
  {
    code: '216',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [1, 1]],
    sideA: { label: 'Tuile 216A — Vallée Boisée', biome: 'forest', features: ['Bois', 'Colline'] },
    sideB: { label: 'Tuile 216B — Passage Rocheux', biome: 'mountain', features: ['Rochers', 'Défilé'] },
  },
  {
    code: '217',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [2, 0]],
    sideA: { label: 'Tuile 217A — Berge du Fleuve', biome: 'river', features: ['Rivière', 'Berge'] },
    sideB: { label: 'Tuile 217B — Galerie Sombre', biome: 'cave', features: ['Caverne', 'Fissure'] },
  },
  {
    code: '218',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [0, 1]],
    sideA: { label: 'Tuile 218A — Terres Brûlées', biome: 'plains', features: ['Cendres', 'Piste'] },
    sideB: { label: 'Tuile 218B — Tour de Guet', biome: 'ruins', features: ['Tour', 'Rempart'] },
  },
  {
    code: '219',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [1, 1]],
    sideA: { label: 'Tuile 219A — Campement', biome: 'settlement', features: ['Tentes', 'Feu'] },
    sideB: { label: 'Tuile 219B — Marécage', biome: 'marsh', features: ['Brume', 'Tourbière'] },
  },
  {
    code: '220',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [2, 0]],
    sideA: { label: 'Tuile 220A — Plaine Ouverte', biome: 'plains', features: ['Plaine', 'Tertre'] },
    sideB: { label: 'Tuile 220B — Souterrain', biome: 'cave', features: ['Couloir', 'Pilier'] },
  },
  {
    code: '221',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [0, 1]],
    sideA: { label: 'Tuile 221A — Lisière Sombre', biome: 'forest', features: ['Arbres', 'Sentier'] },
    sideB: { label: 'Tuile 221B — Bastion', biome: 'ruins', features: ['Muraille', 'Cour'] },
  },
  {
    code: '310',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
    sideA: { label: 'Tuile 310A — Carrefour du Rohan', biome: 'plains', features: ['Carrefour', 'Colline'] },
    sideB: { label: 'Tuile 310B — Ruines Anciennes', biome: 'ruins', features: ['Ruines', 'Arche'] },
  },
  {
    code: '311',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [2, 0], [1, 1]],
    sideA: { label: 'Tuile 311A — Bois Profond', biome: 'forest', features: ['Futaie', 'Ravin'] },
    sideB: { label: 'Tuile 311B — Grotte', biome: 'cave', features: ['Salle', 'Fosse'] },
  },
  {
    code: '312',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [1, 1], [2, 1]],
    sideA: { label: 'Tuile 312A — Rivière Tumultueuse', biome: 'river', features: ['Gué', 'Rochers'] },
    sideB: { label: 'Tuile 312B — Bastion Assiégé', biome: 'settlement', features: ['Palissade', 'Cour'] },
  },
  {
    code: '313',
    boardType: 'journey',
    expansion: 'spreading_war',
    cells: [[0, 0], [1, 0], [2, 0], [0, 1]],
    sideA: { label: 'Tuile 313A — Crête Montagneuse', biome: 'mountain', features: ['Falaise', 'Col'] },
    sideB: { label: 'Tuile 313B — Terres Désolées', biome: 'marsh', features: ['Marais', 'Ruines'] },
  },

  // === PLATEAUX DE COMBAT (Base + Extensions) ===
  {
    code: 'C1',
    boardType: 'battle',
    expansion: 'base',
    cells: [
      [0, 0], [1, 0], [2, 0], [3, 0],
      [0, 1], [1, 1], [2, 1], [3, 1],
      [0, 2], [1, 2], [2, 2], [3, 2],
    ],
    sideA: { label: 'Plateau Combat 1A — Clairière', biome: 'battle_outdoor', features: ['Arène', 'Zone extérieure'] },
    sideB: { label: 'Plateau Combat 1B — Taverne / Salle', biome: 'battle_indoor', features: ['Intérieur', 'Tables'] },
  },
  {
    code: 'C2',
    boardType: 'battle',
    expansion: 'base',
    cells: [
      [0, 0], [1, 0], [2, 0], [3, 0],
      [0, 1], [1, 1], [2, 1], [3, 1],
      [0, 2], [1, 2], [2, 2], [3, 2],
    ],
    sideA: { label: 'Plateau Combat 2A — Ruines', biome: 'battle_outdoor', features: ['Colonnes', 'Gravats'] },
    sideB: { label: 'Plateau Combat 2B — Crypte', biome: 'battle_indoor', features: ['Salles', 'Couloirs'] },
  },
  {
    code: 'C3',
    boardType: 'battle',
    expansion: 'shadowed_paths',
    cells: [
      [0, 0], [1, 0], [2, 0], [3, 0],
      [0, 1], [1, 1], [2, 1], [3, 1],
      [0, 2], [1, 2], [2, 2], [3, 2],
    ],
    sideA: { label: 'Plateau Combat 3A — Mirkwood', biome: 'forest', features: ['Toiles', 'Racines'] },
    sideB: { label: 'Plateau Combat 3B — Salle Naine', biome: 'cave', features: ['Piliers', 'Fosse'] },
  },
  {
    code: 'C4',
    boardType: 'battle',
    expansion: 'spreading_war',
    cells: [
      [0, 0], [1, 0], [2, 0], [3, 0],
      [0, 1], [1, 1], [2, 1], [3, 1],
      [0, 2], [1, 2], [2, 2], [3, 2],
    ],
    sideA: { label: 'Plateau Combat 4A — Siège', biome: 'ruins', features: ['Remparts', 'Brèche'] },
    sideB: { label: 'Plateau Combat 4B — Campement', biome: 'settlement', features: ['Chariots', 'Feux'] },
  },
];

export function getTileTemplate(code: string): TileTemplate | undefined {
  return TILE_CATALOG.find((t) => t.code.toUpperCase() === code.toUpperCase());
}

/**
 * Rotate tile cells clockwise by 0, 90, 180, or 270 degrees and normalize to >= 0 coordinates.
 */
export function getRotatedCells(cells: Array<[number, number]>, rotation: number): Array<[number, number]> {
  const q = (((Math.round(rotation / 90) * 90) % 360) + 360) % 360;
  const rotated = cells.map(([c, r]): [number, number] => {
    switch (q) {
      case 90:
        return [-r, c];
      case 180:
        return [-c, -r];
      case 270:
        return [r, -c];
      default:
        return [c, r];
    }
  });
  const minC = Math.min(...rotated.map(([c]) => c));
  const minR = Math.min(...rotated.map(([, r]) => r));
  return rotated.map(([c, r]) => [c - minC, r - minR]);
}
