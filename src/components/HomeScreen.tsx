import React, { useState } from 'react';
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
} from 'lucide-react';
import { GameSession, PlayMode } from '../types/game';
import { CAMPAIGNS, EXPANSIONS } from '../data/expansions';
import { HERO_CATALOG } from '../data/heroes';
import { createNewSession } from '../lib/gameFactory';

interface HomeScreenProps {
  sessions: GameSession[];
  activeSessionId: string | null;
  onLaunchSession: (session: GameSession, mode: PlayMode) => void;
  onCreateSession: (session: GameSession, mode: PlayMode) => void;
  onDeleteSession: (id: string) => void;
  onImportSession: (session: GameSession) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  sessions,
  activeSessionId,
  onLaunchSession,
  onCreateSession,
  onDeleteSession,
  onImportSession,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [pendingMode, setPendingMode] = useState<PlayMode>('both');
  const [newName, setNewName] = useState('Compagnie de l’Eriador');
  const [newCampaign, setNewCampaign] = useState(CAMPAIGNS[0].name);
  const [selectedHeroes, setSelectedHeroes] = useState<string[]>(['aragorn', 'legolas']);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0] || null;

  const handleEntryClick = (mode: PlayMode) => {
    if (activeSession) {
      onLaunchSession(activeSession, mode);
    } else {
      setPendingMode(mode);
      setShowCreateModal(true);
    }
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
      newName.trim() || 'Nouvelle Campagne',
      newCampaign,
      pendingMode,
      selectedHeroes
    );
    onCreateSession(created, pendingMode);
    setShowCreateModal(false);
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
    <div className="min-h-[calc(100vh-3.5rem)] bg-middle-earth px-4 py-8 sm:py-12">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Hero Header */}
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-500/30 bg-amber-950/30 text-amber-300 text-xs font-medium tracking-wider uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            Boîte de base + Toutes les extensions
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-200 to-amber-500 tracking-wide">
            Voyages en Terre du Milieu
          </h1>
          <p className="font-lore text-lg sm:text-xl text-stone-300/90 leading-relaxed">
            Simulez votre table de jeu sans encombrer le salon, en complément direct de l’application officielle.
            Choisissez votre mode d’entrée ci-dessous.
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
                  emboîtables (Voyage & Combat), les pions, les terrains et les ennemis.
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

        {/* Saved Sessions Section */}
        <section className="parchment-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-amber-100">
                Mes Parties & Campagnes
              </h3>
              <p className="text-xs text-stone-400">
                Sauvegarde automatique locale + synchronisation Supabase lorsque vous êtes connecté avec Google.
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

          {sessions.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-stone-700/80 rounded-xl text-stone-400 text-sm">
              Aucune partie enregistrée pour l’instant. Cliquez sur une des 3 entrées ou sur « Nouvelle Partie ».
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sessions.map((s) => {
                const isSelected = activeSession?.id === s.id;
                return (
                  <div
                    key={s.id}
                    className={`rounded-xl p-4 border transition flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-amber-950/20 border-amber-500/45'
                        : 'bg-stone-900/50 border-stone-800 hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-display font-bold text-amber-100">{s.name}</h4>
                          {isSelected && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-stone-400 mt-0.5">
                          {s.campaignName} • Tour {s.round} • {s.board.journey.tiles.length} tuile(s)
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {s.party.map((h) => (
                            <span
                              key={h.uid}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-stone-800/90 border border-stone-700 text-stone-200"
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: h.color }}
                              />
                              {h.name}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleExport(s)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-amber-200 hover:bg-stone-800 transition"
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
                          className="p-1.5 rounded-lg text-stone-400 hover:text-red-400 hover:bg-red-950/40 transition"
                          title="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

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
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Create Session Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-stone-400 mb-1">Nom de la partie</label>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-stone-900 border border-stone-700 focus:border-amber-500 outline-none text-sm text-stone-100"
                  placeholder="Ex: Soirée Vendredi — Arnor"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-400 mb-1">Campagne officielle</label>
                <select
                  value={newCampaign}
                  onChange={(e) => setNewCampaign(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-stone-900 border border-stone-700 focus:border-amber-500 outline-none text-sm text-stone-100"
                >
                  {CAMPAIGNS.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-stone-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  Troupe de Héros ({selectedHeroes.length}/5)
                </label>
                <span className="text-[11px] text-stone-500">Modifiable à tout moment en partie</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                {HERO_CATALOG.map((hero) => {
                  const active = selectedHeroes.includes(hero.id);
                  const exp = EXPANSIONS[hero.expansion];
                  return (
                    <button
                      key={hero.id}
                      type="button"
                      onClick={() => toggleHeroSelection(hero.id)}
                      className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-amber-600/20 border-amber-400/60 text-amber-100'
                          : 'bg-stone-900/70 border-stone-800 text-stone-300 hover:border-stone-600'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: hero.color }}
                          />
                          {hero.name}
                        </div>
                        <div className="text-[10px] text-stone-400 truncate">{exp.short}</div>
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
