import type { RefObject } from 'react';
import { LogIn, Menu, Pin, Plus, Search, X } from 'lucide-react';
import type { FilterScope, Folder, Note, SyncStatus } from '../types/notes';
import { deriveNoteTitle, formatRelativeTime, getNoteExcerpt } from '../utils/notes';
import { SyncBadge } from './SyncBadge';

interface NotesListProps {
  notes: Note[];
  folders: Folder[];
  scope: FilterScope;
  selectedNoteId: string | null;
  searchQuery: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  syncStatus: SyncStatus;
  isAuthenticated: boolean;
  onSearchChange: (q: string) => void;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onOpenMobileSidebar: () => void;
  onSyncClick: () => void;
  onOpenAuth: () => void;
}

export function NotesList({
  notes,
  folders,
  scope,
  selectedNoteId,
  searchQuery,
  searchInputRef,
  syncStatus,
  isAuthenticated,
  onSearchChange,
  onSelectNote,
  onCreateNote,
  onOpenMobileSidebar,
  onSyncClick,
  onOpenAuth,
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

  return (
    <section className="notes-list-pane">
      <div className="notes-list-header">
        <div className="notes-list-top-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={onOpenMobileSidebar}
              aria-label="Открыть меню"
            >
              <Menu size={18} />
            </button>
            <span className="pane-title">{scopeTitle}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <span className="mobile-only">
              {isAuthenticated ? (
                <SyncBadge status={syncStatus} onClick={onSyncClick} />
              ) : (
                <button type="button" className="auth-pill-btn" onClick={onOpenAuth}>
                  <LogIn size={13} />
                  <span>Войти</span>
                </button>
              )}
            </span>
            <button
              type="button"
              className="primary-btn"
              onClick={onCreateNote}
              title="Новая заметка (Ctrl+N)"
              style={{ padding: '6px 10px' }}
            >
              <Plus size={15} />
              <span>Новая</span>
            </button>
          </div>
        </div>

        <div className="search-box">
          <Search size={14} className="search-icon" />
          <input
            ref={searchInputRef}
            type="text"
            className="search-input"
            placeholder="Поиск по заметкам и #тегам..."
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
        ) : (
          notes.map((note) => {
            const folderName = note.folderId ? folderMap.get(note.folderId) : null;
            return (
              <button
                key={note.id}
                type="button"
                className={`note-card ${note.id === selectedNoteId ? 'active' : ''}`}
                onClick={() => onSelectNote(note.id)}
              >
                <div className="note-card-header">
                  <span className="note-card-title">
                    {deriveNoteTitle(note.title, note.content)}
                  </span>
                  {note.pinned && (
                    <Pin size={12} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  )}
                </div>

                <div className="note-card-excerpt">{getNoteExcerpt(note.content)}</div>

                <div className="note-card-meta">
                  <span>{formatRelativeTime(note.updatedAt)}</span>
                  {folderName && <span>· {folderName}</span>}
                  {note.tags.length > 0 && (
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      · #{note.tags[0]}
                      {note.tags.length > 1 ? ` +${note.tags.length - 1}` : ''}
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
