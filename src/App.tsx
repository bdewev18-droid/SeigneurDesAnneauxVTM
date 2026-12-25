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
import { Language, loadLanguage, saveLanguage } from './lib/i18n';
import { buildChapterStartingTiles, TOTAL_CHAPTERS } from './data/chapterPresets';

export function App() {
  const [view, setView] = useState<'home' | 'board'>('home');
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

  const handleCreateSession = (session: GameSession) => {
    setSessions((prev) => [session, ...prev]);
    setActiveSessionId(session.id);
    setView('board');
    scheduleCloudSync(session);
  };

  const handleDeleteSession = async (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) setActiveSessionId(null);
    if (user) {
      await deleteCloudSession(user, id);
    }
  };

  const handleCompleteChapter = () => {
    if (!activeSession) return;
    const currentChapter = activeSession.chapter ?? 1;

    if (currentChapter >= TOTAL_CHAPTERS) {
      const ok = confirm(
        lang === 'en'
          ? `Finish "${activeSession.campaignName}" (Chapter ${TOTAL_CHAPTERS}/${TOTAL_CHAPTERS})?`
          : `Terminer l'histoire « ${activeSession.campaignName} » (Chapitre ${TOTAL_CHAPTERS}/${TOTAL_CHAPTERS}) ?`
      );
      if (!ok) return;
      handleUpdateSession((s) => ({
        ...s,
        chapter: TOTAL_CHAPTERS,
        status: 'completed',
      }));
      setView('home');
      return;
    }

    const nextChapter = currentChapter + 1;
    const ok = confirm(
      lang === 'en'
        ? `Complete Chapter ${currentChapter} and open Chapter ${nextChapter}/${TOTAL_CHAPTERS}? The board will reset for the new chapter.`
        : `Terminer le chapitre ${currentChapter} et ouvrir le chapitre ${nextChapter}/${TOTAL_CHAPTERS} ? Le plateau sera réinitialisé pour le nouveau chapitre.`
    );
    if (!ok) return;

    const { activeMap, journeyTiles, battleTiles } = buildChapterStartingTiles(
      activeSession.campaignId,
      nextChapter
    );

    const freshHeroTokens = activeSession.party.map((h, idx) => ({
      uid: uid(),
      category: 'hero' as const,
      templateId: h.heroId,
      label: h.name,
      x: 100 + idx * 54,
      y: 100,
      color: h.color,
      heroUid: h.uid,
    }));

    handleUpdateSession((s) => ({
      ...s,
      chapter: nextChapter,
      round: 1,
      status: 'in_progress',
      board: {
        ...s.board,
        activeMap,
        journey: {
          tiles: journeyTiles,
          tokens: activeMap === 'journey' ? freshHeroTokens : [],
        },
        battle: {
          tiles: battleTiles,
          tokens: activeMap === 'battle' ? freshHeroTokens : [],
        },
      },
    }));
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
        onCompleteChapter={handleCompleteChapter}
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
        <main className="flex-1 min-h-0 w-full overflow-hidden">
          <BoardSimulator session={activeSession} onUpdateSession={handleUpdateSession} />
        </main>
      )}
    </div>
  );
}

export default App;
