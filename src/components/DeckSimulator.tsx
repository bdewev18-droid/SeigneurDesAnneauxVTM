import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Shuffle,
  Eye,
  Heart,
  Brain,
  Plus,
  Trash2,
  Leaf,
  RotateCcw,
  Swords,
  BookOpen,
  AlertTriangle,
  Award,
  UserPlus,
  X,
  ArrowDownToLine,
  ArrowUpToLine,
  Search,
} from 'lucide-react';
import {
  CardSymbol,
  EquipmentItem,
  GameSession,
  HeroState,
  SkillCard,
  SkillCardCategory,
  StatKey,
} from '../types/game';
import { EXPANSIONS, STAT_LABELS } from '../data/expansions';
import { getHeroTemplate, HERO_CATALOG } from '../data/heroes';
import { ROLE_CATALOG } from '../data/roles';
import { OFFICIAL_EQUIPMENT, OFFICIAL_SKILL_CARDS } from '../data/lexiconData';
import {
  createHeroState,
  drawRandomAffliction,
  lexiconToSkillCard,
  shuffle,
  uid,
} from '../lib/gameFactory';
import { Language, UI_TEXT } from '../lib/i18n';
import { SkillCardView } from './SkillCardView';

interface DeckSimulatorProps {
  session: GameSession;
  onUpdateSession: (updater: (s: GameSession) => GameSession) => void;
  compact?: boolean;
  lang: Language;
}

type HeroSubTab = 'play' | 'afflictions' | 'equipment' | 'deckbuilder';

export const DeckSimulator: React.FC<DeckSimulatorProps> = ({
  session,
  onUpdateSession,
  compact = false,
  lang,
}) => {
  const ui = UI_TEXT[lang];
  const { party } = session;
  const [selectedHeroUid, setSelectedHeroUid] = useState<string>(party[0]?.uid || '');
  const [subTab, setSubTab] = useState<HeroSubTab>('play');

  // Test setup
  const [testStat, setTestStat] = useState<StatKey>('might');
  const [testModifier, setTestModifier] = useState<number>(0);

  // Scout panel
  const [scoutCards, setScoutCards] = useState<SkillCard[] | null>(null);

  // Add Hero Modal
  const [showAddHeroModal, setShowAddHeroModal] = useState(false);

  // Lexicon search states
  const [lexiconQuery, setLexiconQuery] = useState('');
  const [lexiconCategory, setLexiconCategory] = useState<SkillCardCategory | 'all'>('role');
  const [equipQuery, setEquipQuery] = useState('');
  const [equipSlotFilter, setEquipSlotFilter] = useState<EquipmentItem['slot'] | 'all'>('all');

  // Custom Card & Equipment forms
  const [customCardName, setCustomCardName] = useState('');
  const [customCardSymbol, setCustomCardSymbol] = useState<CardSymbol>('success');
  const [customCardEffect, setCustomCardEffect] = useState('');

  const hero = useMemo(
    () => party.find((h) => h.uid === selectedHeroUid) || party[0] || null,
    [party, selectedHeroUid]
  );

  const heroTemplate = hero ? getHeroTemplate(hero.heroId) : undefined;

  const updateHero = (updater: (h: HeroState) => HeroState) => {
    if (!hero) return;
    onUpdateSession((s) => ({
      ...s,
      party: s.party.map((h) => (h.uid === hero.uid ? updater(h) : h)),
    }));
  };

  const drawCardsFromHero = (
    h: HeroState,
    count: number
  ): { drawn: SkillCard[]; deck: SkillCard[]; discard: SkillCard[] } => {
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
    if (!confirm(lang === 'en' ? 'Remove this hero from the party?' : 'Retirer ce héros de la troupe ?')) return;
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

  const filteredLexiconSkills = useMemo(() => {
    const q = lexiconQuery.trim().toLowerCase();
    return OFFICIAL_SKILL_CARDS.filter((c) => {
      if (lexiconCategory !== 'all' && c.category !== lexiconCategory) return false;
      if (!q) return true;
      return (
        c.nameEn.toLowerCase().includes(q) ||
        c.nameFr.toLowerCase().includes(q) ||
        c.owner.toLowerCase().includes(q) ||
        c.abilityEn.toLowerCase().includes(q) ||
        c.abilityFr.toLowerCase().includes(q)
      );
    }).slice(0, 36);
  }, [lexiconCategory, lexiconQuery]);

  const filteredLexiconEquipment = useMemo(() => {
    const q = equipQuery.trim().toLowerCase();
    return OFFICIAL_EQUIPMENT.filter((eq) => {
      if (equipSlotFilter !== 'all' && eq.slot !== equipSlotFilter) return false;
      if (!q) return true;
      return (
        eq.nameEn.toLowerCase().includes(q) ||
        eq.itemGroup.toLowerCase().includes(q) ||
        eq.abilityEn.toLowerCase().includes(q) ||
        eq.abilityFr.toLowerCase().includes(q)
      );
    }).slice(0, 36);
  }, [equipQuery, equipSlotFilter]);

  if (!hero) {
    return <div className="p-8 text-center text-stone-400">Aucun héros dans la troupe.</div>;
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

  const heroDisplayName =
    lang === 'en' ? heroTemplate?.nameEn || hero.name : heroTemplate?.name || hero.name;
  const heroAbilityText =
    lang === 'en'
      ? heroTemplate?.abilityTextEn || heroTemplate?.abilityText
      : heroTemplate?.abilityText;

  return (
    <div className="h-full flex flex-col bg-[#101310] overflow-hidden">
      {/* Party Strip with Real Hero Portraits */}
      <div className="shrink-0 border-b border-amber-500/20 bg-stone-950/80 px-3 py-2 flex items-center gap-2 overflow-x-auto">
        {party.map((member) => {
          const tpl = getHeroTemplate(member.heroId);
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
              className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-left transition flex items-center gap-2 ${
                active
                  ? 'bg-amber-600/20 border-amber-400/60 text-amber-100 shadow-sm'
                  : 'bg-stone-900/70 border-stone-800 text-stone-300 hover:border-stone-600'
              }`}
            >
              {tpl?.portrait ? (
                <img
                  src={tpl.portrait}
                  alt={member.name}
                  className="w-8 h-8 rounded-full object-cover object-top border border-amber-400/60 shrink-0"
                />
              ) : (
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-display font-bold text-white shrink-0 border border-white/25"
                  style={{ backgroundColor: member.color }}
                >
                  {member.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="leading-tight">
                <div className="text-xs font-bold flex items-center gap-1">
                  {lang === 'en' ? tpl?.nameEn || member.name : tpl?.name || member.name}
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
            {!compact && <span>{lang === 'en' ? 'Hero' : 'Héros'}</span>}
          </button>
        )}
      </div>

      {/* Main Scrollable Hero Area */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
        {/* Hero Card Header (Authentic Hero Sheet with Portrait) */}
        <div className="parchment-panel rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {heroTemplate?.portrait ? (
                <div className="w-16 h-20 rounded-xl overflow-hidden border-2 border-amber-400/65 shadow-lg shrink-0 bg-stone-950">
                  <img
                    src={heroTemplate.portrait}
                    alt={heroDisplayName}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              ) : (
                <div
                  style={{ backgroundColor: hero.color }}
                  className="w-14 h-16 rounded-xl border-2 border-amber-300/60 flex items-center justify-center font-display text-lg font-bold text-white shadow-lg"
                >
                  {hero.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-amber-100">{heroDisplayName}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <select
                    value={hero.roleId}
                    onChange={(e) => updateHero((h) => ({ ...h, roleId: e.target.value }))}
                    className="bg-stone-900 border border-stone-700 rounded-lg px-2 py-0.5 text-xs text-amber-200 outline-none"
                  >
                    {ROLE_CATALOG.map((r) => (
                      <option key={r.id} value={r.id}>
                        {lang === 'en' ? `Role: ${r.name}` : `Rôle : ${r.name}`}
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-stone-400">
                    {lang === 'en' ? 'Deck' : 'Pioche'}: <strong className="text-amber-200">{hero.deck.length}</strong> •{' '}
                    {lang === 'en' ? 'Discard' : 'Défausse'}: <strong className="text-stone-200">{hero.discard.length}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Inspiration, Actions, XP */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-950/40 border border-amber-500/35 text-xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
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

              <button
                onClick={() =>
                  updateHero((h) => ({
                    ...h,
                    actionsRemaining: h.actionsRemaining === 0 ? 2 : h.actionsRemaining - 1,
                  }))
                }
                className="px-2.5 py-1.5 rounded-xl bg-emerald-950/40 border border-emerald-500/35 text-xs text-emerald-200 hover:bg-emerald-900/40 transition"
              >
                Actions: <strong>{hero.actionsRemaining}/2</strong>
              </button>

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
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {heroAbilityText && (
            <div className="text-xs text-stone-200/95 bg-stone-950/60 border border-amber-500/20 rounded-xl px-3 py-2 font-lore leading-snug">
              <strong className="text-amber-300 font-sans">
                {lang === 'en' ? 'Hero Ability:' : 'Capacité :'}
              </strong>{' '}
              {heroAbilityText}
            </div>
          )}

          {/* 5 Stats */}
          <div className="grid grid-cols-5 gap-1.5">
            {(Object.keys(STAT_LABELS) as StatKey[]).map((key) => {
              const info = STAT_LABELS[key];
              const isSelected = testStat === key;
              const enShort = key.slice(0, 3).toUpperCase();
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
                    {lang === 'en' ? enShort : info.short}
                  </div>
                  <div className="font-display text-lg font-bold text-stone-100 leading-tight">
                    {hero.stats[key]}
                  </div>
                </button>
              );
            })}
          </div>

          {(isLastStandDamage || isLastStandFear) && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 font-semibold">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{ui.lastStand}</span>
            </div>
          )}
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1 bg-stone-950/80 border border-stone-800 rounded-xl p-1">
          {[
            { id: 'play', label: ui.testsAndDeck, icon: Sparkles },
            { id: 'afflictions', label: `${ui.damage}/${ui.fear} (${hero.damageCards.length}/${hero.fearCards.length})`, icon: Heart },
            { id: 'equipment', label: `${ui.equipment} (${hero.equipment.length})`, icon: Swords },
            { id: 'deckbuilder', label: `${ui.deckAndLexicon} (${hero.deck.length + hero.discard.length + hero.prepared.length})`, icon: BookOpen },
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

        {/* SUB-TAB 1: PLAY */}
        {subTab === 'play' && (
          <div className="space-y-4">
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-display text-sm font-bold text-amber-200">
                  {ui.skillTest} {lang === 'en' ? testStat.toUpperCase() : STAT_LABELS[testStat].name} (
                  {Math.max(1, hero.stats[testStat] + testModifier)})
                </div>
                <div className="flex items-center gap-1.5">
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
                    {ui.drawTest}
                  </button>
                </div>
              </div>

              {/* Active Test Revealed Cards (Authentic Card Format) */}
              {hero.activeTest && (
                <div className="rounded-xl bg-stone-950/75 border border-amber-500/35 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="px-3 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-display font-bold text-base">
                        ★ {testSuccesses} {ui.success}
                      </div>
                      {testFatesAvailable > 0 && (
                        <button
                          onClick={handleConvertFate}
                          disabled={hero.inspiration <= 0}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 disabled:opacity-40 border border-emerald-400/50 text-emerald-200 text-xs font-semibold transition"
                        >
                          <Leaf className="w-3.5 h-3.5" />
                          {ui.convertFate}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={handleDrawExtraTestCard}
                        className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-200"
                      >
                        +1
                      </button>
                      <button
                        onClick={handleFinishTest}
                        className="px-3 py-1 rounded-lg bg-amber-600/30 hover:bg-amber-600/45 border border-amber-500/50 text-amber-100 text-xs font-semibold"
                      >
                        {ui.finishTest}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {hero.activeTest.revealedCards.map((card) => (
                      <SkillCardView key={card.uid} card={card} lang={lang} heroColor={hero.color} compact />
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Deck Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={handleStartRally}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 border border-amber-500/40 text-amber-200 text-xs font-semibold transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {ui.rallyBtn}
                </button>
                <button
                  onClick={() => handleScout(1)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-200"
                >
                  <Eye className="w-3.5 h-3.5 text-sky-400" />
                  {ui.scout} 1
                </button>
                <button
                  onClick={() => handleScout(2)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-200"
                >
                  <Eye className="w-3.5 h-3.5 text-sky-400" />
                  {ui.scout} 2
                </button>
                <button
                  onClick={() =>
                    updateHero((h) => ({ ...h, deck: shuffle([...h.deck, ...h.discard]), discard: [] }))
                  }
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-300"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  {ui.shuffleDiscard}
                </button>
              </div>
            </div>

            {/* Active Rally Panel */}
            {hero.rallyState && (
              <div className="parchment-panel gold-border-glow rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-display text-sm font-bold text-amber-200">
                    {ui.phaseRally}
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
                    {lang === 'en' ? 'Put all on top' : 'Tout remettre dessus'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {hero.rallyState.drawnCards.map((card) => (
                    <SkillCardView
                      key={card.uid}
                      card={card}
                      lang={lang}
                      heroColor={hero.color}
                      actions={
                        <>
                          {card.category !== 'weakness' && hero.prepared.length < 4 && (
                            <button
                              onClick={() => handleRallyPrepare(card.uid)}
                              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-[11px]"
                            >
                              {ui.prepare}
                            </button>
                          )}
                          <button
                            onClick={() => handleRallyReturnCard(card.uid, 'top')}
                            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-200"
                          >
                            <ArrowUpToLine className="w-3 h-3" />
                            {ui.topDeck}
                          </button>
                          <button
                            onClick={() => handleRallyReturnCard(card.uid, 'bottom')}
                            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-200"
                          >
                            <ArrowDownToLine className="w-3 h-3" />
                            {ui.bottomDeck}
                          </button>
                        </>
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Active Scout Panel */}
            {scoutCards && (
              <div className="parchment-panel rounded-2xl p-4 border-sky-500/40 space-y-3">
                <div className="font-display text-sm font-bold text-sky-200">{ui.scout}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {scoutCards.map((card) => (
                    <SkillCardView
                      key={card.uid}
                      card={card}
                      lang={lang}
                      heroColor={hero.color}
                      actions={
                        <>
                          {card.category !== 'weakness' && hero.prepared.length < 4 && (
                            <button
                              onClick={() => handleScoutResolve(card.uid, 'prepare')}
                              className="px-2 py-1 rounded bg-amber-600/30 hover:bg-amber-600/50 text-amber-200 text-[11px] font-semibold"
                            >
                              {ui.prepare}
                            </button>
                          )}
                          <button
                            onClick={() => handleScoutResolve(card.uid, 'top')}
                            className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-200"
                          >
                            {ui.topDeck}
                          </button>
                          <button
                            onClick={() => handleScoutResolve(card.uid, 'bottom')}
                            className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-200"
                          >
                            {ui.bottomDeck}
                          </button>
                          <button
                            onClick={() => handleScoutResolve(card.uid, 'discard')}
                            className="px-2 py-1 rounded bg-red-950/60 hover:bg-red-900/60 text-[11px] text-red-200"
                          >
                            {lang === 'en' ? 'Discard' : 'Défausser'}
                          </button>
                        </>
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Prepared Cards (Authentic Card Format) */}
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-amber-200">
                  {ui.preparedCards} ({hero.prepared.length}/4)
                </h3>
              </div>

              {hero.prepared.length === 0 ? (
                <div className="text-xs text-stone-500 text-center py-5 border border-dashed border-stone-800 rounded-xl">
                  {lang === 'en'
                    ? 'No prepared cards yet. Use Rally Phase or Scout to prepare skills.'
                    : 'Aucune carte préparée. Utilisez la Phase de Ralliement ou Éclairer pour préparer des compétences.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {hero.prepared.map((card) => (
                    <SkillCardView
                      key={card.uid}
                      card={card}
                      lang={lang}
                      heroColor={hero.color}
                      actions={
                        <button
                          onClick={() => handleDiscardPrepared(card.uid)}
                          className="w-full py-1 rounded-lg bg-stone-800 hover:bg-amber-600/25 border border-stone-700 hover:border-amber-500/40 text-[11px] font-medium text-stone-200 transition"
                        >
                          {ui.useDiscard}
                        </button>
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB 2: DAMAGE & FEAR */}
        {subTab === 'afflictions' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-red-400" />
                  <h3 className="font-display text-sm font-bold text-red-200">
                    {ui.damage} ({hero.damageCards.length}/{hero.maxDamage})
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
                    + {lang === 'en' ? 'Facedown' : 'Caché'}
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
                    + {lang === 'en' ? 'Faceup' : 'Visible'}
                  </button>
                </div>
              </div>

              {hero.damageCards.length === 0 ? (
                <div className="text-xs text-stone-500 text-center py-6 border border-dashed border-stone-800 rounded-xl">
                  {lang === 'en' ? 'No damage.' : 'Aucun dégât subi.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {hero.damageCards.map((d) => (
                    <div
                      key={d.uid}
                      className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${
                        d.faceUp ? 'bg-red-950/40 border-red-500/50' : 'bg-stone-900/80 border-stone-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-red-200">
                          {d.faceUp
                            ? lang === 'en'
                              ? d.nameEn || d.name
                              : d.nameFr || d.name
                            : lang === 'en'
                            ? 'Damage (Facedown)'
                            : 'Dégât (Face cachée)'}
                        </div>
                        {d.faceUp && (
                          <div className="text-[11px] text-stone-300 mt-0.5 font-lore whitespace-pre-line">
                            {lang === 'en' ? d.effectEn || d.effect : d.effectFr || d.effect}
                          </div>
                        )}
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
                          {d.faceUp ? (lang === 'en' ? 'Flip' : 'Cacher') : lang === 'en' ? 'Reveal' : 'Révéler'}
                        </button>
                        <button
                          onClick={() =>
                            updateHero((h) => ({
                              ...h,
                              damageCards: h.damageCards.filter((c) => c.uid !== d.uid),
                            }))
                          }
                          className="p-1 rounded bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Brain className="w-4 h-4 text-purple-400" />
                  <h3 className="font-display text-sm font-bold text-purple-200">
                    {ui.fear} ({hero.fearCards.length}/{hero.maxFear})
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
                    + {lang === 'en' ? 'Facedown' : 'Cachée'}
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
                    + {lang === 'en' ? 'Faceup' : 'Visible'}
                  </button>
                </div>
              </div>

              {hero.fearCards.length === 0 ? (
                <div className="text-xs text-stone-500 text-center py-6 border border-dashed border-stone-800 rounded-xl">
                  {lang === 'en' ? 'No fear.' : 'Aucune peur subie.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {hero.fearCards.map((f) => (
                    <div
                      key={f.uid}
                      className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${
                        f.faceUp ? 'bg-purple-950/40 border-purple-500/50' : 'bg-stone-900/80 border-stone-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-purple-200">
                          {f.faceUp
                            ? lang === 'en'
                              ? f.nameEn || f.name
                              : f.nameFr || f.name
                            : lang === 'en'
                            ? 'Fear (Facedown)'
                            : 'Peur (Face cachée)'}
                        </div>
                        {f.faceUp && (
                          <div className="text-[11px] text-stone-300 mt-0.5 font-lore whitespace-pre-line">
                            {lang === 'en' ? f.effectEn || f.effect : f.effectFr || f.effect}
                          </div>
                        )}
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
                          {f.faceUp ? (lang === 'en' ? 'Flip' : 'Cacher') : lang === 'en' ? 'Reveal' : 'Révéler'}
                        </button>
                        <button
                          onClick={() =>
                            updateHero((h) => ({
                              ...h,
                              fearCards: h.fearCards.filter((c) => c.uid !== f.uid),
                            }))
                          }
                          className="p-1 rounded bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300"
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

        {/* SUB-TAB 3: EQUIPMENT + OFFICIAL 208-ITEM LEXICON */}
        {subTab === 'equipment' && (
          <div className="space-y-4">
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="text-xs font-bold text-amber-200">
                {lang === 'en' ? 'Equipped Gear' : 'Équipement porté'} ({hero.equipment.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {hero.equipment.map((item) => (
                  <div
                    key={item.uid}
                    className="p-3 rounded-xl bg-stone-900/85 border border-amber-500/25 flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-amber-100">
                          {lang === 'en' ? item.nameEn || item.name : item.nameFr || item.name}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                          Tier {['I', 'II', 'III', 'IV'][Math.min(3, item.tier - 1)]}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-300 mt-1 font-lore whitespace-pre-line">
                        {lang === 'en' ? item.effectEn || item.effect : item.effectFr || item.effect}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        updateHero((h) => ({
                          ...h,
                          equipment: h.equipment.filter((eq) => eq.uid !== item.uid),
                        }))
                      }
                      className="p-1 rounded text-stone-500 hover:text-red-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Official 208-item Equipment Lexicon Browser */}
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="text-xs font-bold text-amber-200">
                {lang === 'en'
                  ? `Official Equipment Lexicon (${OFFICIAL_EQUIPMENT.length} items)`
                  : `Lexique Officiel d’Équipement (${OFFICIAL_EQUIPMENT.length} objets I–IV)`}
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2" />
                  <input
                    value={equipQuery}
                    onChange={(e) => setEquipQuery(e.target.value)}
                    placeholder={lang === 'en' ? 'Search weapon, armor, mount...' : 'Rechercher arme, armure, monture...'}
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-100 outline-none"
                  />
                </div>
                <select
                  value={equipSlotFilter}
                  onChange={(e) => setEquipSlotFilter(e.target.value as EquipmentItem['slot'] | 'all')}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-200"
                >
                  <option value="all">{lang === 'en' ? 'All types' : 'Tous types'}</option>
                  <option value="weapon">{lang === 'en' ? 'Weapons' : 'Armes'}</option>
                  <option value="armor">{lang === 'en' ? 'Armor' : 'Armures'}</option>
                  <option value="trinket">{lang === 'en' ? 'Support / Trinkets' : 'Soutien / Accessoires'}</option>
                  <option value="mount">{lang === 'en' ? 'Mounts' : 'Montures'}</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {filteredLexiconEquipment.map((eq) => (
                  <div
                    key={eq.id}
                    className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-800 hover:border-amber-500/40 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-amber-100">
                          {lang === 'en' ? eq.nameEn : eq.nameFr}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-amber-300 font-bold">
                          {['I', 'II', 'III', 'IV'][Math.min(3, eq.tier - 1)]}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-300 font-lore mt-1 whitespace-pre-line">
                        {lang === 'en' ? eq.abilityEn : eq.abilityFr}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        updateHero((h) => ({
                          ...h,
                          equipment: [
                            ...h.equipment,
                            {
                              uid: uid(),
                              name: eq.nameFr,
                              nameEn: eq.nameEn,
                              nameFr: eq.nameFr,
                              slot: eq.slot,
                              tier: eq.tier,
                              effect: eq.abilityFr,
                              effectEn: eq.abilityEn,
                              effectFr: eq.abilityFr,
                              equipped: true,
                            },
                          ],
                        }))
                      }
                      className="w-full py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/40 text-[11px] font-semibold text-amber-200"
                    >
                      + {lang === 'en' ? 'Equip' : 'Équiper'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 4: OFFICIAL 334-CARD LEXICON + DECK COMPOSITION */}
        {subTab === 'deckbuilder' && (
          <div className="space-y-4">
            {/* Official 334-Card Lexicon Browser */}
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-amber-200">
                  {lang === 'en'
                    ? `Official Skill Card Lexicon (${OFFICIAL_SKILL_CARDS.length} cards) — XP: ${hero.xp}`
                    : `Lexique Officiel des Cartes (${OFFICIAL_SKILL_CARDS.length} cartes) — XP : ${hero.xp}`}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2" />
                  <input
                    value={lexiconQuery}
                    onChange={(e) => setLexiconQuery(e.target.value)}
                    placeholder={lang === 'en' ? 'Search card, role, hero, keyword...' : 'Chercher carte, rôle, héros, mot-clé...'}
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-100 outline-none"
                  />
                </div>
                <select
                  value={lexiconCategory}
                  onChange={(e) => setLexiconCategory(e.target.value as SkillCardCategory | 'all')}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-200"
                >
                  <option value="all">{lang === 'en' ? 'All categories' : 'Toutes catégories'}</option>
                  <option value="role">{lang === 'en' ? 'Role & Upgrades' : 'Rôles & Évolutions'}</option>
                  <option value="hero">{lang === 'en' ? 'Hero Cards' : 'Cartes Héros'}</option>
                  <option value="title">{lang === 'en' ? 'Titles' : 'Titres'}</option>
                  <option value="weakness">{lang === 'en' ? 'Weaknesses' : 'Faiblesses'}</option>
                  <option value="basic">{lang === 'en' ? 'Basic' : 'Base'}</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto pr-1">
                {filteredLexiconSkills.map((lc) => {
                  const previewCard = lexiconToSkillCard(lc);
                  return (
                    <SkillCardView
                      key={lc.id}
                      card={previewCard}
                      lang={lang}
                      heroColor={hero.color}
                      compact
                      actions={
                        <button
                          onClick={() =>
                            updateHero((h) => ({
                              ...h,
                              xp: lc.xpCost > 0 ? Math.max(0, h.xp - lc.xpCost) : h.xp,
                              discard: [...h.discard, lexiconToSkillCard(lc)],
                            }))
                          }
                          className="w-full py-1 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/40 text-[11px] font-semibold text-amber-100"
                        >
                          + {lang === 'en' ? 'Add to deck' : 'Ajouter au deck'}
                          {lc.xpCost > 0 ? ` (-${lc.xpCost} XP)` : ''}
                        </button>
                      }
                    />
                  );
                })}
              </div>
            </div>

            {/* Custom Skill Card */}
            <div className="parchment-panel rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-stone-200">
                {lang === 'en' ? 'Create Custom Card' : 'Créer une carte personnalisée'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={customCardName}
                  onChange={(e) => setCustomCardName(e.target.value)}
                  placeholder={lang === 'en' ? 'Card name...' : 'Nom de la carte...'}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-100 outline-none"
                />
                <select
                  value={customCardSymbol}
                  onChange={(e) => setCustomCardSymbol(e.target.value as CardSymbol)}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-200 outline-none"
                >
                  <option value="success">★ {ui.success}</option>
                  <option value="fate">🍃 {ui.fate}</option>
                  <option value="none">○ {ui.blank}</option>
                </select>
                <input
                  value={customCardEffect}
                  onChange={(e) => setCustomCardEffect(e.target.value)}
                  placeholder={lang === 'en' ? 'Ability text...' : 'Effet de la carte...'}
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
                        nameFr: customCardName.trim(),
                        nameEn: customCardName.trim(),
                        category: 'custom',
                        symbol: customCardSymbol,
                        xpCost: 0,
                        effect: customCardEffect.trim() || 'Carte personnalisée.',
                        effectFr: customCardEffect.trim() || 'Carte personnalisée.',
                        effectEn: customCardEffect.trim() || 'Custom card.',
                      },
                    ],
                  }));
                  setCustomCardName('');
                  setCustomCardEffect('');
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/40 text-amber-100 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'en' ? 'Add' : 'Ajouter'}
              </button>
            </div>

            {/* Current Hero Deck Cards (Card Grid) */}
            <div className="parchment-panel rounded-2xl p-4 space-y-3">
              <div className="text-xs font-bold text-stone-200">
                {lang === 'en' ? 'Current Hero Deck' : 'Deck actuel du héros'} (
                {hero.deck.length + hero.discard.length + hero.prepared.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto pr-1">
                {[
                  ...hero.prepared.map((c) => ({ card: c, zone: lang === 'en' ? 'Prepared' : 'Préparée' })),
                  ...hero.deck.map((c) => ({ card: c, zone: lang === 'en' ? 'Deck' : 'Pioche' })),
                  ...hero.discard.map((c) => ({ card: c, zone: lang === 'en' ? 'Discard' : 'Défausse' })),
                ].map(({ card, zone }) => (
                  <SkillCardView
                    key={card.uid}
                    card={card}
                    lang={lang}
                    heroColor={hero.color}
                    compact
                    actions={
                      <div className="w-full flex items-center justify-between">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-400">
                          {zone}
                        </span>
                        <button
                          onClick={() =>
                            updateHero((h) => ({
                              ...h,
                              deck: h.deck.filter((c) => c.uid !== card.uid),
                              discard: h.discard.filter((c) => c.uid !== card.uid),
                              prepared: h.prepared.filter((c) => c.uid !== card.uid),
                            }))
                          }
                          className="text-stone-500 hover:text-red-400 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Hero Modal with Official Portraits */}
      {showAddHeroModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-amber-200">
                {lang === 'en' ? 'Recruit a Hero' : 'Recruter un Héros dans la Troupe'}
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
                    className="p-2.5 rounded-xl bg-stone-900 hover:bg-amber-950/30 disabled:opacity-40 border border-stone-800 hover:border-amber-500/40 text-left transition flex items-center gap-3"
                  >
                    {h.portrait && (
                      <img
                        src={h.portrait}
                        alt={h.name}
                        className="w-10 h-12 rounded-lg object-cover object-top border border-amber-400/50 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-amber-100 truncate">
                        {lang === 'en' ? h.nameEn || h.name : h.name}
                      </div>
                      <div className="text-[10px] text-stone-400 truncate">
                        {EXPANSIONS[h.expansion].short} • ♥{h.maxDamage} ✦{h.maxFear} ★{h.maxInspiration ?? 4}
                      </div>
                    </div>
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
