import { RoleTemplate } from '../types/game';

export const ROLE_CATALOG: RoleTemplate[] = [
  // === BOÎTE DE BASE ===
  {
    id: 'captain',
    name: 'Capitaine',
    expansion: 'base',
    description: 'Soutien tactique, octroie de l’Inspiration et coordonne la troupe.',
    startingCards: [
      { id: 'cap_1', name: 'Bien Préparé', symbol: 'success', xpCost: 0, trait: 'Tactique', effect: 'Au début du tour, un héros proche gagne 1 Inspiration.' },
      { id: 'cap_2', name: 'En Avant !', symbol: 'fate', xpCost: 0, trait: 'Commandement', effect: 'Défaussez pour déplacer jusqu’à 2 héros de 1 case.' },
      { id: 'cap_3', name: 'Mots d’Encouragement', symbol: 'none', xpCost: 0, trait: 'Soutien', effect: 'Un héros sur votre case retire 1 Peur.' },
    ],
    upgradeCards: [
      { id: 'cap_u1', name: 'Cri de Guerre', symbol: 'success', xpCost: 3, trait: 'Commandement', effect: 'Tous les héros à portée 1 ajoutent +2 touches à leur prochaine attaque.' },
      { id: 'cap_u2', name: 'Stratège Émérite', symbol: 'success', xpCost: 7, trait: 'Tactique', effect: 'Chaque héros Éclaire 2 et gagne 1 Inspiration.' },
      { id: 'cap_u3', name: 'Présence Inspirante', symbol: 'fate', xpCost: 3, trait: 'Soutien', effect: 'Tant que préparée, les héros sur votre case ont +1 Inspiration max.' },
    ],
  },
  {
    id: 'guardian',
    name: 'Gardien',
    expansion: 'base',
    description: 'Protège les alliés, encaisse les coups et tient la ligne.',
    startingCards: [
      { id: 'gua_1', name: 'Prêt à Défendre', symbol: 'success', xpCost: 0, trait: 'Défense', effect: 'Défaussez pour annuler 2 Dégâts pour vous ou un allié sur votre case.' },
      { id: 'gua_2', name: 'Bouclier Levé', symbol: 'fate', xpCost: 0, trait: 'Défense', effect: 'Ajoutez +1 Armure jusqu’à la fin de la phase Ombre.' },
      { id: 'gua_3', name: 'Garde Vigilante', symbol: 'none', xpCost: 0, trait: 'Tactique', effect: 'Déplacez-vous de 1 case vers un allié attaqué.' },
    ],
    upgradeCards: [
      { id: 'gua_u1', name: 'Mur de Boucliers', symbol: 'success', xpCost: 3, trait: 'Défense', effect: 'Annulez jusqu’à 3 Dégâts sur votre case.' },
      { id: 'gua_u2', name: 'Inébranlable', symbol: 'success', xpCost: 7, trait: 'Endurance', effect: 'Retirez 2 Dégâts et 2 Peurs face cachée.' },
    ],
  },
  {
    id: 'hunter',
    name: 'Chasseur',
    expansion: 'base',
    description: 'Traque ses proies et inflige de lourds dégâts ciblés.',
    startingCards: [
      { id: 'hun_1', name: 'Proie Marquée', symbol: 'success', xpCost: 0, trait: 'Traque', effect: 'Ajoutez +2 touches contre un ennemi déjà blessé ou isolé.' },
      { id: 'hun_2', name: 'Embûche', symbol: 'fate', xpCost: 0, trait: 'Combat', effect: 'Ajoutez Perce-Armure et +1 touche à votre attaque.' },
      { id: 'hun_3', name: 'Ressource du Chasseur', symbol: 'none', xpCost: 0, trait: 'Voyage', effect: 'Gagnez 1 Inspiration après avoir vaincu un ennemi.' },
    ],
    upgradeCards: [
      { id: 'hun_u1', name: 'Coup de Grâce', symbol: 'success', xpCost: 3, trait: 'Combat', effect: 'Ajoutez +3 touches et Perforant.' },
      { id: 'hun_u2', name: 'Maître Traqueur', symbol: 'success', xpCost: 7, trait: 'Traque', effect: 'Effectuez une attaque gratuite avec +2 cartes.' },
    ],
  },
  {
    id: 'pathfinder',
    name: 'Éclaireur',
    expansion: 'base',
    description: 'Mobilité exceptionnelle, exploration rapide et contrôle du plateau.',
    startingCards: [
      { id: 'pat_1', name: 'Pas Rapide', symbol: 'success', xpCost: 0, trait: 'Mouvement', effect: 'Défaussez pour vous déplacer jusqu’à 2 cases.' },
      { id: 'pat_2', name: 'Piste Sûre', symbol: 'fate', xpCost: 0, trait: 'Exploration', effect: 'Après avoir exploré une tuile, gagnez 1 Inspiration.' },
      { id: 'pat_3', name: 'Boussole Intérieure', symbol: 'none', xpCost: 0, trait: 'Voyage', effect: 'Ignorez le terrain difficile ce tour-ci.' },
    ],
    upgradeCards: [
      { id: 'pat_u1', name: 'Avant-Garde', symbol: 'success', xpCost: 3, trait: 'Exploration', effect: 'Déplacez-vous de 2 cases et interagissez gratuitement.' },
      { id: 'pat_u2', name: 'Guide des Terres Sauvages', symbol: 'success', xpCost: 7, trait: 'Voyage', effect: 'Tous les héros peuvent se déplacer de 1 case.' },
    ],
  },
  {
    id: 'burglar',
    name: 'Cambrioleur',
    expansion: 'base',
    description: 'Ruse, discrétion, fouille efficace et manipulation du deck.',
    startingCards: [
      { id: 'bur_1', name: 'Doigts Agiles', symbol: 'success', xpCost: 0, trait: 'Ruse', effect: 'Ajoutez +1 Succès à un test de Fouille ou d’Astuce.' },
      { id: 'bur_2', name: 'Ombre Discrète', symbol: 'fate', xpCost: 0, trait: 'Discrétion', effect: 'Les ennemis ne vous engagent pas lors de votre déplacement.' },
      { id: 'bur_3', name: 'Coup en Traître', symbol: 'none', xpCost: 0, trait: 'Combat', effect: 'Ajoutez +2 touches si un autre héros est sur la même case.' },
    ],
    upgradeCards: [
      { id: 'bur_u1', name: 'Infiltrateur', symbol: 'success', xpCost: 3, trait: 'Discrétion', effect: 'Interagissez avec un pion même en présence d’ennemis.' },
      { id: 'bur_u2', name: 'Maître Voleur', symbol: 'success', xpCost: 7, trait: 'Ruse', effect: 'Ajoutez +2 Succès automatiques à un test.' },
    ],
  },
  {
    id: 'musician',
    name: 'Musicien',
    expansion: 'base',
    description: 'Apaisement de la Peur, chants de soutien et génération d’Inspiration.',
    startingCards: [
      { id: 'mus_1', name: 'Chant de Voyage', symbol: 'success', xpCost: 0, trait: 'Chant', effect: 'Tous les héros sur votre case gagnent 1 Inspiration.' },
      { id: 'mus_2', name: 'Mélodie Apaisante', symbol: 'fate', xpCost: 0, trait: 'Chant', effect: 'Défaussez 1 Peur sur vous ou un allié à portée 1.' },
      { id: 'mus_3', name: 'Refrain Entraînant', symbol: 'none', xpCost: 0, trait: 'Chant', effect: 'Éclairez 1 pour vous et un allié proche.' },
    ],
    upgradeCards: [
      { id: 'mus_u1', name: 'Lai des Anciens', symbol: 'success', xpCost: 3, trait: 'Chant', effect: 'Chaque héros à portée 1 retire 2 Peurs.' },
      { id: 'mus_u2', name: 'Harmonie Parfaite', symbol: 'success', xpCost: 7, trait: 'Chant', effect: 'Chaque héros gagne 2 Inspirations.' },
    ],
  },

  // === SOMBRES CHEMINS ===
  {
    id: 'herbalist',
    name: 'Herboriste',
    expansion: 'shadowed_paths',
    description: 'Soigne Dégâts et Peurs grâce aux plantes de la Terre du Milieu.',
    startingCards: [
      { id: 'her_1', name: 'Feuille d’Athelas', symbol: 'success', xpCost: 0, trait: 'Soin', effect: 'Retirez 2 Dégâts ou 2 Peurs sur votre case.' },
      { id: 'her_2', name: 'Cataplasme', symbol: 'fate', xpCost: 0, trait: 'Soin', effect: 'Retournez 1 Dégât face visible en face cachée.' },
      { id: 'her_3', name: 'Cueillette', symbol: 'none', xpCost: 0, trait: 'Savoir', effect: 'Éclairez 1 et gagnez 1 Inspiration.' },
    ],
    upgradeCards: [
      { id: 'her_u1', name: 'Remède Suprême', symbol: 'success', xpCost: 3, trait: 'Soin', effect: 'Retirez 3 Dégâts/Peurs répartis sur votre case.' },
    ],
  },
  {
    id: 'smith',
    name: 'Forgeron',
    expansion: 'shadowed_paths',
    description: 'Renforce armes et armures pour des frappes dévastatrices.',
    startingCards: [
      { id: 'smi_1', name: 'Lame Affûtée', symbol: 'success', xpCost: 0, trait: 'Artisanat', effect: 'Ajoutez +2 touches et Perforant à une attaque.' },
      { id: 'smi_2', name: 'Renfort d’Armure', symbol: 'fate', xpCost: 0, trait: 'Artisanat', effect: 'Annulez 2 Dégâts.' },
      { id: 'smi_3', name: 'Éclat de Forge', symbol: 'none', xpCost: 0, trait: 'Combat', effect: 'Étourdissez un ennemi sur votre case.' },
    ],
    upgradeCards: [
      { id: 'smi_u1', name: 'Chef-d’Œuvre', symbol: 'success', xpCost: 3, trait: 'Artisanat', effect: 'Ajoutez +3 touches et ignorez l’Armure.' },
    ],
  },
  {
    id: 'delver',
    name: 'Spéléologue',
    expansion: 'shadowed_paths',
    description: 'Maîtrise les cavernes, les ténèbres et les passages souterrains.',
    startingCards: [
      { id: 'del_1', name: 'Torche Vive', symbol: 'success', xpCost: 0, trait: 'Lumière', effect: 'Ignorez les Ténèbres sur votre case et gagnez 1 Inspiration.' },
      { id: 'del_2', name: 'Sens de la Pierre', symbol: 'fate', xpCost: 0, trait: 'Exploration', effect: 'Ajoutez +1 Succès lors d’un test de Sagesse ou Vigueur.' },
      { id: 'del_3', name: 'Passage Secret', symbol: 'none', xpCost: 0, trait: 'Mouvement', effect: 'Déplacez-vous de 1 case même à travers un obstacle.' },
    ],
    upgradeCards: [
      { id: 'del_u1', name: 'Lanterne des Profondeurs', symbol: 'success', xpCost: 3, trait: 'Lumière', effect: 'Éclairez 2 et retirez 1 Peur à tous les alliés sur votre case.' },
    ],
  },
  {
    id: 'meddler',
    name: 'Médiateur',
    expansion: 'shadowed_paths',
    description: 'Intervient dans le destin et aide les alliés à distance.',
    startingCards: [
      { id: 'med_1', name: 'Intervention Opportune', symbol: 'success', xpCost: 0, trait: 'Soutien', effect: 'Ajoutez +1 Succès au test d’un allié proche.' },
      { id: 'med_2', name: 'Mot Juste', symbol: 'fate', xpCost: 0, trait: 'Astuce', effect: 'Convertissez 1 Destin en Succès pour un allié.' },
      { id: 'med_3', name: 'Curiosité', symbol: 'none', xpCost: 0, trait: 'Savoir', effect: 'Éclairez 2.' },
    ],
    upgradeCards: [
      { id: 'med_u1', name: 'Main du Destin', symbol: 'success', xpCost: 3, trait: 'Destin', effect: 'Un allié pioche +2 cartes pour son test.' },
    ],
  },
  {
    id: 'traveller',
    name: 'Voyageur',
    expansion: 'shadowed_paths',
    description: 'Endurant et polyvalent sur les longs trajets de la Terre du Milieu.',
    startingCards: [
      { id: 'tra_1', name: 'Longue Marche', symbol: 'success', xpCost: 0, trait: 'Voyage', effect: 'Déplacez-vous de 2 cases et Éclairez 1.' },
      { id: 'tra_2', name: 'Provisions', symbol: 'fate', xpCost: 0, trait: 'Nourriture', effect: 'Retirez 1 Dégât et 1 Peur.' },
      { id: 'tra_3', name: 'Bâton Fidèle', symbol: 'none', xpCost: 0, trait: 'Défense', effect: 'Annulez 1 Dégât et gagnez 1 Inspiration.' },
    ],
    upgradeCards: [
      { id: 'tra_u1', name: 'Vagabond Infatigable', symbol: 'success', xpCost: 3, trait: 'Voyage', effect: 'Gagnez 1 action supplémentaire de Déplacement.' },
    ],
  },

  // === GUERRE OUVERTE ===
  {
    id: 'rider',
    name: 'Cavalier',
    expansion: 'spreading_war',
    description: 'Spécialiste des montures, charges rapides et harcèlement.',
    startingCards: [
      { id: 'rid_1', name: 'Éperonner', symbol: 'success', xpCost: 0, trait: 'Monture', effect: 'Déplacez-vous de 2 cases et ajoutez +2 touches.' },
      { id: 'rid_2', name: 'En Selle', symbol: 'fate', xpCost: 0, trait: 'Monture', effect: 'Gagnez 1 Inspiration après un déplacement.' },
      { id: 'rid_3', name: 'Contournement', symbol: 'none', xpCost: 0, trait: 'Mouvement', effect: 'Déplacez-vous sans subir d’attaque.' },
    ],
    upgradeCards: [
      { id: 'rid_u1', name: 'Charge Tonitruante', symbol: 'success', xpCost: 3, trait: 'Monture', effect: 'Ajoutez +3 touches et Étourdissement.' },
    ],
  },
  {
    id: 'beastfriend',
    name: 'Ami des Bêtes',
    expansion: 'spreading_war',
    description: 'Communique avec les animaux et la nature sauvage.',
    startingCards: [
      { id: 'bea_1', name: 'Instinct Animal', symbol: 'success', xpCost: 0, trait: 'Nature', effect: 'Éclairez 2 et ajoutez +1 Succès.' },
      { id: 'bea_2', name: 'Compagnon Fidèle', symbol: 'fate', xpCost: 0, trait: 'Nature', effect: 'Infligez 2 touches à un ennemi sur votre case.' },
      { id: 'bea_3', name: 'Appel Sauvage', symbol: 'none', xpCost: 0, trait: 'Nature', effect: 'Gagnez 1 Inspiration et retirez 1 Peur.' },
    ],
    upgradeCards: [
      { id: 'bea_u1', name: 'Fureur de la Nature', symbol: 'success', xpCost: 3, trait: 'Nature', effect: 'Ajoutez +3 touches et Fendre.' },
    ],
  },
  {
    id: 'shieldmaiden',
    name: 'Porte-Bouclier',
    expansion: 'spreading_war',
    description: 'Défense héroïque et contre-attaques redoutables.',
    startingCards: [
      { id: 'shi_1', name: 'Tenez la Ligne', symbol: 'success', xpCost: 0, trait: 'Défense', effect: 'Annulez 2 Dégâts et infligez 1 touche en riposte.' },
      { id: 'shi_2', name: 'Courage Indomptable', symbol: 'fate', xpCost: 0, trait: 'Vaillance', effect: 'Annulez 2 Peurs.' },
      { id: 'shi_3', name: 'Défi', symbol: 'none', xpCost: 0, trait: 'Tactique', effect: 'Gagnez 1 Inspiration.' },
    ],
    upgradeCards: [
      { id: 'shi_u1', name: 'Égide Héroïque', symbol: 'success', xpCost: 3, trait: 'Défense', effect: 'Annulez 3 Dégâts et gagnez 1 Inspiration.' },
    ],
  },
  {
    id: 'soldier',
    name: 'Soldat',
    expansion: 'spreading_war',
    description: 'Discipline martiale et maîtrise des combats prolongés.',
    startingCards: [
      { id: 'sol_1', name: 'Assaut Discipliné', symbol: 'success', xpCost: 0, trait: 'Combat', effect: 'Ajoutez +2 touches.' },
      { id: 'sol_2', name: 'Formation Serrée', symbol: 'fate', xpCost: 0, trait: 'Tactique', effect: 'Vous et un allié sur votre case annulez 1 Dégât.' },
      { id: 'sol_3', name: 'Second Souffle', symbol: 'none', xpCost: 0, trait: 'Endurance', effect: 'Retirez 1 Dégât face cachée.' },
    ],
    upgradeCards: [
      { id: 'sol_u1', name: 'Vétéran des Batailles', symbol: 'success', xpCost: 3, trait: 'Combat', effect: 'Ajoutez +3 touches et Perce-Armure.' },
    ],
  },
  {
    id: 'guide',
    name: 'Guide',
    expansion: 'spreading_war',
    description: 'Oriente la compagnie et déjoue les pièges du terrain.',
    startingCards: [
      { id: 'gui_1', name: 'Éclaireur de Tête', symbol: 'success', xpCost: 0, trait: 'Exploration', effect: 'Déplacez-vous de 1 case et Éclairez 2.' },
      { id: 'gui_2', name: 'Chemin Sûr', symbol: 'fate', xpCost: 0, trait: 'Voyage', effect: 'Un allié proche se déplace de 1 case.' },
      { id: 'gui_3', name: 'Repère', symbol: 'none', xpCost: 0, trait: 'Savoir', effect: 'Gagnez 1 Inspiration.' },
    ],
    upgradeCards: [
      { id: 'gui_u1', name: 'Maître des Sentiers', symbol: 'success', xpCost: 3, trait: 'Exploration', effect: 'Ajoutez +2 Succès à un test d’Exploration.' },
    ],
  },
  {
    id: 'lorekeeper',
    name: 'Garde-Savoir',
    expansion: 'spreading_war',
    description: 'Puise dans les légendes anciennes pour triompher des tests.',
    startingCards: [
      { id: 'lor_1', name: 'Savoir Ancien', symbol: 'success', xpCost: 0, trait: 'Savoir', effect: 'Ajoutez +1 Succès à un test de Sagesse ou d’Astuce.' },
      { id: 'lor_2', name: 'Chronique', symbol: 'fate', xpCost: 0, trait: 'Savoir', effect: 'Éclairez 2 et gagnez 1 Inspiration.' },
      { id: 'lor_3', name: 'Révélation', symbol: 'none', xpCost: 0, trait: 'Esprit', effect: 'Convertissez 1 Destin gratuitement.' },
    ],
    upgradeCards: [
      { id: 'lor_u1', name: 'Érudition', symbol: 'success', xpCost: 3, trait: 'Savoir', effect: 'Piochez +2 cartes lors d’un test.' },
    ],
  },
];

export function getRoleTemplate(id: string): RoleTemplate | undefined {
  return ROLE_CATALOG.find((r) => r.id === id);
}
