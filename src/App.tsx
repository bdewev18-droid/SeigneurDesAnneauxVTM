import React, { useCallback, useEffect, useRef, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { GameSession } from './types/game';
import {
  CloudSyncResult,
  deleteCloudSession,
  fetchCloudSessions,
  supabase,
  upsertCloudSession,
} from './lib/supabase';
import {
  loadActiveSessionId,
  loadLocalSessions,
  saveActiveSessionId,
  saveLocalSessions,
  uid,
} from './lib/gameFactory';
import { TopBar } from './components/TopBar';
import { HomeScreen } from './components/HomeScreen';
import { BoardSimulator } from './components/BoardSimulator';
import { NotesView } from './components/NotesView';
import { RelationChartView } from './components/RelationChartView';
import { Map as MapIcon, BookOpen, Network, CheckCircle2, Trophy } from 'lucide-react';
import { Language, loadLanguage, saveLanguage } from './lib/i18n';
import { buildChapterStartingTiles, TOTAL_CHAPTERS } from './data/chapterPresets';

export function App() {
  const [view, setView] = useState<'home' | 'board'>('home');
  const [activeTab, setActiveTab] = useState<'board' | 'notes' | 'relations'>('board');
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [sessions, setSessions] = useState<GameSession[]>(() => loadLocalSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => loadActiveSessionId());

  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [lastSyncResult, setLastSyncResult] = useState<CloudSyncResult | null>(null);

  const syncTimerRef = useRef<number | null>(null);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0] || null;

  useEffect(() => {
    saveLocalSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveActiveSessionId(activeSessionId);
  }, [activeSessionId]);

  useEffect(() => {
    saveLanguage(lang);
  }, [lang]);

  // Listen to Supabase Auth (Google OAuth)
  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, authSession) => {
      setUser(authSession?.user ?? null);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  // Load cloud sessions on sign-in and merge by updatedAt
  useEffect(() => {
    if (!user) {
      setSyncStatus('local');
      setLastSyncResult(null);
      return;
    }

    let cancelled = false;
    setSyncStatus('syncing');

    fetchCloudSessions(user).then(({ sessions: cloudSessions, sync }) => {
      if (cancelled) return;
      setLastSyncResult(sync);
      if (!sync.ok) {
        setSyncStatus('error');
        return;
      }

      setSessions((local) => {
        const merged = new Map<string, GameSession>();
        for (const s of local) merged.set(s.id, s);
        for (const c of cloudSessions) {
          const existing = merged.get(c.id);
          if (!existing || new Date(c.updatedAt) > new Date(existing.updatedAt)) {
            merged.set(c.id, c);
          }
        }
        return Array.from(merged.values()).sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });
      setSyncStatus('synced');
    });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const scheduleCloudSync = useCallback(
    (sessionToSync: GameSession) => {
      if (!user) return;
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      setSyncStatus('syncing');
      syncTimerRef.current = window.setTimeout(async () => {
        const result = await upsertCloudSession(user, sessionToSync);
        setLastSyncResult(result);
        setSyncStatus(result.ok ? 'synced' : 'error');
      }, 900);
    },
    [user]
  );

  const handleUpdateSession = useCallback(
    (updater: (s: GameSession) => GameSession) => {
      if (!activeSession) return;
      const updated: GameSession = {
        ...updater(activeSession),
        updatedAt: new Date().toISOString(),
      };
      setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      scheduleCloudSync(updated);
    },
    [activeSession, scheduleCloudSync]
  );

  const handleOpenSession = (session: GameSession) => {
    setActiveSessionId(session.id);
    setView('board');
  };

  const [pendingChapterChoice, setPendingChapterChoice] = useState<{ chapter: number } | null>(null);

  const handleCreateSession = (session: GameSession) => {
    setSessions((prev) => [session, ...prev]);
    setActiveSessionId(session.id);
    setView('board');
    setPendingChapterChoice({ chapter: session.chapter ?? 1 });
    scheduleCloudSync(session);
  };

  const handleSelectChapterBoardType = (chosenMap: 'journey' | 'battle') => {
    if (!activeSession || !pendingChapterChoice) return;
    const chap = pendingChapterChoice.chapter;
    setPendingChapterChoice(null);

    const { journeyTiles, battleTiles } = buildChapterStartingTiles(activeSession.campaignId, chap);
    const defaultBattleTile =
      battleTiles.length > 0
        ? battleTiles
        : [
            {
              uid: uid(),
              code: 'C1',
              side: 'A' as const,
              gridX: 0,
              gridY: 0,
              rotation: 0,
              explored: true,
              locked: false,
            },
          ];

    const freshHeroTokens = activeSession.party.map((h, idx) => ({
      uid: uid(),
      category: 'hero' as const,
      templateId: h.heroId,
      label: h.name,
      x: 120 + idx * 54,
      y: 120,
      color: h.color,
      heroUid: h.uid,
    }));

    handleUpdateSession((s) => ({
      ...s,
      chapter: chap,
      round: 1,
      status: 'in_progress',
      board: {
        ...s.board,
        activeMap: chosenMap,
        journey: {
          tiles: chosenMap === 'journey' ? journeyTiles : [],
          tokens: chosenMap === 'journey' ? freshHeroTokens : [],
        },
        battle: {
          tiles: chosenMap === 'battle' ? defaultBattleTile : [],
          tokens: chosenMap === 'battle' ? freshHeroTokens : [],
        },
      },
    }));
  };

  const handleDeleteSession = async (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) setActiveSessionId(null);
    if (user) {
      await deleteCloudSession(user, id);
    }
  };

  const [showChapterModal, setShowChapterModal] = useState(false);

  const handleOpenChapterModal = () => {
    if (!activeSession) return;
    setShowChapterModal(true);
  };

  const handleChapterVictory = () => {
    if (!activeSession) return;
    const currentChapter = activeSession.chapter ?? 1;
    setShowChapterModal(false);

    if (currentChapter >= TOTAL_CHAPTERS) {
      handleUpdateSession((s) => ({
        ...s,
        chapter: TOTAL_CHAPTERS,
        status: 'completed',
      }));
      setView('home');
      return;
    }

    const nextChapter = currentChapter + 1;
    // Ask the player whether the next chapter is a Journey Map or a Battle Map!
    setPendingChapterChoice({ chapter: nextChapter });
  };

  const handleChapterDefeatArchive = () => {
    if (!activeSession) return;
    setShowChapterModal(false);
    handleUpdateSession((s) => ({
      ...s,
      status: 'archived',
    }));
    setView('home');
  };

  return (
    <div
      className={`${
        view === 'home' || !activeSession ? 'min-h-screen' : 'h-screen overflow-hidden'
      } flex flex-col bg-[#0c0e0c] text-[#ebe3d0]`}
    >
      <TopBar
        view={view}
        onGoHome={() => setView('home')}
        session={activeSession}
        onCompleteChapter={handleOpenChapterModal}
        user={user}
        syncStatus={syncStatus}
        lastSyncResult={lastSyncResult}
        lang={lang}
        onChangeLang={setLang}
      />

      {view === 'home' || !activeSession ? (
        <HomeScreen
          sessions={sessions}
          onOpenSession={handleOpenSession}
          onCreateSession={handleCreateSession}
          onDeleteSession={handleDeleteSession}
          lang={lang}
        />
      ) : (
        <>
          <main className="flex-1 min-h-0 w-full overflow-hidden">
            {activeTab === 'board' && (
              <BoardSimulator session={activeSession} onUpdateSession={handleUpdateSession} />
            )}
            {activeTab === 'notes' && (
              <NotesView
                session={activeSession}
                onUpdateSession={handleUpdateSession}
                lang={lang}
              />
            )}
            {activeTab === 'relations' && (
              <RelationChartView
                session={activeSession}
                onUpdateSession={handleUpdateSession}
                lang={lang}
              />
            )}
          </main>

          {/* Bottom Navigation Bar (Mobile-first & sleek desktop bar) */}
          <nav className="h-14 shrink-0 border-t border-amber-500/25 bg-[#0d100d]/95 backdrop-blur-md px-2 sm:px-6 flex items-center justify-around sm:justify-center sm:gap-4 z-30">
            <button
              onClick={() => setActiveTab('board')}
              className={`flex-1 sm:flex-initial sm:min-w-[130px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 py-1.5 px-3 rounded-xl transition cursor-pointer ${
                activeTab === 'board'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              }`}
            >
              <MapIcon className="w-4 h-4 shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold">
                {lang === 'en' ? 'Board' : 'Plateau'}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('notes')}
              className={`flex-1 sm:flex-initial sm:min-w-[130px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 py-1.5 px-3 rounded-xl transition cursor-pointer relative ${
                activeTab === 'notes'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold">
                {lang === 'en' ? 'Notes' : 'Notes'}
              </span>
              {(activeSession.notesEntries?.length ?? 0) > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/25 text-amber-300 font-bold">
                  {activeSession.notesEntries!.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('relations')}
              className={`flex-1 sm:flex-initial sm:min-w-[130px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 py-1.5 px-3 rounded-xl transition cursor-pointer relative ${
                activeTab === 'relations'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              }`}
            >
              <Network className="w-4 h-4 shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold">
                {lang === 'en' ? 'Characters' : 'Organigramme'}
              </span>
              {(activeSession.relationGraph?.nodes.length ?? 0) > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/25 text-amber-300 font-bold">
                  {activeSession.relationGraph!.nodes.length}
                </span>
              )}
            </button>

            <div className="w-px h-7 bg-stone-800 mx-0.5 sm:mx-2 shrink-0" />

            {activeSession.status === 'completed' ? (
              <span className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 py-1.5 px-2.5 sm:px-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-[10px] sm:text-xs font-bold shrink-0">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>{lang === 'en' ? 'Done' : 'Terminée'}</span>
              </span>
            ) : activeSession.status === 'archived' ? (
              <span className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 py-1.5 px-2.5 sm:px-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-[10px] sm:text-xs font-bold shrink-0">
                <span>{lang === 'en' ? 'Archived' : 'Archivée'}</span>
              </span>
            ) : (
              <button
                onClick={handleOpenChapterModal}
                className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 py-1.5 px-2.5 sm:px-3.5 rounded-xl bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-500/40 text-emerald-200 transition cursor-pointer shrink-0"
                title={lang === 'en' ? 'Finish current chapter' : 'Terminer le chapitre en cours'}
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span className="text-[10px] sm:text-xs font-bold whitespace-nowrap">
                  <span className="sm:hidden">{lang === 'en' ? 'End Ch.' : 'Fin ch.'}</span>
                  <span className="hidden sm:inline">
                    {lang === 'en' ? 'Finish Chapter' : 'Fin du chapitre'}
                  </span>
                </span>
              </button>
            )}
          </nav>
        </>
      )}

      {/* Chapter Start Modal: Choose Journey Map OR Battle Map (mutually exclusive per chapter!) */}
      {pendingChapterChoice && activeSession && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md parchment-panel gold-border-glow rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="space-y-1 text-center">
              <div className="text-xs uppercase tracking-widest text-amber-400/90 font-semibold">
                {activeSession.campaignName} • {lang === 'en' ? 'Chapter' : 'Chapitre'}{' '}
                {pendingChapterChoice.chapter}/{TOTAL_CHAPTERS}
              </div>
              <h3 className="font-display text-xl font-bold text-amber-100">
                {lang === 'en' ? 'Choose Chapter Board Type' : 'Type de plateau pour ce chapitre'}
              </h3>
              <p className="text-xs text-stone-300 leading-relaxed">
                {lang === 'en'
                  ? 'A chapter takes place either on a Journey Map or on a Battle Map.'
                  : 'Un chapitre se joue soit en phase Voyage (tuiles hexagonales), soit en zone de Combat.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <button
                onClick={() => handleSelectChapterBoardType('journey')}
                className="w-full p-4 rounded-xl bg-amber-950/60 hover:bg-amber-900/60 border border-amber-500/50 text-left transition cursor-pointer"
              >
                <div className="text-sm font-bold text-amber-100">
                  🗺️ {lang === 'en' ? 'Journey Map (Exploration)' : 'Carte de Voyage (Exploration)'}
                </div>
                <div className="text-[11px] text-amber-200/75 mt-1">
                  {lang === 'en'
                    ? 'Hexagonal tiles (100–400), fog of war, exploration flags & interaction tokens.'
                    : 'Tuiles hexagonales (100–400), brouillard d’exploration, drapeaux et pions d’interaction.'}
                </div>
              </button>

              <button
                onClick={() => handleSelectChapterBoardType('battle')}
                className="w-full p-4 rounded-xl bg-red-950/60 hover:bg-red-900/60 border border-red-500/50 text-left transition cursor-pointer"
              >
                <div className="text-sm font-bold text-red-100">
                  ⚔️ {lang === 'en' ? 'Battle Map (Tactical Combat)' : 'Zone de Combat (Affrontement)'}
                </div>
                <div className="text-[11px] text-red-200/75 mt-1">
                  {lang === 'en'
                    ? 'Battle boards (C1–C4) with 3D walls, rivers, tables, barrels, statues & terrain.'
                    : 'Plateaux de combat (C1–C4) avec murs, rivières, tables, tonneaux, statues et terrains 3D.'}
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chapter Finished Modal: Victory (Next Chapter) vs Defeat (Archive) */}
      {showChapterModal && activeSession && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md parchment-panel gold-border-glow rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-widest text-amber-400/90 font-semibold">
                {activeSession.campaignName} • {lang === 'en' ? 'Chapter' : 'Chapitre'}{' '}
                {activeSession.chapter ?? 1}/{TOTAL_CHAPTERS}
              </div>
              <h3 className="font-display text-lg font-bold text-amber-100">
                {lang === 'en' ? 'Chapter Finished' : 'Chapitre terminé'}
              </h3>
              <p className="text-xs text-stone-300 leading-relaxed">
                {lang === 'en'
                  ? 'What is the outcome of this chapter?'
                  : 'Quelle est l’issue de ce chapitre ?'}
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                onClick={handleChapterVictory}
                className="w-full p-3.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/50 text-left transition cursor-pointer flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-emerald-100">
                    🏆{' '}
                    {(activeSession.chapter ?? 1) >= TOTAL_CHAPTERS
                      ? lang === 'en'
                        ? 'Victory — Complete Story'
                        : 'Victoire — Terminer la campagne'
                      : lang === 'en'
                      ? `Victory — Next Chapter (${(activeSession.chapter ?? 1) + 1}/${TOTAL_CHAPTERS})`
                      : `Victoire — Passer au chapitre ${(activeSession.chapter ?? 1) + 1}/${TOTAL_CHAPTERS}`}
                  </div>
                  <div className="text-[11px] text-emerald-200/75 mt-0.5">
                    {lang === 'en'
                      ? 'Resets the board with the next chapter starting tiles.'
                      : 'Ouvre le chapitre suivant avec sa mise en place de départ.'}
                  </div>
                </div>
              </button>

              <button
                onClick={handleChapterDefeatArchive}
                className="w-full p-3.5 rounded-xl bg-red-950/60 hover:bg-red-900/60 border border-red-500/45 text-left transition cursor-pointer flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-red-100">
                    💀 {lang === 'en' ? 'Defeat — Archive Game' : 'Défaite — Archiver la partie'}
                  </div>
                  <div className="text-[11px] text-red-200/75 mt-0.5">
                    {lang === 'en'
                      ? 'Archives this campaign in your history and returns to Home.'
                      : 'Archive cette partie dans votre historique et retourne à l’accueil.'}
                  </div>
                </div>
              </button>
            </div>

            <div className="flex justify-end pt-1">
              <button
                onClick={() => setShowChapterModal(false)}
                className="px-3.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-200 transition cursor-pointer"
              >
                {lang === 'en' ? 'Cancel' : 'Continuer le chapitre'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
