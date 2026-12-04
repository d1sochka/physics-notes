import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowLeft, Columns2, Eye, FileText, Pin, Trash2 } from 'lucide-react';
import type { EditorMode, Folder, Note, SyncStatus } from '../types/notes';
import { formatRelativeTime } from '../utils/notes';
import { SyncBadge } from './SyncBadge';

interface NoteEditorProps {
  note: Note | null;
  folders: Folder[];
  syncStatus: SyncStatus;
  syncError: string | null;
  onBackMobile: () => void;
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<Note, 'title' | 'content' | 'folderId' | 'pinned'>>,
  ) => void;
  onDeleteNote: (id: string) => void;
  onTogglePin: (id: string) => void;
  onSelectTag: (tag: string) => void;
  onSyncClick: () => void;
}

export function NoteEditor({
  note,
  folders,
  syncStatus,
  syncError,
  onBackMobile,
  onUpdateNote,
  onDeleteNote,
  onTogglePin,
  onSelectTag,
  onSyncClick,
}: NoteEditorProps) {
  const [mode, setMode] = useState<EditorMode>('edit');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!note) {
    return (
      <main className="editor-pane">
        <div className="editor-toolbar">
          <div className="editor-toolbar-left" />
          <div className="editor-toolbar-right">
            <SyncBadge
              status={syncStatus}
              onClick={onSyncClick}
              title={syncError ?? undefined}
            />
          </div>
        </div>
        <div className="empty-state">
          <FileText size={32} strokeWidth={1.3} />
          <p style={{ margin: 0, fontSize: 14 }}>Выберите заметку или создайте новую</p>
        </div>
      </main>
    );
  }

  const activeFolders = folders
    .filter((f) => f.deletedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  const wordCount = note.content.trim() ? note.content.trim().split(/\s+/).length : 0;
  const charCount = note.content.length;

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue = `${note.content.slice(0, start)}  ${note.content.slice(end)}`;
      onUpdateNote(note.id, { content: nextValue });
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  return (
    <main className="editor-pane">
      <div className="editor-toolbar">
        <div className="editor-toolbar-left">
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={onBackMobile}
            aria-label="Назад к списку"
          >
            <ArrowLeft size={18} />
          </button>

          <select
            className="folder-select"
            value={note.folderId ?? ''}
            onChange={(e) =>
              onUpdateNote(note.id, { folderId: e.target.value || null })
            }
            aria-label="Папка заметки"
          >
            <option value="">Без папки</option>
            {activeFolders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </div>

        <div className="editor-toolbar-right">
          <div className="segmented" role="tablist" aria-label="Режим редактора">
            <button
              type="button"
              className={`segmented-btn ${mode === 'edit' ? 'active' : ''}`}
              onClick={() => setMode('edit')}
              title="Редактирование"
            >
              Текст
            </button>
            <button
              type="button"
              className={`segmented-btn split-only ${mode === 'split' ? 'active' : ''}`}
              onClick={() => setMode('split')}
              title="Редактор и предпросмотр"
            >
              <Columns2 size={13} style={{ verticalAlign: 'middle' }} />
            </button>
            <button
              type="button"
              className={`segmented-btn ${mode === 'preview' ? 'active' : ''}`}
              onClick={() => setMode('preview')}
              title="Предпросмотр Markdown"
            >
              <Eye size={13} style={{ verticalAlign: 'middle' }} />
            </button>
          </div>

          <button
            type="button"
            className={`icon-btn ${note.pinned ? 'active' : ''}`}
            onClick={() => onTogglePin(note.id)}
            title={note.pinned ? 'Открепить' : 'Закрепить'}
          >
            <Pin size={15} />
          </button>

          {confirmDelete ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: '4px 8px', fontSize: 12, color: 'var(--danger)' }}
                onClick={() => {
                  setConfirmDelete(false);
                  onDeleteNote(note.id);
                }}
              >
                Удалить
              </button>
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: '4px 8px', fontSize: 12 }}
                onClick={() => setConfirmDelete(false)}
              >
                Отмена
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="icon-btn danger"
              onClick={() => setConfirmDelete(true)}
              title="Удалить заметку"
            >
              <Trash2 size={15} />
            </button>
          )}

          <SyncBadge
            status={syncStatus}
            onClick={onSyncClick}
            title={syncError ?? undefined}
          />
        </div>
      </div>

      <div className={`editor-body ${mode === 'split' ? 'is-split' : ''}`}>
        <div className="editor-header-fields">
          <input
            type="text"
            className="editor-title-input"
            placeholder="Заголовок..."
            value={note.title}
            onChange={(e) => onUpdateNote(note.id, { title: e.target.value })}
          />
          {note.tags.length > 0 && (
            <div className="editor-tags-row">
              {note.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="tag-chip"
                  onClick={() => onSelectTag(tag)}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="editor-content-grid">
          {(mode === 'edit' || mode === 'split') && (
            <div className="editor-textarea-wrap">
              <textarea
                className="editor-textarea"
                placeholder="Начните писать в Markdown... Используйте #теги для организации."
                value={note.content}
                onChange={(e) => onUpdateNote(note.id, { content: e.target.value })}
                onKeyDown={handleTextareaKeyDown}
              />
            </div>
          )}

          {(mode === 'preview' || mode === 'split') && (
            <div className="editor-preview-wrap">
              <article className="markdown-preview">
                {note.content.trim() ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.content}</ReactMarkdown>
                ) : (
                  <p style={{ color: 'var(--text-muted)' }}>Нет содержимого для предпросмотра.</p>
                )}
              </article>
            </div>
          )}
        </div>
      </div>

      <div className="editor-footer">
        <span>
          {wordCount} слов · {charCount} симв.
        </span>
        <span>Изменено: {formatRelativeTime(note.updatedAt)}</span>
      </div>
    </main>
  );
}
