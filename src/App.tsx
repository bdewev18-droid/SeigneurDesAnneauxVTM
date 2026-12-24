import React, { useCallback, useEffect, useRef, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { Map as MapIcon, Layers } from 'lucide-react';
import { AppMode, GameSession, PlayMode } from './types/game';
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
} from './lib/gameFactory';
import { TopBar } from './components/TopBar';
import { HomeScreen } from './components/HomeScreen';
import { BoardSimulator } from './components/BoardSimulator';
import { DeckSimulator } from './components/DeckSimulator';
import { Language, loadLanguage, saveLanguage } from './lib/i18n';

export function App() {
  const [mode, setMode] = useState<AppMode>('home');
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [sessions, setSessions] = useState<GameSession[]>(() => loadLocalSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => loadActiveSessionId());
  const [mobileSplitTab, setMobileSplitTab] = useState<'board' | 'deck'>('board');

  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [lastSyncResult, setLastSyncResult] = useState<CloudSyncResult | null>(null);

  const syncTimerRef = useRef<number | null>(null);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0] || null;

  // Persist local sessions whenever they change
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

  const handleManualSave = useCallback(async () => {
    if (!activeSession) return;
    const stamped: GameSession = {
      ...activeSession,
      updatedAt: new Date().toISOString(),
    };
    setSessions((prev) => prev.map((s) => (s.id === stamped.id ? stamped : s)));
    saveLocalSessions(sessions.map((s) => (s.id === stamped.id ? stamped : s)));
    if (user) {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      setSyncStatus('syncing');
      const result = await upsertCloudSession(user, stamped);
      setLastSyncResult(result);
      setSyncStatus(result.ok ? 'synced' : 'error');
    }
  }, [activeSession, sessions, user]);

  const handleLaunchSession = (session: GameSession, playMode: PlayMode) => {
    setActiveSessionId(session.id);
    setMode(playMode);
  };

  const handleCreateSession = (session: GameSession, playMode: PlayMode) => {
    setSessions((prev) => [session, ...prev]);
    setActiveSessionId(session.id);
    setMode(playMode);
    scheduleCloudSync(session);
  };

  const handleImportSession = (imported: GameSession) => {
    const normalized: GameSession = {
      ...imported,
      updatedAt: new Date().toISOString(),
    };
    setSessions((prev) => [normalized, ...prev.filter((s) => s.id !== normalized.id)]);
    setActiveSessionId(normalized.id);
    scheduleCloudSync(normalized);
  };

  const handleDeleteSession = async (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) setActiveSessionId(null);
    if (user) {
      await deleteCloudSession(user, id);
    }
  };

  const handleUpdateSessionById = (id: string, updater: (s: GameSession) => GameSession) => {
    let updatedRef: GameSession | null = null;
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        updatedRef = { ...updater(s), updatedAt: new Date().toISOString() };
        return updatedRef;
      })
    );
    if (updatedRef) scheduleCloudSync(updatedRef);
  };

  return (
    <div
      className={`${
        mode === 'home' || !activeSession ? 'min-h-screen' : 'h-screen overflow-hidden'
      } flex flex-col bg-[#0c0e0c] text-[#ebe3d0]`}
    >
      <TopBar
        mode={mode}
        onChangeMode={setMode}
        session={activeSession}
        onUpdateSession={handleUpdateSession}
        user={user}
        syncStatus={syncStatus}
        lastSyncResult={lastSyncResult}
        lang={lang}
        onChangeLang={setLang}
        onManualSave={handleManualSave}
      />

      {mode === 'home' || !activeSession ? (
        <HomeScreen
          sessions={sessions}
          activeSessionId={activeSession?.id ?? null}
          onLaunchSession={handleLaunchSession}
          onCreateSession={handleCreateSession}
          onDeleteSession={handleDeleteSession}
          onImportSession={handleImportSession}
          onUpdateSessionById={handleUpdateSessionById}
          lang={lang}
          onChangeLang={setLang}
        />
      ) : mode === 'board' ? (
        <main className="flex-1 min-h-0 w-full overflow-hidden">
          <BoardSimulator session={activeSession} onUpdateSession={handleUpdateSession} />
        </main>
      ) : mode === 'deck' ? (
        <main className="flex-1 min-h-0 overflow-hidden max-w-5xl w-full mx-auto border-x border-amber-500/15">
          <DeckSimulator session={activeSession} onUpdateSession={handleUpdateSession} lang={lang} />
        </main>
      ) : (
        /* BOTH: Deck + Plateau */
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Mobile/Portrait Tablet Switcher */}
          <div className="lg:hidden shrink-0 grid grid-cols-2 border-b border-amber-500/20 bg-stone-950 p-1.5 gap-1.5">
            <button
              onClick={() => setMobileSplitTab('board')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                mobileSplitTab === 'board'
                  ? 'bg-amber-600/30 text-amber-100 border border-amber-400/50'
                  : 'text-stone-400'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Plateau
            </button>
            <button
              onClick={() => setMobileSplitTab('deck')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                mobileSplitTab === 'deck'
                  ? 'bg-amber-600/30 text-amber-100 border border-amber-400/50'
                  : 'text-stone-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Decks ({activeSession.party.length})
            </button>
          </div>

          {/* Left: Board */}
          <div
            className={`flex-1 h-full overflow-hidden ${
              mobileSplitTab === 'board' ? 'block' : 'hidden lg:block'
            }`}
          >
            <BoardSimulator session={activeSession} onUpdateSession={handleUpdateSession} compact />
          </div>

          {/* Right: Deck */}
          <div
            className={`w-full lg:w-[480px] xl:w-[540px] shrink-0 h-full border-l border-amber-500/25 overflow-hidden ${
              mobileSplitTab === 'deck' ? 'block' : 'hidden lg:block'
            }`}
          >
            <DeckSimulator session={activeSession} onUpdateSession={handleUpdateSession} compact lang={lang} />
          </div>
        </main>
      )}
    </div>
  );
}

export default App;
