import { CampaignId, CardSymbol, ExpansionId, StatKey } from '../types/game';

export const EXPANSIONS: Record<ExpansionId, { name: string; short: string; color: string }> = {
  base: { name: 'Boîte de base', short: 'Base', color: '#c49f56' },
  shadowed_paths: { name: 'Sombres Chemins', short: 'Sombres Chemins', color: '#7c5cbf' },
  spreading_war: { name: 'Guerre Ouverte', short: 'Guerre Ouverte', color: '#c24d3a' },
  villains_eriador: { name: "Fléaux de l'Eriador", short: 'Eriador', color: '#5c8a68' },
  dwellers_darkness: { name: 'Habitants des Ténèbres', short: 'Ténèbres', color: '#4d6b99' },
  scourges_wastes: { name: 'Fléaux des Terres Désolées', short: 'Terres Désolées', color: '#9e6b43' },
};

export interface CampaignDefinition {
  id: CampaignId;
  name: string;
  expansion: ExpansionId;
  requirement: string;
  banner: string;
  synopsis: string;
}

export const CAMPAIGNS: CampaignDefinition[] = [
  {
    id: 'bones_of_arnor',
    name: "Les Os d'Arnor",
    expansion: 'base',
    requirement: 'Boîte de base',
    banner: './assets/campaigns/bones_of_arnor.webp',
    synopsis:
      "D'anciens royaumes, maintenant en ruines, recouvraient jadis le Royaume d'Arnor. Les Peuples Libres qui occupent encore ces terres sont éparpillés, démunis et peu nombreux. Au-delà de leurs frontières faiblement gardées, des ténèbres inconnues se rassemblent et seul un petit nombre de Rôdeurs isolés a conscience de cette menace.\n\nHalbarad, capitaine du guet du Nord, demande votre aide. Une ombre envahit les frontières, des forces se rassemblent hors d'atteinte des Rôdeurs et des rumeurs de défunts tourmentés se répandent à nouveau.",
  },
  {
    id: 'hunt_ember_crown',
    name: 'À la Poursuite de la Couronne de Braises',
    expansion: 'base',
    requirement: 'Boîte de base (DLC)',
    banner: './assets/campaigns/hunt_ember_crown.webp',
    synopsis:
      "Des Wargs en maraude, les plus audacieux et les plus intelligents qu'on ait vus depuis de nombreuses années, envahissent les routes du Pays de Bree. Le Thain de la Comté a tardé à réagir car, selon les rumeurs, quelque chose d'autre trouble ses pensées. Il garde farouchement le secret sur ce qui le préoccupe tant, d'étranges visiteurs lui ont rendu visite. Le Thain est si distrait qu'il vous incombe de garder la Comté en sécurité, alors que seuls les héros les plus courageux osent s'aventurer dans la nature sauvage en ces temps troublés...",
  },
  {
    id: 'shadowed_paths',
    name: 'Sombres Chemins',
    expansion: 'shadowed_paths',
    requirement: 'Extension Sombres Chemins',
    banner: './assets/campaigns/shadowed_paths.webp',
    synopsis:
      "Les ténèbres grandissent au cœur de la Forêt Noire et dans les tréfonds des mines abandonnées de la Moria. Des araignées géantes et d'obscures menaces terrorisent ceux qui s'égarent hors des chemins ; les Elfes Sylvains s'arment pour la guerre. Votre compagnie de héros affrontera-t-elle les ténèbres pour découvrir quel terrible pouvoir se cache dans les coins les plus reculés du pays ?",
  },
  {
    id: 'haunting_dale',
    name: 'Le Spectre de Dale',
    expansion: 'shadowed_paths',
    requirement: 'Extension Sombres Chemins (DLC)',
    banner: './assets/campaigns/haunting_dale.webp',
    synopsis:
      "La peur s'empare de la ville de Dale alors qu'une ombre mystérieuse parcourt ses rues pavées et la campagne voisine assoupie. De sinistres rumeurs se murmurent à la lueur des bougies : on a vu l'apparition, annonciatrice de danger et de mort, à plusieurs endroits à la fois ; elle traverse la pierre et le bois comme s'ils n'existaient pas. Alors que la panique s'accroît, le roi Bain, fils de Bard, cherche l'aide de toute personne assez courageuse pour découvrir la vérité et apaiser la ville.",
  },
  {
    id: 'spreading_war',
    name: 'Guerre Ouverte',
    expansion: 'spreading_war',
    requirement: 'Extension Guerre Ouverte',
    banner: './assets/campaigns/spreading_war.webp',
    synopsis:
      "Les puissants royaumes du Rohan et du Gondor se sont depuis longtemps alliés pour combattre les forces qui menacent les Peuples Libres. Mais des troupes de mercenaires harcèlent sans relâche les frontières. De la côte d'Umbar aux profondeurs mystérieuses de la Forêt de Fangorn, l'ennemi dispose d'innombrables opportunités pour frapper au cœur de cette alliance. Votre aide sera-t-elle décisive pour la victoire, ou les deux royaumes succomberont-ils en affrontant un ennemi qui se dérobe sans cesse ?",
  },
  {
    id: 'poison_promise',
    name: 'Promesse Empoisonnée',
    expansion: 'spreading_war',
    requirement: 'Extension Guerre Ouverte (DLC)',
    banner: './assets/campaigns/poison_promise.webp',
    synopsis:
      "Le royaume du Rohan a été érigé sur un champ de bataille, et les séquelles de ces guerres ancestrales sont encore visibles en certains lieux : des non-morts errent inlassablement dans les marais à l'est et les cœurs des Dunlendings sont toujours pleins de ressentiment à l'ouest. À présent, des rumeurs de conspiration se répandent dans les vastes plaines du Rohan. Parviendrez-vous à découvrir qui sont les traîtres et à déjouer leurs plans, malgré les douloureuses blessures du passé ?",
  },
];

export function getCampaignByIdOrName(campaignId?: CampaignId, campaignName?: string): CampaignDefinition {
  if (campaignId) {
    const byId = CAMPAIGNS.find((c) => c.id === campaignId);
    if (byId) return byId;
  }
  if (campaignName) {
    const clean = campaignName.toLowerCase();
    const byName = CAMPAIGNS.find((c) => clean.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(clean));
    if (byName) return byName;
  }
  return CAMPAIGNS[0];
}

export const STAT_LABELS: Record<StatKey, { name: string; short: string; color: string }> = {
  might: { name: 'Vigueur', short: 'VIG', color: '#d9534f' },
  agility: { name: 'Agilité', short: 'AGI', color: '#5cb85c' },
  wisdom: { name: 'Sagesse', short: 'SAG', color: '#5bc0de' },
  spirit: { name: 'Esprit', short: 'ESP', color: '#a66dd4' },
  wit: { name: 'Astuce', short: 'AST', color: '#f0ad4e' },
};

export const BASIC_SKILL_CARDS: Array<{
  id: string;
  name: string;
  symbol: CardSymbol;
  trait?: string;
  effect: string;
  count: number;
}> = [
  {
    id: 'basic_sprint',
    name: 'Course Effrénée',
    symbol: 'success',
    trait: 'Mouvement',
    effect: 'Défaussez cette carte préparée pour vous déplacer de 1 case supplémentaire.',
    count: 1,
  },
  {
    id: 'basic_strike',
    name: 'Frappe Assurée',
    symbol: 'success',
    trait: 'Tactique',
    effect: 'Lors d’une attaque, défaussez cette carte préparée pour ajouter 2 touches.',
    count: 1,
  },
  {
    id: 'basic_observe',
    name: 'Observation',
    symbol: 'fate',
    trait: 'Savoir',
    effect: 'Avant un test, regardez les 2 premières cartes de votre deck et remettez-les dans l’ordre de votre choix.',
    count: 1,
  },
  {
    id: 'basic_rest',
    name: 'Repos Mérité',
    symbol: 'fate',
    trait: 'Soutien',
    effect: 'Défaussez cette carte préparée pour défausser 1 Dégât face cachée ou 1 Peur face cachée.',
    count: 1,
  },
  {
    id: 'basic_focus',
    name: 'Détermination',
    symbol: 'fate',
    trait: 'Volonté',
    effect: 'Lors d’un test, vous pouvez convertir 1 Destin en Succès sans dépenser d’Inspiration.',
    count: 1,
  },
  {
    id: 'basic_travel',
    name: 'Endurance du Voyageur',
    symbol: 'none',
    trait: 'Voyage',
    effect: 'Lors d’un test de Vigueur ou d’Agilité, défaussez cette carte préparée pour gagner 1 Inspiration.',
    count: 1,
  },
];

export const WEAKNESS_CARDS: Array<{ id: string; name: string; effect: string }> = [
  { id: 'weakness_doubt', name: 'Doute', effect: 'Ne peut pas être préparée. Polluant votre deck de compétences.' },
  { id: 'weakness_fatigue', name: 'Épuisement', effect: 'Ne peut pas être préparée. Aucun symbole lors des tests.' },
  { id: 'weakness_despair', name: 'Désespoir', effect: 'Ne peut pas être préparée. Défaussez-la via une action de Repos ou un effet.' },
];

export const TITLE_CARDS: Array<{ id: string; name: string; symbol: CardSymbol; effect: string }> = [
  { id: 'title_friend_elves', name: 'Ami des Elfes', symbol: 'success', effect: 'Défaussez pour gagner 2 Inspirations ou annuler 2 Peurs.' },
  { id: 'title_dragonslayer', name: 'Pourfendeur', symbol: 'success', effect: 'Ajoute +3 touches et Perforant lors d’une attaque.' },
  { id: 'title_warden', name: 'Gardien du Nord', symbol: 'fate', effect: 'Annule jusqu’à 2 Dégâts pour vous ou un héros sur votre case.' },
  { id: 'title_lorekeeper', name: 'Garde-Savoir', symbol: 'success', effect: 'Ajoute 1 Succès automatique à un test de Sagesse ou d’Astuce.' },
  { id: 'title_undying', name: 'Indomptable', symbol: 'fate', effect: 'Lors d’un Dernier Combat, ajoutez +2 Succès.' },
  { id: 'title_rider_rohan', name: 'Cavalier de la Marche', symbol: 'success', effect: 'Déplacez-vous jusqu’à 2 cases et gagnez 1 Inspiration.' },
  { id: 'title_fire_giver', name: 'Porteur de Flamme', symbol: 'fate', effect: 'Ignorez les Ténèbres et ajoutez +1 Succès lors des tests en zone sombre.' },
];

export const DAMAGE_DECK_TEMPLATES: Array<{ name: string; effect: string }> = [
  { name: 'Blessure Légère', effect: 'Gardez cette carte face cachée.' },
  { name: 'Contusion', effect: 'Gardez cette carte face cachée.' },
  { name: 'Entaille Profonde', effect: 'Face visible : perdez 1 Inspiration. Ensuite, retournez face cachée.' },
  { name: 'Membre Engourdi', effect: 'Face visible : votre prochaine attaque inflige 1 touche en moins.' },
  { name: 'Souffle Coupé', effect: 'Face visible : défaussez 1 carte préparée, puis retournez face cachée.' },
  { name: 'Hémorragie', effect: 'Face visible : au début de votre tour, subissez 1 Dégât face cachée sauf si vous testez Vigueur.' },
  { name: 'Étourdi', effect: 'Face visible : vous avez 1 action en moins ce tour-ci, puis retournez face cachée.' },
];

export const FEAR_DECK_TEMPLATES: Array<{ name: string; effect: string }> = [
  { name: 'Frisson', effect: 'Gardez cette carte face cachée.' },
  { name: 'Pressentiment', effect: 'Gardez cette carte face cachée.' },
  { name: 'Panique', effect: 'Face visible : perdez 1 Inspiration. Ensuite, retournez face cachée.' },
  { name: 'Terreur de l’Ombre', effect: 'Face visible : défaussez 1 carte préparée, puis retournez face cachée.' },
  { name: 'Hésitation', effect: 'Face visible : impossible de dépenser de l’Inspiration jusqu’à la fin du tour.' },
  { name: 'Cauchemar Éveillé', effect: 'Face visible : ajoutez 1 Faiblesse à votre défausse, puis retournez face cachée.' },
  { name: 'Découragement', effect: 'Face visible : votre prochain test pioche 1 carte en moins.' },
];
