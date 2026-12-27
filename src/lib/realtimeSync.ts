import { RealtimeChannel } from '@supabase/supabase-js';
import { GameSession } from '../types/game';
import { supabase } from './supabase';

const LOCAL_CHANNEL_NAME = 'vtm-live-sync-v1';

function tsMs(iso?: string): number {
  if (!iso) return 0;
  const n = Date.parse(iso);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Compares prev vs next session and stamps `sectionUpdatedAt` only on the sections
 * that actually changed (board, notes, relations, meta) so 2 browsers editing
 * different sections simultaneously never overwrite each other.
 */
export function stampSessionSections(
  prev: GameSession,
  next: GameSession,
  nowIso: string
): GameSession {
  const prevSec = prev.sectionUpdatedAt || {};
  const nextSec = { ...prevSec };

  if (prev.board !== next.board) {
    nextSec.board = nowIso;
  }
  if (prev.historyNotes !== next.historyNotes || prev.notesEntries !== next.notesEntries) {
    nextSec.notes = nowIso;
  }
  if (prev.relationGraph !== next.relationGraph) {
    nextSec.relations = nowIso;
  }
  if (
    prev.name !== next.name ||
    prev.chapter !== next.chapter ||
    prev.status !== next.status ||
    prev.round !== next.round ||
    prev.phase !== next.phase ||
    prev.lore !== next.lore ||
    prev.threat !== next.threat ||
    prev.party !== next.party
  ) {
    nextSec.meta = nowIso;
  }

  return {
    ...next,
    updatedAt: nowIso,
    sectionUpdatedAt: nextSec,
  };
}

/**
 * Conflict-free section-level merge between local and remote versions of the same session.
 * - Browser 1 can move tiles/heroes on `board` while Browser 2 edits `notes` or `relationGraph`
 *   at the exact same time, and BOTH browsers converge to the combined state without losing work!
 */
export function mergeSessionSmart(
  local: GameSession,
  remote: GameSession
): { merged: GameSession; changed: boolean } {
  const lSec = local.sectionUpdatedAt || {};
  const rSec = remote.sectionUpdatedAt || {};

  const lBoardTs = tsMs(lSec.board || local.updatedAt);
  const rBoardTs = tsMs(rSec.board || remote.updatedAt);
  const useRemoteBoard = rBoardTs > lBoardTs;

  const lNotesTs = tsMs(lSec.notes || local.updatedAt);
  const rNotesTs = tsMs(rSec.notes || remote.updatedAt);
  const useRemoteNotes = rNotesTs > lNotesTs;

  const lRelTs = tsMs(lSec.relations || local.updatedAt);
  const rRelTs = tsMs(rSec.relations || remote.updatedAt);
  const useRemoteRel = rRelTs > lRelTs;

  const lMetaTs = tsMs(lSec.meta || local.updatedAt);
  const rMetaTs = tsMs(rSec.meta || remote.updatedAt);
  const useRemoteMeta = rMetaTs > lMetaTs;

  if (!useRemoteBoard && !useRemoteNotes && !useRemoteRel && !useRemoteMeta) {
    return { merged: local, changed: false };
  }

  const maxUpdatedAt =
    tsMs(remote.updatedAt) > tsMs(local.updatedAt) ? remote.updatedAt : local.updatedAt;

  const merged: GameSession = {
    ...(useRemoteMeta ? remote : local),
    id: local.id,
    board: useRemoteBoard ? remote.board : local.board,
    historyNotes: useRemoteNotes ? remote.historyNotes : local.historyNotes,
    notesEntries: useRemoteNotes ? remote.notesEntries : local.notesEntries,
    relationGraph: useRemoteRel ? remote.relationGraph : local.relationGraph,
    updatedAt: maxUpdatedAt,
    sectionUpdatedAt: {
      board: useRemoteBoard ? rSec.board || remote.updatedAt : lSec.board || local.updatedAt,
      notes: useRemoteNotes ? rSec.notes || remote.updatedAt : lSec.notes || local.updatedAt,
      relations: useRemoteRel ? rSec.relations || remote.updatedAt : lSec.relations || local.updatedAt,
      meta: useRemoteMeta ? rSec.meta || remote.updatedAt : lSec.meta || local.updatedAt,
    },
  };

  return { merged, changed: true };
}

export interface LiveSyncHandle {
  sendSession: (session: GameSession) => void;
  sendDelete: (sessionId: string) => void;
  close: () => void;
}

/**
 * Opens BOTH:
 * 1. Local `BroadcastChannel` (instant <5ms sync between tabs/windows of the same browser, even offline)
 * 2. Supabase Realtime Broadcast channel `vtm-sync-${userId}` (live ~50ms sync between 2 different
 *    browsers or devices signed into the same account, zero Postgres publication config required!)
 */
export function createLiveSyncHandle(
  userId: string | null,
  clientId: string,
  onRemoteSession: (session: GameSession) => void,
  onRemoteDelete: (sessionId: string) => void
): LiveSyncHandle {
  let localBC: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      localBC = new BroadcastChannel(LOCAL_CHANNEL_NAME);
      localBC.onmessage = (ev: MessageEvent) => {
        const data = ev.data;
        if (!data || data.sender === clientId) return;
        if (data.type === 'upsert' && data.session) {
          onRemoteSession(data.session as GameSession);
        } else if (data.type === 'delete' && data.sessionId) {
          onRemoteDelete(String(data.sessionId));
        }
      };
    } catch {
      localBC = null;
    }
  }

  let rtChannel: RealtimeChannel | null = null;
  let rtReady = false;
  if (supabase && userId) {
    rtChannel = supabase.channel(`vtm-sync-${userId}`, {
      config: { broadcast: { self: false } },
    });

    rtChannel
      .on('broadcast', { event: 'session-upsert' }, ({ payload }) => {
        if (!payload || payload.sender === clientId) return;
        if (payload.session) {
          onRemoteSession(payload.session as GameSession);
        }
      })
      .on('broadcast', { event: 'session-delete' }, ({ payload }) => {
        if (!payload || payload.sender === clientId) return;
        if (payload.sessionId) {
          onRemoteDelete(String(payload.sessionId));
        }
      })
      .subscribe((status) => {
        rtReady = status === 'SUBSCRIBED';
      });
  }

  return {
    sendSession: (session: GameSession) => {
      try {
        localBC?.postMessage({ type: 'upsert', sender: clientId, session });
      } catch {
        // ignore closed channel
      }
      if (rtChannel && rtReady) {
        rtChannel
          .send({
            type: 'broadcast',
            event: 'session-upsert',
            payload: { sender: clientId, session },
          })
          .catch(() => {});
      }
    },
    sendDelete: (sessionId: string) => {
      try {
        localBC?.postMessage({ type: 'delete', sender: clientId, sessionId });
      } catch {
        // ignore closed channel
      }
      if (rtChannel && rtReady) {
        rtChannel
          .send({
            type: 'broadcast',
            event: 'session-delete',
            payload: { sender: clientId, sessionId },
          })
          .catch(() => {});
      }
    },
    close: () => {
      try {
        localBC?.close();
      } catch {
        // ignore
      }
      if (rtChannel && supabase) {
        supabase.removeChannel(rtChannel);
      }
    },
  };
}
