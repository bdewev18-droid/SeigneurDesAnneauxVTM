import React, { useMemo, useState } from 'react';
import {
  Map,
  Layers,
  LayoutGrid,
  Plus,
  Trash2,
  Play,
  Download,
  Upload,
  Sparkles,
  Users,
  Check,
  Shield,
  BookOpen,
  Trophy,
  Clock,
  ScrollText,
} from 'lucide-react';
import { CampaignId, CampaignStatus, GameSession, PlayMode } from '../types/game';
import { CAMPAIGNS, EXPANSIONS, getCampaignByIdOrName } from '../data/expansions';
import { HERO_CATALOG } from '../data/heroes';
import { createNewSession } from '../lib/gameFactory';
import { Language, UI_TEXT } from '../lib/i18n';

interface HomeScreenProps {
  sessions: GameSession[];
  activeSessionId: string | null;
  onLaunchSession: (session: GameSession, mode: PlayMode) => void;
  onCreateSession: (session: GameSession, mode: PlayMode) => void;
  onDeleteSession: (id: string) => void;
  onImportSession: (session: GameSession) => void;
  onUpdateSessionById: (id: string, updater: (s: GameSession) => GameSession) => void;
  lang: Language;
  onChangeLang: (lang: Language) => void;
}

const STATUS_BADGE: Record<CampaignStatus, { label: string; cls: string }> = {
  in_progress: {
    label: 'En cours',
    cls: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  },
  completed: {
    label: 'Terminée',
    cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45',
  },
  archived: {
    label: 'Archivée',
    cls: 'bg-stone-700/40 text-stone-300 border-stone-600/50',
  },
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  sessions,
  activeSessionId,
  onLaunchSession,
  onCreateSession,
  onDeleteSession,
  onImportSession,
  onUpdateSessionById,
  lang,
  onChangeLang,
}) => {
  const ui = UI_TEXT[lang];
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [pendingMode, setPendingMode] = useState<PlayMode>('both');
  const [newName, setNewName] = useState('Compagnie de l’Eriador');
  const [newCampaignId, setNewCampaignId] = useState<CampaignId>('bones_of_arnor');
  const [selectedHeroes, setSelectedHeroes] = useState<string[]>(['aragorn', 'legolas']);

  const [campaignFilter, setCampaignFilter] = useState<CampaignId | 'all'>('all');
  const [notesModalSessionId, setNotesModalSessionId] = useState<string | null>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0] || null;
  const selectedCampaignDef = useMemo(
    () => getCampaignByIdOrName(newCampaignId),
    [newCampaignId]
  );

  const filteredSessions = useMemo(() => {
    if (campaignFilter === 'all') return sessions;
    return sessions.filter((s) => {
      const def = getCampaignByIdOrName(s.campaignId, s.campaignName);
      return def.id === campaignFilter;
    });
  }, [sessions, campaignFilter]);

  const notesSession = useMemo(
    () => sessions.find((s) => s.id === notesModalSessionId) || null,
    [sessions, notesModalSessionId]
  );

  const handleEntryClick = (mode: PlayMode) => {
    if (activeSession) {
      onLaunchSession(activeSession, mode);
    } else {
      setPendingMode(mode);
      setShowCreateModal(true);
    }
  };

  const openNewForCampaign = (cid: CampaignId) => {
    const def = getCampaignByIdOrName(cid);
    setNewCampaignId(cid);
    setNewName(`${def.name} — Groupe 1`);
    setPendingMode('both');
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
    const created = createNewSession(
      newName.trim() || selectedCampaignDef.name,
      newCampaignId,
      pendingMode,
      selectedHeroes
    );
    onCreateSession(created, pendingMode);
    setShowCreateModal(false);
  };

  const cycleStatus = (s: GameSession) => {
    const current: CampaignStatus = s.status || 'in_progress';
    const next: CampaignStatus =
      current === 'in_progress' ? 'completed' : current === 'completed' ? 'archived' : 'in_progress';
    onUpdateSessionById(s.id, (prev) => ({ ...prev, status: next }));
  };

  const handleExport = (session: GameSession) => {
    const blob = new Blob([JSON.stringify(session, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${session.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.vtm.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as GameSession;
      if (!parsed.id || !parsed.board || !Array.isArray(parsed.party)) {
        throw new Error('Format invalide');
      }
      onImportSession(parsed);
    } catch {
      alert('Fichier JSON de sauvegarde invalide.');
    }
    e.target.value = '';
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-middle-earth px-4 py-8 sm:py-10">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Hero Header + Language Config on HP */}
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-500/30 bg-amber-950/30 text-amber-300 text-xs font-medium tracking-wider uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              {ui.badgeAllExp}
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-stone-700 bg-stone-900/80 text-xs">
              <span className="text-stone-400 text-[11px]">{ui.langLabel} :</span>
              <button
                onClick={() => onChangeLang('fr')}
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition ${
                  lang === 'fr' ? 'bg-amber-600 text-stone-950' : 'text-stone-300 hover:text-white'
                }`}
              >
                🇫🇷 Français
              </button>
              <button
                onClick={() => onChangeLang('en')}
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition ${
                  lang === 'en' ? 'bg-amber-600 text-stone-950' : 'text-stone-300 hover:text-white'
                }`}
              >
                🇬🇧 English
              </button>
            </div>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-200 to-amber-500 tracking-wide">
            {ui.appTitle}
          </h1>
          <p className="font-lore text-lg sm:text-xl text-stone-300/90 leading-relaxed">
            {ui.appSubtitle}
          </p>
        </div>

        {/* 3 Entry Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Entry 1: Plateau */}
          <button
            onClick={() => handleEntryClick('board')}
            className="group parchment-panel rounded-2xl p-6 text-left flex flex-col justify-between gap-5 hover:border-amber-400/60 hover:-translate-y-1 transition-all duration-200 cursor-pointer"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-950/70 border border-emerald-500/40 flex items-center justify-center text-emerald-300 group-hover:scale-105 transition">
                <Map className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-widest text-emerald-400 font-semibold">
                  Entrée 1
                </div>
                <h2 className="font-display text-2xl font-bold text-amber-100 mt-0.5">
                  Plateau seul
                </h2>
                <p className="text-sm text-stone-300/85 mt-2 leading-relaxed">
                  Vous jouez avec vos <strong>vraies cartes physiques</strong>. Simulez uniquement les tuiles
                  hexagonales (Voyage & Combat), les pions, les terrains et les ennemis.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-stone-800 text-xs font-semibold text-emerald-300 group-hover:text-emerald-200">
              <span>{activeSession ? `Ouvrir « ${activeSession.name} »` : 'Créer une table'}</span>
              <Play className="w-4 h-4 fill-current" />
            </div>
          </button>

          {/* Entry 2: Deck */}
          <button
            onClick={() => handleEntryClick('deck')}
            className="group parchment-panel rounded-2xl p-6 text-left flex flex-col justify-between gap-5 hover:border-amber-400/60 hover:-translate-y-1 transition-all duration-200 cursor-pointer"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-sky-950/70 border border-sky-500/40 flex items-center justify-center text-sky-300 group-hover:scale-105 transition">
                <Layers className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-widest text-sky-400 font-semibold">
                  Entrée 2
                </div>
                <h2 className="font-display text-2xl font-bold text-amber-100 mt-0.5">
                  Deck seul
                </h2>
                <p className="text-sm text-stone-300/85 mt-2 leading-relaxed">
                  Vous jouez sur le <strong>vrai plateau physique</strong>. Gérez les decks de compétences de votre
                  troupe, les tests, le ralliement, l’équipement, les dégâts et les peurs.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-stone-800 text-xs font-semibold text-sky-300 group-hover:text-sky-200">
              <span>{activeSession ? `Ouvrir « ${activeSession.name} »` : 'Former ma troupe'}</span>
              <Play className="w-4 h-4 fill-current" />
            </div>
          </button>

          {/* Entry 3: Deck + Plateau */}
          <button
            onClick={() => handleEntryClick('both')}
            className="group parchment-panel gold-border-glow rounded-2xl p-6 text-left flex flex-col justify-between gap-5 hover:border-amber-300/80 hover:-translate-y-1 transition-all duration-200 cursor-pointer relative overflow-hidden"
          >
            <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold uppercase tracking-wider text-amber-200">
              Complet
            </div>
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-amber-950/70 border border-amber-500/50 flex items-center justify-center text-amber-300 group-hover:scale-105 transition">
                <LayoutGrid className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-widest text-amber-400 font-semibold">
                  Entrée 3
                </div>
                <h2 className="font-display text-2xl font-bold text-amber-100 mt-0.5">
                  Deck + Plateau
                </h2>
                <p className="text-sm text-stone-300/85 mt-2 leading-relaxed">
                  <strong>Zéro carton sur la table</strong> : combinez le plateau interactif et les decks complets de
                  toute la compagnie dans une seule vue fluide PC / Tablette.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-amber-500/20 text-xs font-semibold text-amber-300 group-hover:text-amber-200">
              <span>{activeSession ? `Ouvrir « ${activeSession.name} »` : 'Lancer une campagne'}</span>
              <Play className="w-4 h-4 fill-current" />
            </div>
          </button>
        </div>

        {/* 6 Official Stories History Overview */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-amber-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-400" />
                Les 6 Histoires — Historique de Campagnes
              </h3>
              <p className="text-xs text-stone-400">
                Cliquez sur une histoire pour filtrer vos sauvegardes ou lancer une nouvelle campagne dessus.
              </p>
            </div>
            {campaignFilter !== 'all' && (
              <button
                onClick={() => setCampaignFilter('all')}
                className="text-xs px-3 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-200 border border-stone-700"
              >
                Afficher les 6 histoires ({sessions.length})
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {CAMPAIGNS.map((c) => {
              const related = sessions.filter(
                (s) => getCampaignByIdOrName(s.campaignId, s.campaignName).id === c.id
              );
              const completedCount = related.filter((s) => s.status === 'completed').length;
              const isActiveFilter = campaignFilter === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setCampaignFilter(isActiveFilter ? 'all' : c.id)}
                  className={`group rounded-xl overflow-hidden border cursor-pointer transition relative flex flex-col justify-between ${
                    isActiveFilter
                      ? 'border-amber-400 ring-2 ring-amber-400/35 bg-amber-950/30'
                      : 'border-stone-800 hover:border-amber-500/45 bg-stone-950/70'
                  }`}
                >
                  <div className="h-20 relative overflow-hidden">
                    <img
                      src={c.banner}
                      alt={c.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                    <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                      {completedCount > 0 && (
                        <span
                          className="px-1.5 py-0.5 rounded bg-emerald-600/80 text-white text-[9px] font-bold flex items-center gap-0.5"
                          title="Campagne(s) terminée(s)"
                        >
                          <Trophy className="w-2.5 h-2.5" />
                          {completedCount}
                        </span>
                      )}
                      {related.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-black/75 border border-amber-400/40 text-amber-200 text-[9px] font-bold">
                          {related.length}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-2 flex flex-col justify-between flex-1 gap-1.5">
                    <div>
                      <div className="font-display text-[11px] font-bold text-amber-100 leading-tight line-clamp-2">
                        {c.name}
                      </div>
                      <div className="text-[9px] text-stone-400 mt-0.5 truncate">{c.requirement}</div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openNewForCampaign(c.id);
                      }}
                      className="w-full py-1 rounded bg-stone-900 hover:bg-amber-600/30 border border-stone-700/80 hover:border-amber-500/50 text-[10px] text-stone-300 hover:text-amber-100 transition"
                    >
                      + Nouvelle partie
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Saved Sessions Section */}
        <section className="parchment-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-amber-100">
                Mes Parties Sauvegardées
                {campaignFilter !== 'all' && (
                  <span className="ml-2 text-sm font-normal text-amber-300">
                    — {getCampaignByIdOrName(campaignFilter).name}
                  </span>
                )}
              </h3>
              <p className="text-xs text-stone-400">
                Sauvegarde automatique locale + synchronisation Supabase (Google).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-700 hover:border-amber-500/40 text-stone-300 hover:text-amber-100 text-xs font-medium cursor-pointer transition">
                <Upload className="w-3.5 h-3.5" />
                Importer JSON
                <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              </label>
              <button
                onClick={() => {
                  setPendingMode('both');
                  setShowCreateModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs transition"
              >
                <Plus className="w-4 h-4" />
                Nouvelle Partie
              </button>
            </div>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-stone-700/80 rounded-xl text-stone-400 text-sm">
              {sessions.length === 0
                ? 'Aucune partie enregistrée pour l’instant. Cliquez sur une des 3 entrées ou sur une des 6 histoires ci-dessus.'
                : 'Aucune sauvegarde pour cette histoire. Cliquez sur « + Nouvelle partie » pour la commencer.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredSessions.map((s) => {
                const isSelected = activeSession?.id === s.id;
                const campaignDef = getCampaignByIdOrName(s.campaignId, s.campaignName);
                const status: CampaignStatus = s.status || 'in_progress';
                const statusInfo = STATUS_BADGE[status];
                const chapter = s.chapter ?? 1;
                const dateStr = new Date(s.updatedAt).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={s.id}
                    className={`rounded-xl overflow-hidden border transition flex flex-col justify-between ${
                      isSelected
                        ? 'bg-amber-950/20 border-amber-500/50'
                        : 'bg-stone-900/55 border-stone-800 hover:border-stone-700'
                    }`}
                  >
                    {/* Campaign Artwork Strip */}
                    <div className="h-20 relative overflow-hidden">
                      <img
                        src={campaignDef.banner}
                        alt={campaignDef.name}
                        className="w-full h-full object-cover opacity-80"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-black/30" />
                      <div className="absolute inset-0 p-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-wider text-amber-300/90 font-semibold truncate">
                            {campaignDef.name}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <h4 className="font-display font-bold text-amber-100 truncate">{s.name}</h4>
                            {isSelected && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 border border-amber-400/40 shrink-0">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-stone-300/80 flex items-center gap-1.5 mt-0.5">
                            <Clock className="w-3 h-3 opacity-70" />
                            <span>{dateStr}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => cycleStatus(s)}
                            className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold transition ${statusInfo.cls}`}
                            title="Cliquer pour changer le statut (En cours / Terminée / Archivée)"
                          >
                            {statusInfo.label}
                          </button>
                          <button
                            onClick={() => setNotesModalSessionId(s.id)}
                            className="p-1.5 rounded-lg bg-black/50 text-stone-300 hover:text-amber-200 transition"
                            title="Journal & Chapitre"
                          >
                            <ScrollText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleExport(s)}
                            className="p-1.5 rounded-lg bg-black/50 text-stone-300 hover:text-amber-200 transition"
                            title="Exporter JSON"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Supprimer la partie « ${s.name} » ?`)) {
                                onDeleteSession(s.id);
                              }
                            }}
                            className="p-1.5 rounded-lg bg-black/50 text-stone-300 hover:text-red-400 transition"
                            title="Supprimer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Details + Party + Launch buttons */}
                    <div className="p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 text-stone-300">
                          <span>Chapitre</span>
                          <button
                            onClick={() =>
                              onUpdateSessionById(s.id, (prev) => ({
                                ...prev,
                                chapter: Math.max(1, (prev.chapter ?? 1) - 1),
                              }))
                            }
                            className="w-5 h-5 rounded bg-stone-800 hover:bg-stone-700 text-xs font-bold"
                          >
                            -
                          </button>
                          <span className="font-bold text-amber-200 min-w-[16px] text-center">{chapter}</span>
                          <button
                            onClick={() =>
                              onUpdateSessionById(s.id, (prev) => ({
                                ...prev,
                                chapter: (prev.chapter ?? 1) + 1,
                              }))
                            }
                            className="w-5 h-5 rounded bg-stone-800 hover:bg-stone-700 text-xs font-bold"
                          >
                            +
                          </button>
                          <span className="text-stone-500 mx-1">•</span>
                          <span className="text-stone-400">
                            Tour {s.round} • {s.board.journey.tiles.length} tuile(s)
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {s.party.map((h) => (
                          <span
                            key={h.uid}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-stone-800/90 border border-stone-700 text-stone-200"
                          >
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: h.color }} />
                            {h.name}
                          </span>
                        ))}
                      </div>

                      {s.historyNotes && (
                        <div className="text-[11px] text-stone-400 italic line-clamp-2 bg-stone-950/50 rounded-lg px-2.5 py-1.5 border border-stone-800/70">
                          « {s.historyNotes} »
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 pt-2 border-t border-stone-800/80">
                        <button
                          onClick={() => onLaunchSession(s, 'board')}
                          className="flex-1 py-1.5 rounded-lg bg-stone-800/80 hover:bg-emerald-950/60 border border-stone-700 hover:border-emerald-500/40 text-xs text-stone-200 hover:text-emerald-200 transition"
                        >
                          Plateau
                        </button>
                        <button
                          onClick={() => onLaunchSession(s, 'deck')}
                          className="flex-1 py-1.5 rounded-lg bg-stone-800/80 hover:bg-sky-950/60 border border-stone-700 hover:border-sky-500/40 text-xs text-stone-200 hover:text-sky-200 transition"
                        >
                          Deck
                        </button>
                        <button
                          onClick={() => onLaunchSession(s, 'both')}
                          className="flex-1 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/40 text-xs font-semibold text-amber-200 transition"
                        >
                          Deck + Plateau
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Campaign Notes / History Modal */}
      {notesSession && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-amber-200">
                  Journal de Campagne — {notesSession.name}
                </h3>
                <p className="text-xs text-stone-400">
                  {getCampaignByIdOrName(notesSession.campaignId, notesSession.campaignName).name} • Chapitre{' '}
                  {notesSession.chapter ?? 1}
                </p>
              </div>
              <button
                onClick={() => setNotesModalSessionId(null)}
                className="text-stone-400 hover:text-white px-2 py-1"
              >
                ✕
              </button>
            </div>
            <textarea
              rows={6}
              value={notesSession.historyNotes || ''}
              onChange={(e) =>
                onUpdateSessionById(notesSession.id, (prev) => ({
                  ...prev,
                  historyNotes: e.target.value,
                }))
              }
              placeholder="Notez vos choix d'histoire, objets trouvés, titres gagnés, chapitre en cours..."
              className="w-full p-3 rounded-xl bg-stone-900 border border-stone-700 focus:border-amber-500 outline-none text-sm text-stone-100"
            />
            <div className="flex justify-end">
              <button
                onClick={() => setNotesModalSessionId(null)}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs"
              >
                Enregistrer & Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Session Modal with 6 Official Stories */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-amber-200">
                Nouvelle Campagne / Partie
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
                Choisir une des 6 Histoires officielles
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CAMPAIGNS.map((c) => {
                  const selected = newCampaignId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setNewCampaignId(c.id);
                        setNewName(`${c.name} — Groupe 1`);
                      }}
                      className={`rounded-xl overflow-hidden border text-left transition relative ${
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
                        <div className="text-[10px] text-stone-400 mt-0.5">{c.requirement}</div>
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

            <div>
              <label className="block text-xs text-stone-400 mb-1">Nom de cette sauvegarde</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-stone-900 border border-stone-700 focus:border-amber-500 outline-none text-sm text-stone-100"
                placeholder="Ex: Les Os d'Arnor — Soirée Vendredi"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-stone-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  Troupe de Héros ({selectedHeroes.length}/5)
                </label>
                <span className="text-[11px] text-stone-500">Modifiable à tout moment en partie</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                {HERO_CATALOG.map((hero) => {
                  const active = selectedHeroes.includes(hero.id);
                  const exp = EXPANSIONS[hero.expansion];
                  return (
                    <button
                      key={hero.id}
                      type="button"
                      onClick={() => toggleHeroSelection(hero.id)}
                      className={`p-2 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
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

            <div className="flex items-center justify-between pt-3 border-t border-stone-800">
              <div className="flex items-center gap-1.5 text-xs text-stone-400">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                Mode d’ouverture :
                <select
                  value={pendingMode}
                  onChange={(e) => setPendingMode(e.target.value as PlayMode)}
                  className="bg-stone-900 border border-stone-700 rounded px-2 py-1 text-amber-200 text-xs"
                >
                  <option value="board">Plateau seul</option>
                  <option value="deck">Deck seul</option>
                  <option value="both">Deck + Plateau</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-stone-700 text-stone-300 hover:bg-stone-800 text-xs"
                >
                  Annuler
                </button>
                <button
                  onClick={handleConfirmCreate}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs transition"
                >
                  Démarrer la partie
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
