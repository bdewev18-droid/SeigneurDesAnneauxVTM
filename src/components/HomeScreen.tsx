import React, { useMemo, useState } from 'react';
import {
  Map,
  Plus,
  Trash2,
  Play,
  Users,
  Check,
  Clock,
  Compass,
  Trophy,
} from 'lucide-react';
import { CampaignId, GameSession } from '../types/game';
import { CAMPAIGNS, EXPANSIONS, getCampaignByIdOrName } from '../data/expansions';
import { getHeroTemplate, HERO_CATALOG } from '../data/heroes';
import { TOTAL_CHAPTERS } from '../data/chapterPresets';
import { createNewSession } from '../lib/gameFactory';
import { Language } from '../lib/i18n';

interface HomeScreenProps {
  sessions: GameSession[];
  onOpenSession: (session: GameSession) => void;
  onCreateSession: (session: GameSession) => void;
  onDeleteSession: (id: string) => void;
  lang: Language;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  sessions,
  onOpenSession,
  onCreateSession,
  onDeleteSession,
  lang,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCampaignId, setNewCampaignId] = useState<CampaignId>('bones_of_arnor');
  const [selectedHeroes, setSelectedHeroes] = useState<string[]>([]);

  const selectedCampaignDef = useMemo(
    () => getCampaignByIdOrName(newCampaignId),
    [newCampaignId]
  );

  const openCreateForCampaign = (cid: CampaignId) => {
    setNewCampaignId(cid);
    setSelectedHeroes([]);
    setShowCreateModal(true);
  };

  const toggleHeroSelection = (heroId: string) => {
    setSelectedHeroes((prev) => {
      if (prev.includes(heroId)) {
        return prev.filter((id) => id !== heroId);
      }
      if (prev.length >= 5) return prev;
      return [...prev, heroId];
    });
  };

  const handleConfirmCreate = () => {
    if (selectedHeroes.length === 0) return;
    const def = getCampaignByIdOrName(newCampaignId);
    const created = createNewSession(def.name, newCampaignId, 'board', selectedHeroes);
    onCreateSession(created);
    setShowCreateModal(false);
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-middle-earth px-4 py-8 sm:py-10">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Official Hero Logo Banner + Tagline */}
        <div className="space-y-4 max-w-4xl mx-auto text-center">
          <div className="relative rounded-2xl overflow-hidden border border-amber-500/35 shadow-2xl gold-border-glow bg-[#0c100c]">
            <img
              src="./assets/hero-banner.webp"
              alt="The Lord of the Rings: Journeys in Middle-earth"
              className="w-full h-36 sm:h-52 md:h-60 object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0c0e0c] via-transparent to-transparent opacity-65 pointer-events-none" />
          </div>
          <p className="font-lore text-lg sm:text-xl text-stone-300/95 leading-relaxed">
            {lang === 'en'
              ? 'Simulate your game board as if it were on your living room table.'
              : 'Simulez votre plateau de jeu comme si vous étiez dans votre salon.'}
          </p>
        </div>

        {/* 16:9 Showcase Banner + Board Presentation (NO action button inside) */}
        <section className="parchment-panel gold-border-glow rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 bg-[#0d110d] relative aspect-[16/9] lg:aspect-auto lg:min-h-[300px] overflow-hidden border-b lg:border-b-0 lg:border-r border-amber-500/20">
            <img
              src="./assets/board-preview.webp"
              alt={lang === 'en' ? 'Board simulator preview' : 'Aperçu du simulateur de plateau'}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-950/70 border border-emerald-500/40 flex items-center justify-center text-emerald-300">
              <Map className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-bold text-amber-100 leading-snug">
              {lang === 'en'
                ? 'Play with your physical cards, simulate the board'
                : 'Jouez avec vos vraies cartes, simulez le plateau'}
            </h2>
            <p className="text-sm text-stone-300/90 leading-relaxed">
              {lang === 'en'
                ? 'Save table space while keeping the tactile pleasure of your physical hero cards. Assemble interlocking hex tiles, reveal fog of war as you explore, and move your heroes, tokens, terrain, and enemies from the bestiary alongside the official app.'
                : 'Gagnez de la place sur la table tout en gardant le plaisir de vos vraies cartes physiques. Emboîtez vos tuiles hexagonales aimantées, gérez le brouillard d’exploration, et déplacez vos héros, pions, terrains et ennemis du bestiaire en complément de l’application officielle.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-amber-200/85">
              <span className="px-2.5 py-1 rounded-full bg-stone-900/90 border border-amber-500/25">
                {lang === 'en' ? 'Magnetic hex tiles' : 'Tuiles hexagonales aimantées'}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-stone-900/90 border border-amber-500/25">
                {lang === 'en' ? 'Exploration fog' : 'Brouillard d’exploration'}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-stone-900/90 border border-amber-500/25">
                {lang === 'en' ? 'Full bestiary' : 'Bestiaire complet'}
              </span>
            </div>
          </div>
        </section>

        {/* Main Primary Button: Démarrer une histoire */}
        <div className="flex justify-center">
          <button
            onClick={() => openCreateForCampaign('bones_of_arnor')}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-display font-extrabold text-base tracking-wide shadow-[0_0_28px_rgba(245,158,11,0.3)] hover:scale-[1.02] transition cursor-pointer"
          >
            <Compass className="w-5 h-5" />
            {lang === 'en' ? 'Start a Game' : 'Lancer une partie'}
          </button>
        </div>

        {/* The 6 Stories with their ongoing games listed directly underneath each story */}
        <section className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CAMPAIGNS.map((campaign) => {
              const storySessions = sessions.filter(
                (s) => getCampaignByIdOrName(s.campaignId, s.campaignName).id === campaign.id
              );

              return (
                <div
                  key={campaign.id}
                  className="parchment-panel rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  {/* Campaign Artwork Header */}
                  <div>
                    <div className="h-28 relative overflow-hidden">
                      <img
                        src={campaign.banner}
                        alt={campaign.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#121511] via-black/45 to-transparent" />
                      <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-amber-100 leading-tight drop-shadow">
                          {campaign.name}
                        </h3>
                        <button
                          onClick={() => openCreateForCampaign(campaign.id)}
                          className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600/85 hover:bg-amber-500 text-stone-950 font-semibold text-[11px] transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {lang === 'en' ? 'New' : 'Nouvelle partie'}
                        </button>
                      </div>
                    </div>

                    {/* Ongoing / Saved Games for this Story: Date + Chapter + Party */}
                    <div className="p-3 space-y-2">
                      {storySessions.length === 0 ? (
                        <div className="text-xs text-stone-500 text-center py-4 border border-dashed border-stone-800/80 rounded-xl">
                          {lang === 'en' ? 'No ongoing game' : 'Aucune partie en cours'}
                        </div>
                      ) : (
                        storySessions.map((s) => {
                          const dateStr = new Date(s.updatedAt).toLocaleDateString(
                            lang === 'en' ? 'en-US' : 'fr-FR',
                            { day: '2-digit', month: 'short', year: 'numeric' }
                          );
                          const chapter = s.chapter ?? 1;

                          return (
                            <div
                              key={s.id}
                              onClick={() => onOpenSession(s)}
                              className="group rounded-xl bg-stone-900/75 hover:bg-amber-950/30 border border-stone-800 hover:border-amber-500/45 p-2.5 space-y-2 transition cursor-pointer"
                            >
                              {/* Row 1: Date + Chapter stepper + Delete */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-[11px] text-stone-300">
                                  <Clock className="w-3 h-3 text-amber-400/80" />
                                  <span>{dateStr}</span>
                                </div>

                                <div
                                  className="flex items-center gap-1.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {s.status === 'completed' ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/70 border border-emerald-500/45 text-[11px] font-semibold text-emerald-200">
                                      <Trophy className="w-3 h-3" />
                                      {lang === 'en' ? 'Victory' : 'Victoire'}
                                    </span>
                                  ) : s.status === 'archived' ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-950/70 border border-red-500/45 text-[11px] font-semibold text-red-200">
                                      {lang === 'en'
                                        ? `Defeat • Ch.${chapter}`
                                        : `Défaite • Archivée (Ch.${chapter})`}
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-md bg-stone-950/90 border border-stone-700/80 text-[11px] font-semibold text-amber-200">
                                      {lang === 'en' ? 'Chapter' : 'Chapitre'} {chapter}/{TOTAL_CHAPTERS}
                                    </span>
                                  )}

                                  <button
                                    onClick={() => {
                                      if (
                                        confirm(
                                          lang === 'en'
                                            ? 'Delete this saved game?'
                                            : 'Supprimer cette partie ?'
                                        )
                                      ) {
                                        onDeleteSession(s.id);
                                      }
                                    }}
                                    className="p-1 rounded text-stone-500 hover:text-red-400 transition"
                                    title={lang === 'en' ? 'Delete' : 'Supprimer'}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Row 2: Party Heroes + Resume arrow */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {s.party.map((h) => {
                                    const tpl = getHeroTemplate(h.heroId);
                                    return (
                                      <span
                                        key={h.uid}
                                        className="inline-flex items-center gap-1 pr-2 pl-0.5 py-0.5 rounded-full text-[11px] bg-stone-950/90 border border-stone-700/80 text-stone-200"
                                      >
                                        {tpl?.portrait ? (
                                          <img
                                            src={tpl.portrait}
                                            alt={h.name}
                                            className="w-4 h-4 rounded-full object-cover object-top"
                                          />
                                        ) : (
                                          <span
                                            className="w-2.5 h-2.5 rounded-full ml-1"
                                            style={{ backgroundColor: h.color }}
                                          />
                                        )}
                                        <span>{lang === 'en' ? tpl?.nameEn || h.name : tpl?.name || h.name}</span>
                                      </span>
                                    );
                                  })}
                                </div>
                                <Play className="w-3.5 h-3.5 text-amber-400/70 group-hover:text-amber-300 shrink-0 fill-current" />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Create New Game Modal (Official Story Spotlight + Large Hero Portraits, Mobile-Optimized) */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="parchment-panel rounded-2xl max-w-5xl w-full max-h-[94vh] flex flex-col overflow-hidden border border-amber-500/35 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-amber-500/20 bg-stone-950/70 shrink-0">
              <h3 className="font-display text-lg sm:text-xl font-bold text-amber-200">
                {lang === 'en' ? 'Start a Game' : 'Lancer une partie'}
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-stone-400 hover:text-white px-2.5 py-1 rounded-lg hover:bg-stone-800 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {/* 6 Official Stories Picker + Official Spotlight Card */}
              <div className="space-y-3">
                <label className="block text-xs uppercase tracking-wider text-amber-300/80 font-semibold">
                  {lang === 'en' ? '1. Choose a Story' : '1. Choisir une histoire'}
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {CAMPAIGNS.map((c) => {
                    const selected = newCampaignId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setNewCampaignId(c.id)}
                        className={`rounded-xl overflow-hidden border text-left transition relative cursor-pointer ${
                          selected
                            ? 'border-amber-400 ring-2 ring-amber-400/50 bg-amber-950/40'
                            : 'border-stone-800 hover:border-stone-600 bg-stone-900/70'
                        }`}
                      >
                        <div className="h-12 sm:h-14 relative overflow-hidden">
                          <img src={c.banner} alt={c.name} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                          {selected && (
                            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className="px-2 py-1.5">
                          <div className="font-display text-[11px] font-bold text-amber-100 leading-tight line-clamp-2">
                            {c.name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Official-style Story Spotlight: Full French Text on Left + Large Artwork on Right */}
                <div className="rounded-2xl overflow-hidden border border-amber-500/35 bg-[#0b0d0b] grid grid-cols-1 md:grid-cols-12 shadow-xl">
                  <div className="md:col-span-5 p-4 sm:p-5 bg-gradient-to-b from-stone-950/95 to-black/95 border-b md:border-b-0 md:border-r border-amber-500/25 flex flex-col justify-center">
                    <h4 className="font-display text-lg sm:text-xl font-bold text-amber-200 text-center">
                      {selectedCampaignDef.name}
                    </h4>
                    <div className="w-2/3 mx-auto h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent my-2.5" />
                    <p className="text-xs sm:text-[13px] font-lore text-stone-200/95 leading-relaxed whitespace-pre-line">
                      {selectedCampaignDef.synopsis}
                    </p>
                  </div>
                  <div className="md:col-span-7 relative min-h-[190px] sm:min-h-[250px] bg-stone-950">
                    <img
                      src={selectedCampaignDef.banner}
                      alt={selectedCampaignDef.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-transparent to-transparent pointer-events-none hidden md:block" />
                    <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/75 border border-amber-500/35 text-[11px] text-amber-200 font-semibold backdrop-blur-sm">
                      {selectedCampaignDef.requirement}
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Party Composition — Large Official Vertical Hero Cards */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs uppercase tracking-wider text-amber-300/80 flex items-center gap-1.5 font-semibold">
                    <Users className="w-4 h-4 text-amber-400" />
                    {lang === 'en'
                      ? `2. Choose your Hero Party (${selectedHeroes.length}/5)`
                      : `2. Composition de la troupe (${selectedHeroes.length}/5)`}
                  </label>
                  <span className="text-[11px] text-stone-400">
                    {lang === 'en' ? 'Tap a hero to add or remove' : 'Cliquez sur un héros pour l’ajouter ou le retirer'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
                  {HERO_CATALOG.map((hero) => {
                    const active = selectedHeroes.includes(hero.id);
                    const heroDisplayName = lang === 'en' ? hero.nameEn || hero.name : hero.name;
                    return (
                      <button
                        key={hero.id}
                        type="button"
                        onClick={() => toggleHeroSelection(hero.id)}
                        className={`group rounded-xl overflow-hidden border-2 text-left transition-all relative flex flex-col cursor-pointer ${
                          active
                            ? 'border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_22px_rgba(245,158,11,0.45)] scale-[1.01] bg-stone-900'
                            : 'border-stone-700/80 hover:border-amber-500/50 bg-stone-950/90 opacity-90 hover:opacity-100'
                        }`}
                      >
                        {/* Official-style top nameplate */}
                        <div
                          className={`px-2 py-1.5 text-center border-b transition ${
                            active
                              ? 'bg-gradient-to-b from-amber-950/90 to-stone-900 border-amber-400/60'
                              : 'bg-stone-900/95 border-stone-700/70'
                          }`}
                        >
                          <div className="font-display text-xs sm:text-sm font-bold text-amber-100 truncate">
                            {heroDisplayName}
                          </div>
                        </div>

                        {/* Large Vertical Portrait */}
                        <div className="relative w-full aspect-[3/4] bg-stone-950 overflow-hidden">
                          {hero.portrait ? (
                            <img
                              src={hero.portrait}
                              alt={heroDisplayName}
                              loading="lazy"
                              className="w-full h-full object-cover object-top group-hover:scale-105 transition duration-300"
                            />
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center text-3xl font-display font-bold text-white/80"
                              style={{ backgroundColor: hero.color }}
                            >
                              {heroDisplayName.slice(0, 2)}
                            </div>
                          )}
                          <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
                          {active && (
                            <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center shadow-lg">
                              <Check className="w-4 h-4 stroke-[3]" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Bottom Bar: 5 Official Party Slots + Action Buttons */}
            <div className="px-4 sm:px-6 py-3 border-t border-amber-500/25 bg-stone-950/95 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              {/* 5 Party Slots (matching official game bottom bar) */}
              <div className="flex items-center gap-2">
                {Array.from({ length: 5 }).map((_, idx) => {
                  const hId = selectedHeroes[idx];
                  const heroObj = hId ? HERO_CATALOG.find((h) => h.id === hId) : null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!heroObj}
                      onClick={() => heroObj && toggleHeroSelection(heroObj.id)}
                      title={heroObj ? `Retirer ${heroObj.name}` : 'Emplacement libre'}
                      className={`w-11 h-11 sm:w-12 sm:h-12 rounded-lg border-2 overflow-hidden transition flex items-center justify-center ${
                        heroObj
                          ? 'border-amber-400/80 bg-stone-900 hover:border-red-400 cursor-pointer shadow-md'
                          : 'border-stone-700/70 bg-stone-900/60 cursor-default'
                      }`}
                    >
                      {heroObj?.portrait ? (
                        <img
                          src={heroObj.portrait}
                          alt={heroObj.name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : heroObj ? (
                        <span className="text-xs font-bold text-amber-200">{heroObj.name.slice(0, 2)}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-stone-700 text-stone-300 hover:bg-stone-800 text-xs sm:text-sm font-medium cursor-pointer"
                >
                  {lang === 'en' ? 'Cancel' : 'Annuler'}
                </button>
                <button
                  onClick={handleConfirmCreate}
                  disabled={selectedHeroes.length === 0}
                  title={
                    selectedHeroes.length === 0
                      ? lang === 'en'
                        ? 'Select at least 1 hero'
                        : 'Sélectionnez au moins 1 héros'
                      : undefined
                  }
                  className={`flex-1 sm:flex-initial px-6 py-2.5 rounded-xl font-display font-extrabold text-xs sm:text-sm tracking-wide shadow-lg transition ${
                    selectedHeroes.length > 0
                      ? 'bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 cursor-pointer'
                      : 'bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed'
                  }`}
                >
                  {lang === 'en' ? 'Launch Board' : 'Ouvrir le plateau'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
