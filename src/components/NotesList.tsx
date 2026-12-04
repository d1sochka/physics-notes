import type { RefObject } from 'react';
import { Feather, Plus, Search, Sparkles, X } from 'lucide-react';
import type { FilterScope, Folder, Note } from '../types/notes';
import {
  deriveNoteTitle,
  formatRelativeTime,
  getFolderTone,
  getNoteExcerpt,
} from '../utils/notes';

interface NotesListProps {
  notes: Note[];
  folders: Folder[];
  scope: FilterScope;
  selectedNoteId: string | null;
  searchQuery: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onSearchChange: (q: string) => void;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
}

export function NotesList({
  notes,
  folders,
  scope,
  selectedNoteId,
  searchQuery,
  searchInputRef,
  onSearchChange,
  onSelectNote,
  onCreateNote,
}: NotesListProps) {
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));

  const scopeTitle = (() => {
    switch (scope.type) {
      case 'all':
        return 'Все заметки';
      case 'pinned':
        return 'Закреплённые';
      case 'folder':
        return folderMap.get(scope.folderId) ?? 'Папка';
      case 'tag':
        return `#${scope.tag}`;
    }
  })();

  const pinnedNotes = notes.filter((n) => n.pinned);
  const regularNotes = notes.filter((n) => !n.pinned);
  const showGrouped = scope.type !== 'pinned' && pinnedNotes.length > 0;

  const renderCard = (note: Note) => {
    const folderName = note.folderId ? folderMap.get(note.folderId) : null;
    const tone = folderName ? getFolderTone(folderName) : 'amber';

    return (
      <button
        key={note.id}
        type="button"
        className={`note-card ${note.id === selectedNoteId ? 'active' : ''}`}
        onClick={() => onSelectNote(note.id)}
      >
        <div className="note-card-header">
          <span className="note-card-title">{deriveNoteTitle(note.title, note.content)}</span>
          {note.pinned && <Sparkles size={14} className="note-card-star" />}
        </div>

        <div className="note-card-excerpt">{getNoteExcerpt(note.content)}</div>

        <div className="note-card-meta">
          <span>{formatRelativeTime(note.updatedAt)}</span>
          {folderName && (
            <span className={`folder-pill tone-${tone}`}>
              <Feather size={10} />
              <span>{folderName}</span>
            </span>
          )}
          {note.tags.length > 0 && (
            <span className="note-card-tag">
              #{note.tags[0]}
              {note.tags.length > 1 ? ` +${note.tags.length - 1}` : ''}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <section className="notes-list-pane">
      <div className="notes-list-header">
        <div className="notes-list-top-row desktop-only">
          <span className="pane-title">{scopeTitle}</span>
          <button
            type="button"
            className="primary-btn"
            onClick={onCreateNote}
            title="Новая заметка (Ctrl+N)"
            style={{ padding: '6px 11px' }}
          >
            <Plus size={15} />
            <span>Новая</span>
          </button>
        </div>

        <div className="search-box">
          <Search size={15} className="search-icon" />
          <input
            ref={searchInputRef}
            type="text"
            className="search-input"
            placeholder="Поиск по системе"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onSearchChange('')}
              aria-label="Очистить поиск"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="notes-scroll">
        {notes.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: 0, fontSize: 13 }}>
              {searchQuery ? 'Ничего не найдено' : 'Заметок пока нет'}
            </p>
            {!searchQuery && (
              <button type="button" className="secondary-btn" onClick={onCreateNote}>
                <Plus size={14} />
                Создать заметку
              </button>
            )}
          </div>
        ) : showGrouped ? (
          <>
            <div className="notes-section-label">Закрепленно</div>
            {pinnedNotes.map(renderCard)}
            {regularNotes.length > 0 && (
              <>
                <div className="notes-section-label" style={{ marginTop: 10 }}>
                  {scopeTitle}
                </div>
                {regularNotes.map(renderCard)}
              </>
            )}
          </>
        ) : (
          <>
            <div className="notes-section-label">{scopeTitle}</div>
            {notes.map(renderCard)}
          </>
        )}
      </div>

      <button
        type="button"
        className="mobile-fab mobile-only"
        onClick={onCreateNote}
        aria-label="Новая заметка"
      >
        <Plus size={24} strokeWidth={2.2} />
      </button>
    </section>
  );
}
