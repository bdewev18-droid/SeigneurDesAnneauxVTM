import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Shuffle,
  Eye,
  Heart,
  Brain,
  Shield,
  Plus,
  Trash2,
  Star,
  Leaf,
  Circle,
  RotateCcw,
  Swords,
  BookOpen,
  AlertTriangle,
  Award,
  UserPlus,
  X,
  ArrowDownToLine,
  ArrowUpToLine,
} from 'lucide-react';
import {
  CardSymbol,
  EquipmentItem,
  GameSession,
  HeroState,
  SkillCard,
  StatKey,
} from '../types/game';
import {
  EXPANSIONS,
  STAT_LABELS,
  TITLE_CARDS,
  WEAKNESS_CARDS,
} from '../data/expansions';
import { getHeroTemplate, HERO_CATALOG } from '../data/heroes';
import { getRoleTemplate, ROLE_CATALOG } from '../data/roles';
import {
  createHeroState,
  drawRandomAffliction,
  shuffle,
  uid,
} from '../lib/gameFactory';

interface DeckSimulatorProps {
  session: GameSession;
  onUpdateSession: (updater: (s: GameSession) => GameSession) => void;
  compact?: boolean;
}

type HeroSubTab = 'play' | 'afflictions' | 'equipment' | 'deckbuilder';

export const DeckSimulator: React.FC<DeckSimulatorProps> = ({
  session,
  onUpdateSession,
  compact = false,
}) => {
  const { party } = session;
  const [selectedHeroUid, setSelectedHeroUid] = useState<string>(party[0]?.uid || '');
  const [subTab, setSubTab] = useState<HeroSubTab>('play');

  // Test setup
  const [testStat, setTestStat] = useState<StatKey>('might');
  const [testModifier, setTestModifier] = useState<number>(0);

  // Scout modal/panel
  const [scoutCards, setScoutCards] = useState<SkillCard[] | null>(null);

  // Add Hero Modal
  const [showAddHeroModal, setShowAddHeroModal] = useState(false);

  // Custom Card & Equipment forms
  const [customCardName, setCustomCardName] = useState('');
  const [customCardSymbol, setCustomCardSymbol] = useState<CardSymbol>('success');
  const [customCardEffect, setCustomCardEffect] = useState('');

  const [newGearName, setNewGearName] = useState('');
  const [newGearSlot, setNewGearSlot] = useState<EquipmentItem['slot']>('weapon');
  const [newGearEffect, setNewGearEffect] = useState('');

  const hero = useMemo(
    () => party.find((h) => h.uid === selectedHeroUid) || party[0] || null,
    [party, selectedHeroUid]
  );

  const heroTemplate = hero ? getHeroTemplate(hero.heroId) : undefined;
  const roleTemplate = hero ? getRoleTemplate(hero.roleId) : undefined;

  const updateHero = (updater: (h: HeroState) => HeroState) => {
    if (!hero) return;
    onUpdateSession((s) => ({
      ...s,
      party: s.party.map((h) => (h.uid === hero.uid ? updater(h) : h)),
    }));
  };

  /** Helper: draw N cards from deck, reshuffling discard if needed */
  const drawCardsFromHero = (h: HeroState, count: number): { drawn: SkillCard[]; deck: SkillCard[]; discard: SkillCard[] } => {
    let deck = [...h.deck];
    let discard = [...h.discard];
    const drawn: SkillCard[] = [];

    for (let i = 0; i < count; i++) {
      if (deck.length === 0) {
        if (discard.length === 0) break;
        deck = shuffle(discard);
        discard = [];
      }
      const next = deck.shift();
      if (next) drawn.push(next);
    }
    return { drawn, deck, discard };
  };

  const handleRunSkillTest = (statOverride?: StatKey) => {
    if (!hero) return;
    const stat = statOverride || testStat;
    if (statOverride) setTestStat(statOverride);
    const drawCount = Math.max(1, hero.stats[stat] + testModifier);

    updateHero((h) => {
      // If there's an unfinished test, flush its cards to discard first
      const flushedDiscard = h.activeTest ? [...h.discard, ...h.activeTest.revealedCards] : [...h.discard];
      const baseHero = { ...h, discard: flushedDiscard };
      const { drawn, deck, discard } = drawCardsFromHero(baseHero, drawCount);
      return {
        ...h,
        deck,
        discard,
        activeTest: {
          stat,
          modifier: testModifier,
          revealedCards: drawn,
          convertedFates: 0,
          bonusSuccesses: 0,
        },
      };
    });
  };

  const handleDrawExtraTestCard = () => {
    updateHero((h) => {
      if (!h.activeTest) return h;
      const { drawn, deck, discard } = drawCardsFromHero(h, 1);
      if (drawn.length === 0) return h;
      return {
        ...h,
        deck,
        discard,
        activeTest: {
          ...h.activeTest,
          revealedCards: [...h.activeTest.revealedCards, ...drawn],
        },
      };
    });
  };

  const handleConvertFate = () => {
    updateHero((h) => {
      if (!h.activeTest || h.inspiration <= 0) return h;
      const fateCount = h.activeTest.revealedCards.filter((c) => c.symbol === 'fate').length;
      if (h.activeTest.convertedFates >= fateCount) return h;
      return {
        ...h,
        inspiration: h.inspiration - 1,
        activeTest: {
          ...h.activeTest,
          convertedFates: h.activeTest.convertedFates + 1,
        },
      };
    });
  };

  const handleFinishTest = () => {
    updateHero((h) => {
      if (!h.activeTest) return h;
      return {
        ...h,
        discard: [...h.discard, ...h.activeTest.revealedCards],
        activeTest: null,
      };
    });
    setTestModifier(0);
  };

  const handleStartRally = () => {
    updateHero((h) => {
      const merged = shuffle([...h.deck, ...h.discard, ...(h.activeTest?.revealedCards || [])]);
      const drawn = merged.slice(0, 2);
      const rest = merged.slice(2);
      return {
        ...h,
        deck: rest,
        discard: [],
        activeTest: null,
        actionsRemaining: 2,
        rallyState: {
          drawnCards: drawn,
          maxPrepare: 1,
          preparedCount: 0,
        },
      };
    });
  };

  const handleRallyPrepare = (cardUid: string) => {
    updateHero((h) => {
      if (!h.rallyState) return h;
      const card = h.rallyState.drawnCards.find((c) => c.uid === cardUid);
      if (!card || card.category === 'weakness' || h.prepared.length >= 4) return h;
      const remaining = h.rallyState.drawnCards.filter((c) => c.uid !== cardUid);
      return {
        ...h,
        prepared: [...h.prepared, card],
        rallyState:
          remaining.length === 0
            ? null
            : {
                ...h.rallyState,
                drawnCards: remaining,
                preparedCount: h.rallyState.preparedCount + 1,
              },
      };
    });
  };

  const handleRallyReturnCard = (cardUid: string, position: 'top' | 'bottom') => {
    updateHero((h) => {
      if (!h.rallyState) return h;
      const card = h.rallyState.drawnCards.find((c) => c.uid === cardUid);
      if (!card) return h;
      const remaining = h.rallyState.drawnCards.filter((c) => c.uid !== cardUid);
      const nextDeck = position === 'top' ? [card, ...h.deck] : [...h.deck, card];
      return {
        ...h,
        deck: nextDeck,
        rallyState: remaining.length === 0 ? null : { ...h.rallyState, drawnCards: remaining },
      };
    });
  };

  const handleScout = (count: number) => {
    if (!hero) return;
    const { drawn, deck, discard } = drawCardsFromHero(hero, count);
    if (drawn.length === 0) return;
    updateHero((h) => ({ ...h, deck, discard }));
    setScoutCards(drawn);
  };

  const handleScoutResolve = (cardUid: string, dest: 'top' | 'bottom' | 'prepare' | 'discard') => {
    if (!scoutCards) return;
    const card = scoutCards.find((c) => c.uid === cardUid);
    if (!card) return;
    const rest = scoutCards.filter((c) => c.uid !== cardUid);

    updateHero((h) => {
      if (dest === 'prepare' && h.prepared.length < 4 && card.category !== 'weakness') {
        return { ...h, prepared: [...h.prepared, card] };
      }
      if (dest === 'discard') return { ...h, discard: [...h.discard, card] };
      if (dest === 'bottom') return { ...h, deck: [...h.deck, card] };
      return { ...h, deck: [card, ...h.deck] };
    });

    setScoutCards(rest.length > 0 ? rest : null);
  };

  const handleDiscardPrepared = (cardUid: string) => {
    updateHero((h) => {
      const card = h.prepared.find((c) => c.uid === cardUid);
      if (!card) return h;
      return {
        ...h,
        prepared: h.prepared.filter((c) => c.uid !== cardUid),
        discard: [...h.discard, card],
      };
    });
  };

  const handleAddHeroToParty = (heroId: string) => {
    const created = createHeroState(heroId);
    onUpdateSession((s) => ({
      ...s,
      party: [...s.party, created],
      board: {
        ...s.board,
        journey: {
          ...s.board.journey,
          tokens: [
            ...s.board.journey.tokens,
            {
              uid: uid(),
              category: 'hero',
              templateId: created.heroId,
              label: created.name,
              x: 110 + s.party.length * 46,
              y: 110,
              color: created.color,
              heroUid: created.uid,
            },
          ],
        },
      },
    }));
    setSelectedHeroUid(created.uid);
    setShowAddHeroModal(false);
  };

  const handleRemoveHero = (heroUid: string) => {
    if (party.length <= 1) return;
    if (!confirm('Retirer ce héros de la troupe ?')) return;
    const remaining = party.filter((h) => h.uid !== heroUid);
    onUpdateSession((s) => ({
      ...s,
      party: remaining,
      board: {
        ...s.board,
        journey: {
          ...s.board.journey,
          tokens: s.board.journey.tokens.filter((t) => t.heroUid !== heroUid),
        },
      },
    }));
    if (selectedHeroUid === heroUid && remaining[0]) {
      setSelectedHeroUid(remaining[0].uid);
    }
  };

  const renderSymbolBadge = (symbol: CardSymbol) => {
    if (symbol === 'success') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-bold">
          <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
          Succès
        </span>
      );
    }
    if (symbol === 'fate') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10px] font-bold">
          <Leaf className="w-3 h-3 text-emerald-300" />
          Destin
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-stone-800 border border-stone-700 text-stone-400 text-[10px]">
        <Circle className="w-2.5 h-2.5" />
        Vierge
      </span>
    );
  };

  if (!hero) {
    return (
      <div className="p-8 text-center text-stone-400">
        Aucun héros dans la troupe.
      </div>
    );
  }

  const testSuccesses = hero.activeTest
    ? hero.activeTest.revealedCards.filter((c) => c.symbol === 'success').length +
      hero.activeTest.convertedFates +
      hero.activeTest.bonusSuccesses
    : 0;
  const testFatesAvailable = hero.activeTest
    ? hero.activeTest.revealedCards.filter((c) => c.symbol === 'fate').length -
      hero.activeTest.convertedFates
    : 0;

  const isLastStandDamage = hero.damageCards.length >= hero.maxDamage;
  const isLastStandFear = hero.fearCards.length >= hero.maxFear;

  return (
    <div className="h-full flex flex-col bg-[#101310] overflow-hidden">
      {/* Party Strip */}
      <div className="shrink-0 border-b border-amber-500/20 bg-stone-950/80 px-3 py-2 flex items-center gap-2 overflow-x-auto">
        {party.map((member) => {
          const active = member.uid === hero.uid;
          const danger =
            member.damageCards.length >= member.maxDamage ||
            member.fearCards.length >= member.maxFear;
          return (
            <button
              key={member.uid}
              onClick={() => {
                setSelectedHeroUid(member.uid);
                setScoutCards(null);
              }}
              className={`shrink-0 px-3 py-1.5 rounded-xl border text-left transition flex items-center gap-2 ${
                active
                  ? 'bg-amber-600/20 border-amber-400/60 text-amber-100 shadow-sm'
                  : 'bg-stone-900/70 border-stone-800 text-stone-300 hover:border-stone-600'
              }`}
            >
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-display font-bold text-white shrink-0 border border-white/25"
                style={{ backgroundColor: member.color }}
              >
                {member.name.slice(0, 2).toUpperCase()}
              </span>
              <div className="leading-tight">
                <div className="text-xs font-bold flex items-center gap-1">
                  {member.name}
                  {danger && <AlertTriangle className="w-3 h-3 text-red-400" />}
                </div>
                <div className="text-[10px] text-stone-400 flex items-center gap-1.5">
                  <span className="text-red-300">♥{member.damageCards.length}/{member.maxDamage}</span>
                  <span className="text-purple-300">✦{member.fearCards.length}/{member.maxFear}</span>
                  <span className="text-amber-300">★{member.inspiration}</span>
                </div>
              </div>
            </button>
          );
        })}

        {party.length < 5 && (
          <button
            onClick={() => setShowAddHeroModal(true)}
            className="shrink-0 px-2.5 py-2 rounded-xl border border-dashed border-amber-500/40 hover:bg-amber-950/30 text-amber-300 text-xs flex items-center gap-1 transition"
            title="Ajouter un héros (max 5)"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {!compact && <span>Héros</span>}
          </button>
        )}
      </div>

      {/* Main Scrollable Hero Area */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
        {/* Hero Header Card */}
        <div className="parchment-panel rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                style={{ backgroundColor: hero.color }}
                className="w-12 h-12 rounded-2xl border-2 border-amber-300/60 flex items-center justify-center font-display text-lg font-bold text-white shadow-lg"
              >
                {hero.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-amber-100">{hero.name}</h2>
                  {heroTemplate && (
                    <span className="text-xs text-stone-400 hidden sm:inline">• {heroTemplate.title}</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <select
                    value={hero.roleId}
                    onChange={(e) => updateHero((h) => ({ ...h, roleId: e.target.value }))}
                    className="bg-stone-900 border border-stone-700 rounded-lg px-2 py-0.5 text-xs text-amber-200 outline-none"
                  >
                    {ROLE_CATALOG.map((r) => (
                      <option key={r.id} value={r.id}>
                        Rôle : {r.name}
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-stone-400">
                    Pioche: <strong className="text-amber-200">{hero.deck.length}</strong> • Défausse:{' '}
                    <strong className="text-stone-200">{hero.discard.length}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Inspiration, Actions, XP */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Inspiration */}
              <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-950/40 border border-amber-500/35 text-xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span className="text-amber-200/80 hidden sm:inline">Insp.</span>
                <button
                  onClick={() => updateHero((h) => ({ ...h, inspiration: Math.max(0, h.inspiration - 1) }))}
                  className="px-1.5 text-stone-300 hover:text-white font-bold"
                >
                  -
                </button>
                <span className="font-bold text-amber-200 min-w-[26px] text-center">
                  {hero.inspiration}/{hero.maxInspiration}
                </span>
                <button
                  onClick={() =>
                    updateHero((h) => ({ ...h, inspiration: Math.min(h.maxInspiration + 2, h.inspiration + 1) }))
                  }
                  className="px-1.5 text-stone-300 hover:text-white font-bold"
                >
                  +
                </button>
              </div>

              {/* Actions */}
              <button
                onClick={() =>
                  updateHero((h) => ({
                    ...h,
                    actionsRemaining: h.actionsRemaining === 0 ? 2 : h.actionsRemaining - 1,
                  }))
                }
                className="px-2.5 py-1.5 rounded-xl bg-emerald-950/40 border border-emerald-500/35 text-xs text-emerald-200 hover:bg-emerald-900/40 transition"
                title="Cliquer pour dépenser / réinitialiser les 2 actions du tour"
              >
                Actions: <strong>{hero.actionsRemaining}/2</strong>
              </button>

              {/* XP */}
              <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-stone-900 border border-stone-700 text-xs">
                <Award className="w-3.5 h-3.5 text-sky-400" />
                <button
                  onClick={() => updateHero((h) => ({ ...h, xp: Math.max(0, h.xp - 1) }))}
                  className="px-1 text-stone-400 hover:text-white"
                >
                  -
                </button>
                <span className="font-bold text-sky-200">{hero.xp} XP</span>
                <button
                  onClick={() => updateHero((h) => ({ ...h, xp: h.xp + 1 }))}
                  className="px-1 text-stone-400 hover:text-white"
                >
                  +
                </button>
              </div>

              {party.length > 1 && (
                <button
                  onClick={() => handleRemoveHero(hero.uid)}
                  className="p-1.5 rounded-lg text-stone-500 hover:text-red-400 hover:bg-red-950/30 transition"
                  title="Retirer ce héros de la troupe"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Hero Special Ability */}
          {heroTemplate && (
            <div className="text-xs text-stone-300/90 bg-stone-950/50 border border-stone-800/80 rounded-xl px-3 py-2 font-lore">
              <strong className="text-amber-300 font-sans">{heroTemplate.abilityName} :</strong>{' '}
              {heroTemplate.abilityText}
            </div>
          )}

          {/* 5 Stats Quick-Test Buttons */}
          <div className="grid grid-cols-5 gap-1.5">
            {(Object.keys(STAT_LABELS) as StatKey[]).map((key) => {
              const info = STAT_LABELS[key];
              const isSelected = testStat === key;
              return (
                <button
                  key={key}
                  onClick={() => {
                    setTestStat(key);
                    setSubTab('play');
                  }}
                  className={`py-2 px-1 rounded-xl border text-center transition ${
                    isSelected
                      ? 'bg-amber-600/20 border-amber-400/60 shadow-sm'
                      : 'bg-stone-900/70 border-stone-800 hover:border-stone-600'
                  }`}
                >
                  <div className="text-[10px] font-bold tracking-wider uppercase" style={{ color: info.color }}>
                    {info.short}
                  </div>
                  <div className="font-display text-lg font-bold text-stone-100 leading-tight">
                    {hero.stats[key]}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Last Stand Warning */}
          {(isLastStandDamage || isLastStandFear) && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 font-semibold">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>
                DERNIER COMBAT ! ({isLastStandDamage ? 'Limite de Dégâts atteinte' : ''}
                {isLastStandDamage && isLastStandFear ? ' & ' : ''}
                {isLastStandFear ? 'Limite de Peurs atteinte' : ''})
              </span>
            </div>
          )}
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1 bg-stone-950/80 border border-stone-800 rounded-xl p-1">
          {[
            { id: 'play', label: 'Tests & Deck', icon: Sparkles },
            { id: 'afflictions', label: `Dégâts/Peurs (${hero.damageCards.length}/${hero.fearCards.length})`, icon: Heart },
            { id: 'equipment', label: `Équip. (${hero.equipment.length})`, icon: Swords },
            { id: 'deckbuilder', label: `Cartes (${hero.deck.length + hero.discard.length + hero.prepared.length})`, icon: BookOpen },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id as HeroSubTab)}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition ${
                  subTab === t.id
                    ? 'bg-amber-600/25 text-amber-100 border border-amber-500/40'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* SUB-TAB 1: PLAY (SKILL TEST + RALLY + PREPARED + SCOUT) */}
        {subTab === 'play' && (
          <div className="space-y-4">
            {/* Skill Test Launcher & Active Result */}
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-display text-sm font-bold text-amber-200">
                  Test de {STAT_LABELS[testStat].name} ({Math.max(1, hero.stats[testStat] + testModifier)} carte
                  {Math.max(1, hero.stats[testStat] + testModifier) > 1 ? 's' : ''})
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-stone-400">Bonus :</span>
                  <button
                    onClick={() => setTestModifier((m) => Math.max(-3, m - 1))}
                    className="w-6 h-6 rounded bg-stone-800 hover:bg-stone-700 text-xs font-bold"
                  >
                    -
                  </button>
                  <span className="text-xs font-mono text-amber-200 min-w-[24px] text-center">
                    {testModifier >= 0 ? `+${testModifier}` : testModifier}
                  </span>
                  <button
                    onClick={() => setTestModifier((m) => Math.min(6, m + 1))}
                    className="w-6 h-6 rounded bg-stone-800 hover:bg-stone-700 text-xs font-bold"
                  >
                    +
                  </button>
                  <button
                    onClick={() => handleRunSkillTest()}
                    className="ml-2 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition"
                  >
                    Piocher le test
                  </button>
                </div>
              </div>

              {/* Active Test Results */}
              {hero.activeTest && (
                <div className="rounded-xl bg-stone-950/75 border border-amber-500/35 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="px-3 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-display font-bold text-base">
                        ★ {testSuccesses} Succès
                      </div>
                      {testFatesAvailable > 0 && (
                        <button
                          onClick={handleConvertFate}
                          disabled={hero.inspiration <= 0}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 disabled:opacity-40 border border-emerald-400/50 text-emerald-200 text-xs font-semibold transition"
                        >
                          <Leaf className="w-3.5 h-3.5" />
                          Convertir 1 Destin (-1 Insp.)
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={handleDrawExtraTestCard}
                        className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-200"
                      >
                        +1 carte
                      </button>
                      <button
                        onClick={handleFinishTest}
                        className="px-3 py-1 rounded-lg bg-amber-600/30 hover:bg-amber-600/45 border border-amber-500/50 text-amber-100 text-xs font-semibold"
                      >
                        Terminer (→ Défausse)
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {hero.activeTest.revealedCards.map((card) => (
                      <div
                        key={card.uid}
                        className="p-2.5 rounded-xl bg-stone-900/90 border border-stone-700/80 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-stone-100 truncate">{card.name}</div>
                          <div className="text-[11px] text-stone-400 mt-0.5 leading-snug">{card.effect}</div>
                        </div>
                        <div className="shrink-0">{renderSymbolBadge(card.symbol)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Deck Controls: Rally, Scout, Shuffle */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={handleStartRally}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 border border-amber-500/40 text-amber-200 text-xs font-semibold transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Phase de Ralliement (Mélanger + Préparer)
                </button>
                <button
                  onClick={() => handleScout(1)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-200"
                >
                  <Eye className="w-3.5 h-3.5 text-sky-400" />
                  Éclairer 1
                </button>
                <button
                  onClick={() => handleScout(2)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-200"
                >
                  <Eye className="w-3.5 h-3.5 text-sky-400" />
                  Éclairer 2
                </button>
                <button
                  onClick={() =>
                    updateHero((h) => ({ ...h, deck: shuffle([...h.deck, ...h.discard]), discard: [] }))
                  }
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-300"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Mélanger Défausse
                </button>
              </div>
            </div>

            {/* Active Rally Panel */}
            {hero.rallyState && (
              <div className="parchment-panel gold-border-glow rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-display text-sm font-bold text-amber-200">
                      Phase de Ralliement — Choisissez une carte à Préparer
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Préparez jusqu’à 1 carte (max 4 préparées), puis replacez le reste dessus ou dessous la pioche.
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      updateHero((h) =>
                        h.rallyState
                          ? { ...h, deck: [...h.rallyState.drawnCards, ...h.deck], rallyState: null }
                          : h
                      )
                    }
                    className="text-xs text-stone-400 hover:text-white"
                  >
                    Tout remettre dessus
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {hero.rallyState.drawnCards.map((card) => (
                    <div key={card.uid} className="p-3 rounded-xl bg-stone-900 border border-amber-500/35 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-100">{card.name}</span>
                        {renderSymbolBadge(card.symbol)}
                      </div>
                      <p className="text-[11px] text-stone-300 leading-snug">{card.effect}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {card.category !== 'weakness' && hero.prepared.length < 4 && (
                          <button
                            onClick={() => handleRallyPrepare(card.uid)}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-[11px]"
                          >
                            Préparer
                          </button>
                        )}
                        <button
                          onClick={() => handleRallyReturnCard(card.uid, 'top')}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-200"
                        >
                          <ArrowUpToLine className="w-3 h-3" />
                          Dessus
                        </button>
                        <button
                          onClick={() => handleRallyReturnCard(card.uid, 'bottom')}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-200"
                        >
                          <ArrowDownToLine className="w-3 h-3" />
                          Dessous
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Scout Panel */}
            {scoutCards && (
              <div className="parchment-panel rounded-2xl p-4 border-sky-500/40 space-y-3">
                <div className="font-display text-sm font-bold text-sky-200">
                  Éclairer — Cartes du dessus du deck
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {scoutCards.map((card) => (
                    <div key={card.uid} className="p-3 rounded-xl bg-stone-900 border border-sky-500/30 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-stone-100">{card.name}</span>
                        {renderSymbolBadge(card.symbol)}
                      </div>
                      <p className="text-[11px] text-stone-400">{card.effect}</p>
                      <div className="flex flex-wrap gap-1">
                        {card.category !== 'weakness' && hero.prepared.length < 4 && (
                          <button
                            onClick={() => handleScoutResolve(card.uid, 'prepare')}
                            className="px-2 py-1 rounded bg-amber-600/30 hover:bg-amber-600/50 text-amber-200 text-[11px] font-semibold"
                          >
                            Préparer
                          </button>
                        )}
                        <button
                          onClick={() => handleScoutResolve(card.uid, 'top')}
                          className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-200"
                        >
                          Dessus
                        </button>
                        <button
                          onClick={() => handleScoutResolve(card.uid, 'bottom')}
                          className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-200"
                        >
                          Dessous
                        </button>
                        <button
                          onClick={() => handleScoutResolve(card.uid, 'discard')}
                          className="px-2 py-1 rounded bg-red-950/60 hover:bg-red-900/60 text-[11px] text-red-200"
                        >
                          Défausser
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Prepared Cards (max 4) */}
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-amber-200">
                  Cartes Préparées ({hero.prepared.length}/4)
                </h3>
                <span className="text-[11px] text-stone-400">Effets actifs ou déclenchables</span>
              </div>

              {hero.prepared.length === 0 ? (
                <div className="text-xs text-stone-500 text-center py-5 border border-dashed border-stone-800 rounded-xl">
                  Aucune carte préparée. Utilisez la <strong>Phase de Ralliement</strong> ou <strong>Éclairer</strong> pour préparer des compétences.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {hero.prepared.map((card) => (
                    <div
                      key={card.uid}
                      className="p-3 rounded-xl bg-stone-900/90 border border-amber-500/35 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-amber-100">{card.name}</span>
                          {renderSymbolBadge(card.symbol)}
                        </div>
                        <p className="text-[11px] text-stone-300 mt-1 leading-snug">{card.effect}</p>
                      </div>
                      <button
                        onClick={() => handleDiscardPrepared(card.uid)}
                        className="w-full py-1 rounded-lg bg-stone-800 hover:bg-amber-600/25 border border-stone-700 hover:border-amber-500/40 text-[11px] font-medium text-stone-200 transition"
                      >
                        Utiliser / Défausser
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB 2: DAMAGE & FEAR */}
        {subTab === 'afflictions' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Damage */}
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-red-400" />
                  <h3 className="font-display text-sm font-bold text-red-200">
                    Dégâts ({hero.damageCards.length}/{hero.maxDamage})
                  </h3>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() =>
                      updateHero((h) => ({
                        ...h,
                        damageCards: [...h.damageCards, drawRandomAffliction('damage', false)],
                      }))
                    }
                    className="px-2 py-1 rounded-lg bg-red-950/60 hover:bg-red-900/70 border border-red-500/40 text-[11px] text-red-200"
                  >
                    + Caché
                  </button>
                  <button
                    onClick={() =>
                      updateHero((h) => ({
                        ...h,
                        damageCards: [...h.damageCards, drawRandomAffliction('damage', true)],
                      }))
                    }
                    className="px-2 py-1 rounded-lg bg-red-700/40 hover:bg-red-700/60 border border-red-400/50 text-[11px] text-red-100 font-semibold"
                  >
                    + Visible
                  </button>
                </div>
              </div>

              {hero.damageCards.length === 0 ? (
                <div className="text-xs text-stone-500 text-center py-6 border border-dashed border-stone-800 rounded-xl">
                  Aucun dégât subi.
                </div>
              ) : (
                <div className="space-y-2">
                  {hero.damageCards.map((d) => (
                    <div
                      key={d.uid}
                      className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${
                        d.faceUp
                          ? 'bg-red-950/40 border-red-500/50'
                          : 'bg-stone-900/80 border-stone-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-red-200">
                          {d.faceUp ? d.name : 'Dégât (Face cachée)'}
                        </div>
                        {d.faceUp && <div className="text-[11px] text-stone-300 mt-0.5">{d.effect}</div>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() =>
                            updateHero((h) => ({
                              ...h,
                              damageCards: h.damageCards.map((c) =>
                                c.uid === d.uid ? { ...c, faceUp: !c.faceUp } : c
                              ),
                            }))
                          }
                          className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-[10px] text-stone-300"
                        >
                          {d.faceUp ? 'Cacher' : 'Révéler'}
                        </button>
                        <button
                          onClick={() =>
                            updateHero((h) => ({
                              ...h,
                              damageCards: h.damageCards.filter((c) => c.uid !== d.uid),
                            }))
                          }
                          className="p-1 rounded bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300"
                          title="Soigner / Défausser"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Fear */}
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Brain className="w-4 h-4 text-purple-400" />
                  <h3 className="font-display text-sm font-bold text-purple-200">
                    Peurs ({hero.fearCards.length}/{hero.maxFear})
                  </h3>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() =>
                      updateHero((h) => ({
                        ...h,
                        fearCards: [...h.fearCards, drawRandomAffliction('fear', false)],
                      }))
                    }
                    className="px-2 py-1 rounded-lg bg-purple-950/60 hover:bg-purple-900/70 border border-purple-500/40 text-[11px] text-purple-200"
                  >
                    + Cachée
                  </button>
                  <button
                    onClick={() =>
                      updateHero((h) => ({
                        ...h,
                        fearCards: [...h.fearCards, drawRandomAffliction('fear', true)],
                      }))
                    }
                    className="px-2 py-1 rounded-lg bg-purple-700/40 hover:bg-purple-700/60 border border-purple-400/50 text-[11px] text-purple-100 font-semibold"
                  >
                    + Visible
                  </button>
                </div>
              </div>

              {hero.fearCards.length === 0 ? (
                <div className="text-xs text-stone-500 text-center py-6 border border-dashed border-stone-800 rounded-xl">
                  Aucune peur subie.
                </div>
              ) : (
                <div className="space-y-2">
                  {hero.fearCards.map((f) => (
                    <div
                      key={f.uid}
                      className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${
                        f.faceUp
                          ? 'bg-purple-950/40 border-purple-500/50'
                          : 'bg-stone-900/80 border-stone-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-purple-200">
                          {f.faceUp ? f.name : 'Peur (Face cachée)'}
                        </div>
                        {f.faceUp && <div className="text-[11px] text-stone-300 mt-0.5">{f.effect}</div>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() =>
                            updateHero((h) => ({
                              ...h,
                              fearCards: h.fearCards.map((c) =>
                                c.uid === f.uid ? { ...c, faceUp: !c.faceUp } : c
                              ),
                            }))
                          }
                          className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-[10px] text-stone-300"
                        >
                          {f.faceUp ? 'Cacher' : 'Révéler'}
                        </button>
                        <button
                          onClick={() =>
                            updateHero((h) => ({
                              ...h,
                              fearCards: h.fearCards.filter((c) => c.uid !== f.uid),
                            }))
                          }
                          className="p-1 rounded bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300"
                          title="Apaiser / Défausser"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB 3: EQUIPMENT */}
        {subTab === 'equipment' && (
          <div className="parchment-panel rounded-2xl p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {hero.equipment.map((item) => (
                <div
                  key={item.uid}
                  className="p-3 rounded-xl bg-stone-900/85 border border-stone-800 flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-amber-100">{item.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                        Niv. {['I', 'II', 'III', 'IV'][Math.min(3, item.tier - 1)]}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-400 mt-0.5">{item.effect}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() =>
                        updateHero((h) => ({
                          ...h,
                          equipment: h.equipment.map((eq) =>
                            eq.uid === item.uid ? { ...eq, tier: eq.tier >= 4 ? 1 : eq.tier + 1 } : eq
                          ),
                        }))
                      }
                      className="px-1.5 py-1 rounded bg-stone-800 hover:bg-amber-600/30 text-[10px] text-amber-200"
                      title="Améliorer niveau"
                    >
                      ↑
                    </button>
                    <button
                      onClick={() =>
                        updateHero((h) => ({
                          ...h,
                          equipment: h.equipment.filter((eq) => eq.uid !== item.uid),
                        }))
                      }
                      className="p-1 rounded text-stone-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add equipment */}
            <div className="pt-3 border-t border-stone-800 space-y-2">
              <div className="text-xs font-semibold text-amber-200">Ajouter un objet / arme / monture</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={newGearName}
                  onChange={(e) => setNewGearName(e.target.value)}
                  placeholder="Nom (ex: Andúril, Destrier...)"
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-100 outline-none"
                />
                <select
                  value={newGearSlot}
                  onChange={(e) => setNewGearSlot(e.target.value as EquipmentItem['slot'])}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-200 outline-none"
                >
                  <option value="weapon">Arme</option>
                  <option value="armor">Armure</option>
                  <option value="trinket">Accessoire</option>
                  <option value="mount">Monture</option>
                </select>
                <input
                  value={newGearEffect}
                  onChange={(e) => setNewGearEffect(e.target.value)}
                  placeholder="Effet / mots-clés..."
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-100 outline-none"
                />
              </div>
              <button
                onClick={() => {
                  if (!newGearName.trim()) return;
                  updateHero((h) => ({
                    ...h,
                    equipment: [
                      ...h.equipment,
                      {
                        uid: uid(),
                        name: newGearName.trim(),
                        slot: newGearSlot,
                        tier: 1,
                        effect: newGearEffect.trim() || 'Objet équipé.',
                        equipped: true,
                      },
                    ],
                  }));
                  setNewGearName('');
                  setNewGearEffect('');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/40 text-amber-100 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter à l’équipement
              </button>
            </div>
          </div>
        )}

        {/* SUB-TAB 4: DECKBUILDER (UPGRADES, TITLES, WEAKNESSES, CUSTOM CARDS) */}
        {subTab === 'deckbuilder' && (
          <div className="space-y-4">
            {/* Role Upgrades */}
            {roleTemplate && roleTemplate.upgradeCards.length > 0 && (
              <div className="parchment-panel rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-amber-200">
                  Améliorations du rôle {roleTemplate.name} (XP disponibles : {hero.xp})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {roleTemplate.upgradeCards.map((u) => (
                    <div
                      key={u.id}
                      className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 flex items-start justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-stone-100">{u.name}</span>
                          {renderSymbolBadge(u.symbol)}
                        </div>
                        <div className="text-[11px] text-stone-400 mt-0.5">{u.effect}</div>
                      </div>
                      <button
                        onClick={() =>
                          updateHero((h) => ({
                            ...h,
                            xp: Math.max(0, h.xp - u.xpCost),
                            discard: [
                              ...h.discard,
                              {
                                uid: uid(),
                                templateId: u.id,
                                name: u.name,
                                category: 'role',
                                symbol: u.symbol,
                                xpCost: u.xpCost,
                                trait: u.trait,
                                effect: u.effect,
                                roleId: roleTemplate.id,
                              },
                            ],
                          }))
                        }
                        className="shrink-0 px-2 py-1 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/40 text-[11px] font-bold text-amber-200"
                      >
                        +{u.xpCost} XP
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Add Weakness or Title */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="parchment-panel rounded-2xl p-4 space-y-2">
                <div className="text-xs font-bold text-red-300">Ajouter une Faiblesse</div>
                <div className="flex flex-wrap gap-1.5">
                  {WEAKNESS_CARDS.map((w) => (
                    <button
                      key={w.id}
                      onClick={() =>
                        updateHero((h) => ({
                          ...h,
                          discard: [
                            ...h.discard,
                            {
                              uid: uid(),
                              templateId: w.id,
                              name: w.name,
                              category: 'weakness',
                              symbol: 'none',
                              xpCost: 0,
                              effect: w.effect,
                            },
                          ],
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-red-950/50 hover:bg-red-900/60 border border-red-500/35 text-xs text-red-200"
                    >
                      + {w.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="parchment-panel rounded-2xl p-4 space-y-2">
                <div className="text-xs font-bold text-amber-300">Ajouter un Titre</div>
                <div className="flex flex-wrap gap-1.5">
                  {TITLE_CARDS.map((t) => (
                    <button
                      key={t.id}
                      onClick={() =>
                        updateHero((h) => ({
                          ...h,
                          discard: [
                            ...h.discard,
                            {
                              uid: uid(),
                              templateId: t.id,
                              name: t.name,
                              category: 'title',
                              symbol: t.symbol,
                              xpCost: 0,
                              effect: t.effect,
                            },
                          ],
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-amber-950/50 hover:bg-amber-900/60 border border-amber-500/35 text-xs text-amber-200"
                    >
                      + {t.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Custom Skill Card */}
            <div className="parchment-panel rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-stone-200">Créer une carte personnalisée (extension / maison)</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={customCardName}
                  onChange={(e) => setCustomCardName(e.target.value)}
                  placeholder="Nom de la carte..."
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-100 outline-none"
                />
                <select
                  value={customCardSymbol}
                  onChange={(e) => setCustomCardSymbol(e.target.value as CardSymbol)}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-200 outline-none"
                >
                  <option value="success">★ Succès</option>
                  <option value="fate">🍃 Destin</option>
                  <option value="none">○ Vierge</option>
                </select>
                <input
                  value={customCardEffect}
                  onChange={(e) => setCustomCardEffect(e.target.value)}
                  placeholder="Effet de la carte..."
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-100 outline-none"
                />
              </div>
              <button
                onClick={() => {
                  if (!customCardName.trim()) return;
                  updateHero((h) => ({
                    ...h,
                    discard: [
                      ...h.discard,
                      {
                        uid: uid(),
                        templateId: `custom_${Date.now()}`,
                        name: customCardName.trim(),
                        category: 'custom',
                        symbol: customCardSymbol,
                        xpCost: 0,
                        effect: customCardEffect.trim() || 'Carte personnalisée.',
                      },
                    ],
                  }));
                  setCustomCardName('');
                  setCustomCardEffect('');
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/40 text-amber-100 text-xs font-semibold"
              >
                + Ajouter au deck
              </button>
            </div>

            {/* Full Card List */}
            <div className="parchment-panel rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-stone-300">
                Composition complète du deck ({hero.deck.length + hero.discard.length + hero.prepared.length} cartes)
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {[
                  ...hero.prepared.map((c) => ({ ...c, zone: 'Préparée' })),
                  ...hero.deck.map((c) => ({ ...c, zone: 'Pioche' })),
                  ...hero.discard.map((c) => ({ ...c, zone: 'Défausse' })),
                ].map((card) => (
                  <div
                    key={card.uid}
                    className="px-2.5 py-1.5 rounded-lg bg-stone-900/75 border border-stone-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-400 shrink-0">
                        {card.zone}
                      </span>
                      <span className="font-medium text-stone-100 truncate">{card.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {renderSymbolBadge(card.symbol)}
                      <button
                        onClick={() =>
                          updateHero((h) => ({
                            ...h,
                            deck: h.deck.filter((c) => c.uid !== card.uid),
                            discard: h.discard.filter((c) => c.uid !== card.uid),
                            prepared: h.prepared.filter((c) => c.uid !== card.uid),
                          }))
                        }
                        className="text-stone-500 hover:text-red-400"
                        title="Retirer du deck"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Hero Modal */}
      {showAddHeroModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-amber-200">
                Recruter un Héros dans la Troupe
              </h3>
              <button
                onClick={() => setShowAddHeroModal(false)}
                className="text-stone-400 hover:text-white px-2 py-1"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {HERO_CATALOG.map((h) => {
                const alreadyIn = party.some((m) => m.heroId === h.id);
                return (
                  <button
                    key={h.id}
                    disabled={alreadyIn}
                    onClick={() => handleAddHeroToParty(h.id)}
                    className="p-3 rounded-xl bg-stone-900 hover:bg-amber-950/30 disabled:opacity-40 border border-stone-800 hover:border-amber-500/40 text-left transition flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-bold text-amber-100 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: h.color }} />
                        {h.name}
                      </div>
                      <div className="text-[10px] text-stone-400">
                        {h.title} • {EXPANSIONS[h.expansion].short}
                      </div>
                    </div>
                    <Shield className="w-4 h-4 text-amber-400/60" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
