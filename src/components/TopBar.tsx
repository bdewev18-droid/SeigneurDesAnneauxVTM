import React, { useState } from 'react';
import { User } from '@supabase/supabase-js';
import {
  Home,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  AlertTriangle,
  Copy,
  Check,
  CheckCircle2,
  Trophy,
} from 'lucide-react';
import { GameSession } from '../types/game';
import { CloudSyncResult, isSupabaseConfigured, signInWithGoogle, signOutGoogle } from '../lib/supabase';
import { Language } from '../lib/i18n';
import { TOTAL_CHAPTERS } from '../data/chapterPresets';

interface TopBarProps {
  view: 'home' | 'board';
  onGoHome: () => void;
  session: GameSession | null;
  onCompleteChapter?: () => void;
  user: User | null;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  lastSyncResult: CloudSyncResult | null;
  lang: Language;
  onChangeLang: (lang: Language) => void;
}

const SCHEMA_SQL_SNIPPET = `create table if not exists public.vtm_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Nouvelle Campagne',
  campaign_name text not null default 'Les Os d''Arnor',
  mode text not null default 'board',
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.vtm_sessions enable row level security;
create policy "vtm_own_all" on public.vtm_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);`;

export const TopBar: React.FC<TopBarProps> = ({
  view,
  onGoHome,
  session,
  onCompleteChapter,
  user,
  syncStatus,
  lastSyncResult,
  lang,
  onChangeLang,
}) => {
  const [authLoading, setAuthLoading] = useState(false);
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const currentChapter = session?.chapter ?? 1;
  const isFinalChapter = currentChapter >= TOTAL_CHAPTERS;
  const isCompleted = session?.status === 'completed';

  const handleSignIn = async () => {
    try {
      setAuthLoading(true);
      await signInWithGoogle();
    } catch (err) {
      console.error(err);
      alert('Erreur de connexion Google via Supabase.');
    } finally {
      setAuthLoading(false);
    }
  };

  const copySql = () => {
    navigator.clipboard.writeText(SCHEMA_SQL_SNIPPET);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-14 border-b border-amber-500/20 bg-[#0d100d]/95 backdrop-blur-md px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Left: Brand & Back Home */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            onClick={onGoHome}
            className="flex items-center gap-1.5 sm:gap-2 px-1 sm:px-2 py-1 rounded-lg hover:bg-amber-500/10 transition text-left min-w-0 cursor-pointer shrink-0"
            title={lang === 'en' ? 'Back to Home' : "Retour à l'accueil"}
          >
            {view === 'board' ? (
              <>
                <img
                  src="./favicon.png"
                  alt="Terre du Milieu"
                  className="sm:hidden h-8 w-8 rounded-lg border border-amber-500/40 object-cover shrink-0"
                />
                <img
                  src="./assets/logo-lotr.webp"
                  alt="The Lord of the Rings: Journeys in Middle-earth"
                  className="hidden sm:block h-10 w-auto object-contain shrink-0 drop-shadow-[0_1px_6px_rgba(245,185,66,0.35)]"
                />
              </>
            ) : (
              <img
                src="./assets/logo-lotr.webp"
                alt="The Lord of the Rings: Journeys in Middle-earth"
                className="h-9 sm:h-10 w-auto object-contain shrink-0 drop-shadow-[0_1px_6px_rgba(245,185,66,0.35)]"
              />
            )}
            {view === 'board' && session && (
              <div className="leading-tight min-w-0 hidden md:block border-l border-amber-500/25 pl-2">
                <div className="text-[11px] font-semibold text-amber-200 truncate max-w-[180px]">
                  {session.campaignName}
                </div>
                <div className="text-[10px] text-stone-400">
                  {lang === 'en' ? 'Chapter' : 'Chapitre'} {currentChapter}/{TOTAL_CHAPTERS}
                </div>
              </div>
            )}
          </button>

          {view === 'board' && (
            <button
              onClick={onGoHome}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-700/70 text-stone-300 hover:text-amber-200 hover:border-amber-500/40 text-xs transition shrink-0"
              title={lang === 'en' ? 'Home & Stories' : 'Accueil & Histoires'}
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{lang === 'en' ? 'Home' : 'Accueil'}</span>
            </button>
          )}
        </div>

        {/* Center: Chapter Progress + "Terminer le chapitre" button (Board view only) */}
        {view === 'board' && session && onCompleteChapter && (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-lg bg-stone-900/90 border border-stone-700/80 text-xs text-stone-200">
              <span className="font-display font-bold text-amber-200">
                {lang === 'en' ? 'Chapter' : 'Chapitre'} {currentChapter}/{TOTAL_CHAPTERS}
              </span>
            </div>
            {isCompleted ? (
              <span className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/45 text-emerald-200 text-[11px] sm:text-xs font-semibold whitespace-nowrap">
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{lang === 'en' ? 'Story Completed' : 'Victoire • Terminée'}</span>
                <span className="sm:hidden">Terminée</span>
              </span>
            ) : session.status === 'archived' ? (
              <span className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-lg bg-red-950/60 border border-red-500/45 text-red-200 text-[11px] sm:text-xs font-semibold whitespace-nowrap">
                <span>{lang === 'en' ? 'Archived (Defeat)' : 'Archivée (Défaite)'}</span>
              </span>
            ) : (
              <button
                onClick={onCompleteChapter}
                className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-400/55 text-amber-100 text-[11px] sm:text-xs font-semibold transition cursor-pointer whitespace-nowrap"
              >
                {isFinalChapter ? (
                  <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {lang === 'en' ? 'Chapter Finished' : 'Chapitre terminé'}
                </span>
                <span className="sm:hidden">Ch.{currentChapter}/{TOTAL_CHAPTERS}</span>
              </button>
            )}
          </div>
        )}

        {/* Right: Language Switcher + Cloud Status + Google Auth */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Language Toggle FR / EN */}
          <div className="flex items-center bg-stone-900 border border-stone-700/80 rounded-lg p-0.5 text-[11px] font-bold">
            <button
              onClick={() => onChangeLang('fr')}
              className={`px-2 py-0.5 rounded transition ${
                lang === 'fr' ? 'bg-amber-600/35 text-amber-100' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              FR
            </button>
            <button
              onClick={() => onChangeLang('en')}
              className={`px-2 py-0.5 rounded transition ${
                lang === 'en' ? 'bg-amber-600/35 text-amber-100' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              EN
            </button>
          </div>

          {/* Cloud Sync Indicator */}
          {user && (
            <button
              onClick={() => {
                if (lastSyncResult?.missingTable || syncStatus === 'error') setShowSqlModal(true);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border transition ${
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
                  ? 'Erreur Supabase — cliquer pour voir le SQL'
                  : syncStatus === 'synced'
                  ? 'Sauvegardé automatiquement dans le Cloud'
                  : 'Synchronisation...'
              }
            >
              {syncStatus === 'error' ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : syncStatus === 'local' ? (
                <CloudOff className="w-3.5 h-3.5" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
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
                  title={`${lang === 'en' ? 'Sign out' : 'Déconnecter'} (${user.email})`}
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
                <span>
                  {authLoading
                    ? lang === 'en'
                      ? 'Signing in...'
                      : 'Connexion...'
                    : lang === 'en'
                    ? 'Google Sign-In'
                    : 'Connexion Google'}
                </span>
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
                  Exécutez ce script SQL une seule fois dans <strong>Supabase → SQL Editor</strong>.
                </p>
              </div>
              <button
                onClick={() => setShowSqlModal(false)}
                className="text-stone-400 hover:text-white text-sm px-2 py-1"
              >
                ✕
              </button>
            </div>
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
