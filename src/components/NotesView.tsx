import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  ScrollText,
  History,
  Plus,
  Pin,
  Trash2,
  Search,
  Check,
} from 'lucide-react';
import { CampaignNoteEntry, GameSession } from '../types/game';
import { Language } from '../lib/i18n';

interface NotesViewProps {
  session: GameSession;
  onUpdateSession: (updater: (prev: GameSession) => GameSession) => void;
  lang: Language;
}

type NotesTab = 'chapter' | 'adventure' | 'archive';

function uid(): string {
  return `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const NotesView: React.FC<NotesViewProps> = ({ session, onUpdateSession, lang }) => {
  const currentChapter = session.chapter ?? 1;
  const notes = session.notesEntries ?? [];

  const [tab, setTab] = useState<NotesTab>('chapter');
  const [selectedArchiveChapter, setSelectedArchiveChapter] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const pastChapters = useMemo(() => {
    const set = new Set<number>();
    for (const n of notes) {
      if (n.scope === 'chapter' && n.chapter !== currentChapter) {
        set.add(n.chapter);
      }
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [notes, currentChapter]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (tab === 'adventure') {
          if (n.scope !== 'adventure') return false;
        } else if (tab === 'chapter') {
          if (n.scope !== 'chapter' || n.chapter !== currentChapter) return false;
        } else {
          // archive: all chapters (excluding or including past)
          if (n.scope !== 'chapter') return false;
          if (selectedArchiveChapter !== 'all' && n.chapter !== selectedArchiveChapter) return false;
          if (selectedArchiveChapter === 'all' && n.chapter === currentChapter) return false;
        }
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [notes, tab, currentChapter, selectedArchiveChapter, search]);

  const updateNotes = (updater: (prev: CampaignNoteEntry[]) => CampaignNoteEntry[]) => {
    onUpdateSession((s) => ({
      ...s,
      notesEntries: updater(s.notesEntries ?? []),
    }));
  };

  const handleAddNote = () => {
    const scope: 'adventure' | 'chapter' = tab === 'adventure' ? 'adventure' : 'chapter';
    const targetChapter =
      scope === 'adventure'
        ? 0
        : tab === 'archive' && selectedArchiveChapter !== 'all'
        ? selectedArchiveChapter
        : currentChapter;

    const newNote: CampaignNoteEntry = {
      id: uid(),
      scope,
      chapter: targetChapter,
      title:
        scope === 'adventure'
          ? lang === 'en'
            ? 'Adventure Note'
            : "Note d'aventure"
          : lang === 'en'
          ? `Chapter ${targetChapter} Note`
          : `Note — Chapitre ${targetChapter}`,
      content: '',
      pinned: false,
      updatedAt: new Date().toISOString(),
    };
    updateNotes((prev) => [newNote, ...prev]);
    setEditingId(newNote.id);
    if (tab === 'archive' && targetChapter === currentChapter) {
      setTab('chapter');
    }
  };

  const handleChangeNote = (id: string, patch: Partial<CampaignNoteEntry>) => {
    updateNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n))
    );
  };

  const handleDeleteNote = (id: string) => {
    updateNotes((prev) => prev.filter((n) => n.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const adventureCount = notes.filter((n) => n.scope === 'adventure').length;
  const currentChapCount = notes.filter((n) => n.scope === 'chapter' && n.chapter === currentChapter).length;
  const archiveCount = notes.filter((n) => n.scope === 'chapter' && n.chapter !== currentChapter).length;

  return (
    <div className="h-full w-full overflow-y-auto bg-[#0c100d] px-3 sm:px-6 py-4 pb-8">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header + Add Note button */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-amber-200 truncate">
                {lang === 'en' ? 'Campaign Journal' : 'Carnet de Notes'}
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-400 truncate">
                {session.campaignName} · {lang === 'en' ? 'Chapter' : 'Chapitre'} {currentChapter}
              </p>
            </div>
          </div>

          <button
            onClick={handleAddNote}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-xs shadow-lg transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'en' ? 'New Note' : 'Nouvelle note'}</span>
          </button>
        </div>

        {/* Scope Tabs: Current Chapter / Adventure / Past Chapters */}
        <div className="grid grid-cols-3 gap-1.5 bg-stone-950/90 border border-amber-500/25 rounded-2xl p-1">
          <button
            onClick={() => setTab('chapter')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              tab === 'chapter'
                ? 'bg-amber-600/30 text-amber-100 border border-amber-400/50'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {lang === 'en' ? `Ch. ${currentChapter}` : `Chapitre ${currentChapter}`}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/40 text-amber-300">
              {currentChapCount}
            </span>
          </button>

          <button
            onClick={() => setTab('adventure')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              tab === 'adventure'
                ? 'bg-emerald-600/30 text-emerald-100 border border-emerald-400/50'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{lang === 'en' ? 'Adventure' : 'Aventure'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/40 text-emerald-300">
              {adventureCount}
            </span>
          </button>

          <button
            onClick={() => setTab('archive')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              tab === 'archive'
                ? 'bg-sky-600/30 text-sky-100 border border-sky-400/50'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{lang === 'en' ? 'Past Ch.' : 'Anciens ch.'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/40 text-sky-300">
              {archiveCount}
            </span>
          </button>
        </div>

        {/* Search + Past chapter filter */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'en' ? 'Search notes...' : 'Rechercher dans les notes...'}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-stone-950/90 border border-stone-800 focus:border-amber-500/50 text-xs text-stone-100 outline-none"
            />
          </div>

          {tab === 'archive' && pastChapters.length > 0 && (
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              <button
                onClick={() => setSelectedArchiveChapter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer whitespace-nowrap ${
                  selectedArchiveChapter === 'all'
                    ? 'bg-sky-600/30 border-sky-400/60 text-sky-100'
                    : 'bg-stone-900 border-stone-800 text-stone-400'
                }`}
              >
                {lang === 'en' ? 'All' : 'Tous'}
              </button>
              {pastChapters.map((ch) => (
                <button
                  key={ch}
                  onClick={() => setSelectedArchiveChapter(ch)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer whitespace-nowrap ${
                    selectedArchiveChapter === ch
                      ? 'bg-sky-600/30 border-sky-400/60 text-sky-100'
                      : 'bg-stone-900 border-stone-800 text-stone-400'
                  }`}
                >
                  Ch. {ch}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notes List */}
        {filteredNotes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-800 bg-stone-950/40 p-8 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-stone-600 mx-auto" />
            <p className="text-sm text-stone-400 font-lore">
              {tab === 'archive'
                ? lang === 'en'
                  ? 'No notes from previous chapters yet.'
                  : 'Aucune note enregistrée dans les anciens chapitres pour le moment.'
                : tab === 'adventure'
                ? lang === 'en'
                  ? 'Keep track of overarching clues, NPCs, and mysteries across the entire story.'
                  : "Notez ici les indices globaux, les objectifs et les mystères de toute l'aventure."
                : lang === 'en'
                ? `No notes for Chapter ${currentChapter} yet.`
                : `Aucune note pour le Chapitre ${currentChapter} pour le moment.`}
            </p>
            {tab !== 'archive' && (
              <button
                onClick={handleAddNote}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600/25 hover:bg-amber-600/35 border border-amber-400/50 text-amber-100 text-xs font-semibold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'en' ? 'Create first note' : 'Créer une première note'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotes.map((note) => {
              const isEditing = editingId === note.id;
              return (
                <div
                  key={note.id}
                  className={`rounded-2xl border transition overflow-hidden ${
                    note.pinned
                      ? 'bg-amber-950/20 border-amber-500/45 shadow-[0_0_20px_rgba(245,158,11,0.08)]'
                      : 'bg-stone-950/85 border-stone-800 hover:border-stone-700'
                  }`}
                >
                  <div className="px-3.5 py-2.5 border-b border-stone-800/80 flex items-center justify-between gap-2 bg-black/25">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          note.scope === 'adventure'
                            ? 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-300'
                            : 'bg-amber-950/80 border border-amber-500/40 text-amber-300'
                        }`}
                      >
                        {note.scope === 'adventure' ? 'Aventure' : `Ch. ${note.chapter}`}
                      </span>
                      {isEditing ? (
                        <input
                          value={note.title}
                          onChange={(e) => handleChangeNote(note.id, { title: e.target.value })}
                          placeholder="Titre de la note..."
                          className="flex-1 min-w-0 bg-stone-900/90 border border-amber-500/40 rounded-lg px-2 py-1 text-xs sm:text-sm font-bold text-amber-100 outline-none"
                        />
                      ) : (
                        <button
                          onClick={() => setEditingId(note.id)}
                          className="font-display font-bold text-xs sm:text-sm text-amber-100 truncate text-left flex-1 cursor-pointer hover:text-amber-300"
                        >
                          {note.title || 'Sans titre'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleChangeNote(note.id, { pinned: !note.pinned })}
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          note.pinned
                            ? 'bg-amber-500/25 text-amber-300'
                            : 'text-stone-500 hover:text-stone-200 hover:bg-stone-800'
                        }`}
                        title={note.pinned ? 'Désépingler' : 'Épingler en haut'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      {isEditing && (
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg bg-emerald-600/30 text-emerald-200 hover:bg-emerald-600/45 transition cursor-pointer"
                          title="Terminer l'édition"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteNote(note.id)}
                        className="p-1.5 rounded-lg text-stone-500 hover:text-red-300 hover:bg-red-950/50 transition cursor-pointer"
                        title="Supprimer cette note"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5">
                    {isEditing ? (
                      <textarea
                        value={note.content}
                        onChange={(e) => handleChangeNote(note.id, { content: e.target.value })}
                        rows={5}
                        autoFocus
                        placeholder={
                          lang === 'en'
                            ? 'Write clues, NPC names, decisions, locations...'
                            : 'Écrivez vos indices, noms de PNJ, choix importants, lieux...'
                        }
                        className="w-full bg-stone-900/70 border border-stone-700/80 focus:border-amber-500/50 rounded-xl p-2.5 text-xs sm:text-sm font-lore text-stone-100 leading-relaxed outline-none resize-y"
                      />
                    ) : (
                      <div
                        onClick={() => setEditingId(note.id)}
                        className="text-xs sm:text-sm font-lore text-stone-200/95 leading-relaxed whitespace-pre-line min-h-[2.2rem] cursor-text"
                      >
                        {note.content.trim() ? (
                          note.content
                        ) : (
                          <span className="italic text-stone-500">
                            {lang === 'en' ? 'Tap to write note...' : 'Touchez pour écrire...'}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="mt-2 text-[10px] text-stone-500 text-right">
                      {new Date(note.updatedAt).toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
