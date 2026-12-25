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
} from 'lucide-react';
import { CampaignId, GameSession } from '../types/game';
import { CAMPAIGNS, EXPANSIONS, getCampaignByIdOrName } from '../data/expansions';
import { getHeroTemplate, HERO_CATALOG } from '../data/heroes';
import { createNewSession } from '../lib/gameFactory';
import { Language } from '../lib/i18n';

interface HomeScreenProps {
  sessions: GameSession[];
  onOpenSession: (session: GameSession) => void;
  onCreateSession: (session: GameSession) => void;
  onDeleteSession: (id: string) => void;
  onUpdateSessionById: (id: string, updater: (s: GameSession) => GameSession) => void;
  lang: Language;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  sessions,
  onOpenSession,
  onCreateSession,
  onDeleteSession,
  onUpdateSessionById,
  lang,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCampaignId, setNewCampaignId] = useState<CampaignId>('bones_of_arnor');
  const [selectedHeroes, setSelectedHeroes] = useState<string[]>(['aragorn', 'legolas']);

  const selectedCampaignDef = useMemo(
    () => getCampaignByIdOrName(newCampaignId),
    [newCampaignId]
  );

  const openCreateForCampaign = (cid: CampaignId) => {
    setNewCampaignId(cid);
    setShowCreateModal(true);
  };

  const toggleHeroSelection = (heroId: string) => {
    setSelectedHeroes((prev) => {
      if (prev.includes(heroId)) {
        if (prev.length === 1) return prev;
        return prev.filter((id) => id !== heroId);
      }
      if (prev.length >= 5) return prev;
      return [...prev, heroId];
    });
  };

  const handleConfirmCreate = () => {
    const def = getCampaignByIdOrName(newCampaignId);
    const created = createNewSession(def.name, newCampaignId, 'board', selectedHeroes);
    onCreateSession(created);
    setShowCreateModal(false);
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-middle-earth px-4 py-8 sm:py-10">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Clean Header: Title & Tagline only */}
        <div className="text-center space-y-2.5 max-w-3xl mx-auto">
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-200 to-amber-500 tracking-wide">
            {lang === 'en' ? 'Journeys in Middle-earth' : 'Voyages en Terre du Milieu'}
          </h1>
          <p className="font-lore text-lg sm:text-xl text-stone-300/90 leading-relaxed">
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
            {lang === 'en' ? 'Start a Story' : 'Démarrer une histoire'}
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
                                  <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-stone-950/90 border border-stone-700/80 text-[11px]">
                                    <span className="text-stone-400">
                                      {lang === 'en' ? 'Ch.' : 'Ch.'}
                                    </span>
                                    <button
                                      onClick={() =>
                                        onUpdateSessionById(s.id, (prev) => ({
                                          ...prev,
                                          chapter: Math.max(1, (prev.chapter ?? 1) - 1),
                                        }))
                                      }
                                      className="px-1 text-stone-400 hover:text-white font-bold"
                                    >
                                      -
                                    </button>
                                    <span className="font-bold text-amber-200 min-w-[14px] text-center">
                                      {chapter}
                                    </span>
                                    <button
                                      onClick={() =>
                                        onUpdateSessionById(s.id, (prev) => ({
                                          ...prev,
                                          chapter: (prev.chapter ?? 1) + 1,
                                        }))
                                      }
                                      className="px-1 text-stone-400 hover:text-white font-bold"
                                    >
                                      +
                                    </button>
                                  </div>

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

      {/* Create New Story Modal (6 Stories + Party Composition) */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-amber-200">
                {lang === 'en' ? 'Start a Story' : 'Démarrer une histoire'}
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-stone-400 hover:text-white px-2 py-1"
              >
                ✕
              </button>
            </div>

            {/* 6 Official Stories Picker */}
            <div className="space-y-2">
              <label className="block text-xs text-stone-400 font-semibold">
                {lang === 'en' ? 'Choose a Story' : 'Choisir une histoire'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CAMPAIGNS.map((c) => {
                  const selected = newCampaignId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setNewCampaignId(c.id)}
                      className={`rounded-xl overflow-hidden border text-left transition relative cursor-pointer ${
                        selected
                          ? 'border-amber-400 ring-2 ring-amber-400/40 bg-amber-950/30'
                          : 'border-stone-800 hover:border-stone-600 bg-stone-900/70'
                      }`}
                    >
                      <div className="h-16 relative overflow-hidden">
                        <img src={c.banner} alt={c.name} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                        {selected && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <div className="font-display text-xs font-bold text-amber-100 leading-tight">
                          {c.name}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="text-xs font-lore text-stone-300/90 bg-stone-950/60 border border-stone-800 rounded-xl px-3 py-2">
                <strong className="text-amber-300 font-sans">{selectedCampaignDef.name} :</strong>{' '}
                {selectedCampaignDef.synopsis}
              </div>
            </div>

            {/* Party Composition (Heroes) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-stone-400 flex items-center gap-1.5 font-semibold">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  {lang === 'en'
                    ? `Hero Party (${selectedHeroes.length}/5)`
                    : `Composition de la troupe (${selectedHeroes.length}/5)`}
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                {HERO_CATALOG.map((hero) => {
                  const active = selectedHeroes.includes(hero.id);
                  const exp = EXPANSIONS[hero.expansion];
                  return (
                    <button
                      key={hero.id}
                      type="button"
                      onClick={() => toggleHeroSelection(hero.id)}
                      className={`p-2 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'bg-amber-600/20 border-amber-400/60 text-amber-100'
                          : 'bg-stone-900/70 border-stone-800 text-stone-300 hover:border-stone-600'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        {hero.portrait ? (
                          <img
                            src={hero.portrait}
                            alt={hero.name}
                            className="w-8 h-8 rounded-full object-cover object-top border border-amber-400/50 shrink-0"
                          />
                        ) : (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: hero.color }}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            {lang === 'en' ? hero.nameEn || hero.name : hero.name}
                          </div>
                          <div className="text-[10px] text-stone-400 truncate">{exp.short}</div>
                        </div>
                      </div>
                      {active && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-800">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg border border-stone-700 text-stone-300 hover:bg-stone-800 text-xs"
              >
                {lang === 'en' ? 'Cancel' : 'Annuler'}
              </button>
              <button
                onClick={handleConfirmCreate}
                className="px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs transition cursor-pointer"
              >
                {lang === 'en' ? 'Launch Board' : 'Ouvrir le plateau'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
