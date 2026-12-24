export type Language = 'fr' | 'en';

const LANG_KEY = 'vtm_lang_v1';

export function loadLanguage(): Language {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v === 'en' ? 'en' : 'fr';
  } catch {
    return 'fr';
  }
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
}

export const UI_TEXT = {
  fr: {
    appTitle: 'Voyages en Terre du Milieu',
    appSubtitle:
      'Simulez votre table de jeu sans encombrer le salon, en complément direct de l’application officielle.',
    badgeAllExp: 'Boîte de base + Toutes les extensions • 6 Campagnes',
    langLabel: 'Langue des cartes & textes',
    entry1Tag: 'Entrée 1',
    entry1Title: 'Plateau seul',
    entry1Desc:
      'Vous jouez avec vos vraies cartes physiques. Simulez uniquement les tuiles hexagonales (Voyage & Combat), les pions, les terrains et les ennemis.',
    entry2Tag: 'Entrée 2',
    entry2Title: 'Deck seul',
    entry2Desc:
      'Vous jouez sur le vrai plateau physique. Gérez les decks de compétences de votre troupe, les tests, le ralliement, l’équipement, les dégâts et les peurs.',
    entry3Tag: 'Entrée 3',
    entry3Title: 'Deck + Plateau',
    entry3Desc:
      'Zéro carton sur la table : combinez le plateau interactif et les decks complets de toute la compagnie dans une seule vue fluide PC / Tablette.',
    storiesTitle: 'Les 6 Histoires — Historique de Campagnes',
    storiesSub: 'Cliquez sur une histoire pour filtrer vos sauvegardes ou lancer une nouvelle campagne dessus.',
    savedTitle: 'Mes Parties Sauvegardées',
    newGame: 'Nouvelle Partie',
    importJson: 'Importer JSON',
    board: 'Plateau',
    deck: 'Deck',
    both: 'Deck + Plateau',
    googleLogin: 'Connexion Google',
    phaseAction: 'Phase Action',
    phaseShadow: 'Phase Ombre',
    phaseRally: 'Phase Ralliement',
    skillTest: 'Test de',
    drawTest: 'Piocher le test',
    finishTest: 'Terminer (→ Défausse)',
    convertFate: 'Convertir 1 Destin (-1 Insp.)',
    rallyBtn: 'Phase de Ralliement (Mélanger + Préparer)',
    scout: 'Éclairer',
    shuffleDiscard: 'Mélanger Défausse',
    preparedCards: 'Cartes Préparées',
    prepare: 'Préparer',
    useDiscard: 'Utiliser / Défausser',
    topDeck: 'Dessus',
    bottomDeck: 'Dessous',
    success: 'Succès',
    fate: 'Destin',
    blank: 'Vierge',
    damage: 'Dégâts',
    fear: 'Peurs',
    equipment: 'Équipement',
    deckAndLexicon: 'Cartes & Évolutions',
    testsAndDeck: 'Tests & Deck',
    lastStand: 'DERNIER COMBAT !',
  },
  en: {
    appTitle: 'Journeys in Middle-earth',
    appSubtitle:
      'Simulate your tabletop board and hero decks without cluttering the table, alongside the official companion app.',
    badgeAllExp: 'Core Set + All Expansions • 6 Campaigns',
    langLabel: 'Card & UI Language',
    entry1Tag: 'Entry 1',
    entry1Title: 'Board Only',
    entry1Desc:
      'Play with your physical cards. Simulate only the interlocking hex tiles (Journey & Battle), tokens, terrain, and enemies.',
    entry2Tag: 'Entry 2',
    entry2Title: 'Deck Only',
    entry2Desc:
      'Play on your physical board. Manage your party’s skill decks, skill tests, rally phase, equipment, damage, and fear.',
    entry3Tag: 'Entry 3',
    entry3Title: 'Deck + Board',
    entry3Desc:
      'Zero cardboard on the table: combine the interactive board and complete hero decks in a single PC / Tablet view.',
    storiesTitle: 'The 6 Campaigns — Play History',
    storiesSub: 'Click a story to filter your saved games or start a new campaign.',
    savedTitle: 'My Saved Games',
    newGame: 'New Game',
    importJson: 'Import JSON',
    board: 'Board',
    deck: 'Deck',
    both: 'Deck + Board',
    googleLogin: 'Sign in with Google',
    phaseAction: 'Action Phase',
    phaseShadow: 'Shadow Phase',
    phaseRally: 'Rally Phase',
    skillTest: 'Test',
    drawTest: 'Draw Test',
    finishTest: 'Finish (→ Discard)',
    convertFate: 'Convert 1 Fate (-1 Insp.)',
    rallyBtn: 'Rally Phase (Shuffle + Prepare)',
    scout: 'Scout',
    shuffleDiscard: 'Shuffle Discard',
    preparedCards: 'Prepared Cards',
    prepare: 'Prepare',
    useDiscard: 'Use / Discard',
    topDeck: 'Top',
    bottomDeck: 'Bottom',
    success: 'Success',
    fate: 'Fate',
    blank: 'Blank',
    damage: 'Damage',
    fear: 'Fear',
    equipment: 'Equipment',
    deckAndLexicon: 'Cards & Upgrades',
    testsAndDeck: 'Tests & Deck',
    lastStand: 'LAST STAND!',
  },
} as const;
