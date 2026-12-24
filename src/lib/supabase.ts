import { createClient, User } from '@supabase/supabase-js';
import { GameSession } from '../types/game';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function signInWithGoogle() {
  if (!supabase) throw new Error('Supabase non configuré.');
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}${window.location.pathname}`,
    },
  });
  if (error) throw error;
}

export async function signOutGoogle() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export interface CloudSyncResult {
  ok: boolean;
  missingTable?: boolean;
  error?: string;
}

export async function fetchCloudSessions(user: User): Promise<{ sessions: GameSession[]; sync: CloudSyncResult }> {
  if (!supabase) return { sessions: [], sync: { ok: false, error: 'Supabase non configuré' } };
  const { data, error } = await supabase
    .from('vtm_sessions')
    .select('id, name, campaign_name, mode, state, updated_at')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false });

  if (error) {
    const missingTable = error.code === '42P01' || error.message?.includes('vtm_sessions');
    return { sessions: [], sync: { ok: false, missingTable, error: error.message } };
  }

  const sessions: GameSession[] = (data || [])
    .map((row: Record<string, unknown>) => {
      const state = row.state as GameSession | null;
      if (!state || !state.id) return null;
      return {
        ...state,
        id: String(row.id),
        name: String(row.name || state.name),
        campaignName: String(row.campaign_name || state.campaignName),
        updatedAt: String(row.updated_at || state.updatedAt),
      };
    })
    .filter((s): s is GameSession => Boolean(s));

  return { sessions, sync: { ok: true } };
}

export async function upsertCloudSession(user: User, session: GameSession): Promise<CloudSyncResult> {
  if (!supabase) return { ok: false, error: 'Supabase non configuré' };
  const { error } = await supabase.from('vtm_sessions').upsert(
    {
      id: session.id,
      user_id: user.id,
      name: session.name,
      campaign_name: session.campaignName,
      mode: session.mode,
      state: session,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    const missingTable = error.code === '42P01' || error.message?.includes('vtm_sessions');
    return { ok: false, missingTable, error: error.message };
  }
  return { ok: true };
}

export async function deleteCloudSession(user: User, sessionId: string): Promise<CloudSyncResult> {
  if (!supabase) return { ok: false, error: 'Supabase non configuré' };
  const { error } = await supabase
    .from('vtm_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', user.id);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
