import React, { useState } from 'react';
import { User } from '@supabase/supabase-js';
import {
  Map,
  Layers,
  LayoutGrid,
  Home,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  AlertTriangle,
  Copy,
  Check,
  ChevronRight,
  BookOpen,
  Flame,
  Save,
} from 'lucide-react';
import { AppMode, GameSession, PlayMode, TurnPhase } from '../types/game';
import { CloudSyncResult, isSupabaseConfigured, signInWithGoogle, signOutGoogle } from '../lib/supabase';
import { Language } from '../lib/i18n';

interface TopBarProps {
  mode: AppMode;
  onChangeMode: (mode: AppMode) => void;
  session: GameSession | null;
  onUpdateSession: (updater: (s: GameSession) => GameSession) => void;
  user: User | null;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  lastSyncResult: CloudSyncResult | null;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  onManualSave?: () => Promise<void>;
}

const PHASE_LABELS: Record<TurnPhase, { label: string; next: TurnPhase; color: string }> = {
  action: { label: 'Phase Action', next: 'shadow', color: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/50' },
  shadow: { label: 'Phase Ombre', next: 'rally', color: 'text-red-300 border-red-500/40 bg-red-950/50' },
  rally: { label: 'Phase Ralliement', next: 'action', color: 'text-amber-300 border-amber-500/40 bg-amber-950/50' },
};

const SCHEMA_SQL_SNIPPET = `create table if not exists public.vtm_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Nouvelle Campagne',
  campaign_name text not null default 'Les Os d''Arnor',
  mode text not null default 'both',
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.vtm_sessions enable row level security;
create policy "vtm_own_all" on public.vtm_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);`;

export const TopBar: React.FC<TopBarProps> = ({
  mode,
  onChangeMode,
  session,
  onUpdateSession,
  user,
  syncStatus,
  lastSyncResult,
  lang,
  onChangeLang,
  onManualSave,
}) => {
  const [authLoading, setAuthLoading] = useState(false);
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const handleSaveClick = async () => {
    if (!onManualSave) return;
    await onManualSave();
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1800);
  };

  const handleSignIn = async () => {
    try {
      setAuthLoading(true);
      await signInWithGoogle();
    } catch (err) {
      console.error(err);
      alert('Erreur de connexion Google via Supabase. Vérifiez que le provider Google est activé dans votre tableau de bord Supabase.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdvancePhase = () => {
    if (!session) return;
    onUpdateSession((s) => {
      const nextPhase = PHASE_LABELS[s.phase].next;
      const nextRound = s.phase === 'rally' ? s.round + 1 : s.round;
      return {
        ...s,
        phase: nextPhase,
        round: nextRound,
        party:
          nextPhase === 'action'
            ? s.party.map((h) => ({ ...h, actionsRemaining: 2 }))
            : s.party,
      };
    });
  };

  const handleSelectPlayMode = (playMode: PlayMode) => {
    onChangeMode(playMode);
    if (session) {
      onUpdateSession((s) => ({ ...s, mode: playMode }));
    }
  };

  const copySql = () => {
    navigator.clipboard.writeText(SCHEMA_SQL_SNIPPET);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-14 border-b border-amber-500/20 bg-[#0d100d]/95 backdrop-blur-md px-3 flex items-center justify-between gap-2">
        {/* Left: Brand & Home */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => onChangeMode('home')}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-amber-500/10 transition text-left"
            title="Retour à l'accueil"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-500/30 to-amber-900/40 border border-amber-400/50 flex items-center justify-center text-amber-300 font-display font-bold text-sm shrink-0">
              VTM
            </div>
            <div className="hidden sm:block leading-tight truncate">
              <div className="font-display text-sm font-bold text-amber-200 tracking-wide truncate">
                Terre du Milieu
              </div>
              <div className="text-[11px] text-stone-400 truncate max-w-[160px]">
                {session ? session.name : 'Compagnon Table'}
              </div>
            </div>
          </button>

          {mode !== 'home' && (
            <button
              onClick={() => onChangeMode('home')}
              className="p-1.5 rounded-lg border border-stone-700/70 text-stone-300 hover:text-amber-200 hover:border-amber-500/40 transition"
              title="Accueil & Parties"
            >
              <Home className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Center: 3-Entry Mode Switcher */}
        {session && mode !== 'home' && (
          <div className="flex items-center gap-1 bg-stone-900/90 border border-amber-500/20 rounded-xl p-1">
            <button
              onClick={() => handleSelectPlayMode('board')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                mode === 'board'
                  ? 'bg-amber-600/30 text-amber-100 border border-amber-400/40 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Map className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Plateau</span>
            </button>
            <button
              onClick={() => handleSelectPlayMode('deck')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                mode === 'deck'
                  ? 'bg-amber-600/30 text-amber-100 border border-amber-400/40 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Deck</span>
            </button>
            <button
              onClick={() => handleSelectPlayMode('both')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                mode === 'both'
                  ? 'bg-amber-600/30 text-amber-100 border border-amber-400/40 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Deck + Plateau</span>
            </button>
          </div>
        )}

        {/* Right: Round/Phase + Lore/Threat + Google Auth */}
        <div className="flex items-center gap-2">
          {session && mode !== 'home' && (
            <div className="hidden lg:flex items-center gap-2 mr-1">
              {/* Lore */}
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-900/80 border border-stone-700/60 text-xs">
                <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                <button
                  onClick={() => onUpdateSession((s) => ({ ...s, lore: Math.max(0, s.lore - 1) }))}
                  className="px-1 text-stone-400 hover:text-white"
                >
                  -
                </button>
                <span className="font-semibold text-sky-200 min-w-[16px] text-center">{session.lore}</span>
                <button
                  onClick={() => onUpdateSession((s) => ({ ...s, lore: s.lore + 1 }))}
                  className="px-1 text-stone-400 hover:text-white"
                >
                  +
                </button>
              </div>

              {/* Threat */}
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-900/80 border border-stone-700/60 text-xs">
                <Flame className="w-3.5 h-3.5 text-red-400" />
                <button
                  onClick={() => onUpdateSession((s) => ({ ...s, threat: Math.max(0, s.threat - 1) }))}
                  className="px-1 text-stone-400 hover:text-white"
                >
                  -
                </button>
                <span className="font-semibold text-red-200 min-w-[16px] text-center">{session.threat}</span>
                <button
                  onClick={() => onUpdateSession((s) => ({ ...s, threat: s.threat + 1 }))}
                  className="px-1 text-stone-400 hover:text-white"
                >
                  +
                </button>
              </div>

              {/* Round & Phase */}
              <button
                onClick={handleAdvancePhase}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition hover:brightness-110 ${PHASE_LABELS[session.phase].color}`}
                title="Cliquer pour passer à la phase suivante"
              >
                <span className="opacity-75">T{session.round}</span>
                <span>•</span>
                <span>{PHASE_LABELS[session.phase].label}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Manual Save Button */}
          {session && mode !== 'home' && onManualSave && (
            <button
              onClick={handleSaveClick}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                justSaved
                  ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200'
                  : 'border-amber-500/35 bg-stone-900 hover:bg-amber-950/40 text-amber-100'
              }`}
              title={lang === 'en' ? 'Save now (Local + Cloud)' : 'Sauvegarder maintenant (Local + Cloud)'}
            >
              {justSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {justSaved
                  ? lang === 'en'
                    ? 'Saved'
                    : 'Sauvegardé'
                  : lang === 'en'
                  ? 'Save'
                  : 'Sauvegarder'}
              </span>
            </button>
          )}

          {/* Language Toggle FR / EN */}
          <div className="flex items-center bg-stone-900 border border-stone-700/80 rounded-lg p-0.5 text-[11px] font-bold">
            <button
              onClick={() => onChangeLang('fr')}
              className={`px-1.5 py-0.5 rounded transition ${
                lang === 'fr' ? 'bg-amber-600/35 text-amber-100' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              FR
            </button>
            <button
              onClick={() => onChangeLang('en')}
              className={`px-1.5 py-0.5 rounded transition ${
                lang === 'en' ? 'bg-amber-600/35 text-amber-100' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              EN
            </button>
          </div>

          {/* Sync Status */}
          {user && (
            <button
              onClick={() => {
                if (lastSyncResult?.missingTable || syncStatus === 'error') setShowSqlModal(true);
              }}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs border transition ${
                syncStatus === 'synced'
                  ? 'border-emerald-500/30 bg-emerald-950/40 text-emerald-300'
                  : syncStatus === 'syncing'
                  ? 'border-amber-500/30 bg-amber-950/40 text-amber-300'
                  : syncStatus === 'error'
                  ? 'border-red-500/40 bg-red-950/50 text-red-300 cursor-pointer hover:bg-red-900/50'
                  : 'border-stone-700 bg-stone-900 text-stone-400'
              }`}
              title={
                syncStatus === 'error'
                  ? 'Table Supabase manquante ou erreur — cliquer pour voir le SQL'
                  : syncStatus === 'synced'
                  ? 'Sauvegardé dans Supabase'
                  : 'Sauvegarde locale'
              }
            >
              {syncStatus === 'error' ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : syncStatus === 'local' ? (
                <CloudOff className="w-3.5 h-3.5" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span className="hidden xl:inline">
                {syncStatus === 'synced'
                  ? 'Cloud'
                  : syncStatus === 'syncing'
                  ? 'Sync...'
                  : syncStatus === 'error'
                  ? 'Config SQL'
                  : 'Local'}
              </span>
            </button>
          )}

          {/* Google Auth */}
          {isSupabaseConfigured && (
            user ? (
              <div className="flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-lg bg-stone-900/90 border border-stone-700/70">
                {user.user_metadata?.avatar_url ? (
                  <img
                    src={user.user_metadata.avatar_url}
                    alt=""
                    className="w-6 h-6 rounded-full border border-amber-400/40"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-amber-700/40 text-amber-200 text-xs flex items-center justify-center font-bold">
                    {(user.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <button
                  onClick={() => signOutGoogle()}
                  className="p-1 text-stone-400 hover:text-red-300 transition"
                  title={`Déconnecter (${user.email})`}
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={handleSignIn}
                disabled={authLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-100 text-xs font-medium transition disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authLoading ? 'Connexion...' : 'Connexion Google'}</span>
              </button>
            )
          )}
        </div>
      </header>

      {/* SQL Setup Modal if Supabase table missing */}
      {showSqlModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-amber-200">
                  Initialiser la table Supabase (vtm_sessions)
                </h3>
                <p className="text-xs text-stone-400 mt-1">
                  Vos parties sont déjà sauvegardées localement. Pour activer la synchronisation cloud Supabase,
                  exécutez ce script SQL une seule fois dans <strong>Supabase → SQL Editor</strong> (ou utilisez le fichier{' '}
                  <code>supabase/schema.sql</code> du repo).
                </p>
              </div>
              <button
                onClick={() => setShowSqlModal(false)}
                className="text-stone-400 hover:text-white text-sm px-2 py-1"
              >
                ✕
              </button>
            </div>

            {lastSyncResult?.error && (
              <div className="text-xs text-red-300 bg-red-950/50 border border-red-500/30 rounded-lg px-3 py-2">
                Détail : {lastSyncResult.error}
              </div>
            )}

            <pre className="bg-black/60 border border-stone-700 rounded-xl p-3 text-xs text-amber-100/90 overflow-x-auto max-h-60">
              {SCHEMA_SQL_SNIPPET}
            </pre>

            <div className="flex justify-end gap-2">
              <button
                onClick={copySql}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs transition"
              >
                {copiedSql ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedSql ? 'Copié !' : 'Copier le SQL'}
              </button>
              <button
                onClick={() => setShowSqlModal(false)}
                className="px-4 py-2 rounded-lg border border-stone-600 text-stone-200 hover:bg-stone-800 text-xs transition"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
