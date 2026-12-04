import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  Check,
  Columns2,
  Eye,
  Feather,
  FileText,
  LogIn,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { EditorMode, Folder, Note, SyncStatus } from '../types/notes';
import { formatRelativeTime, getFolderTone } from '../utils/notes';
import { SyncBadge } from './SyncBadge';

interface NoteEditorProps {
  note: Note | null;
  folders: Folder[];
  syncStatus: SyncStatus;
  syncError: string | null;
  isAuthenticated: boolean;
  onBackMobile: () => void;
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<Note, 'title' | 'content' | 'folderId' | 'pinned'>>,
  ) => void;
  onSaveNote: () => Promise<void>;
  onDeleteNote: (id: string) => void;
  onTogglePin: (id: string) => void;
  onSelectTag: (tag: string) => void;
  onSyncClick: () => void;
  onOpenAuth: () => void;
}

export function NoteEditor({
  note,
  folders,
  syncStatus,
  syncError,
  isAuthenticated,
  onBackMobile,
  onUpdateNote,
  onSaveNote,
  onDeleteNote,
  onTogglePin,
  onSelectTag,
  onSyncClick,
  onOpenAuth,
}: NoteEditorProps) {
  const [mode, setMode] = useState<EditorMode>('edit');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setIsDirty(false);
    setConfirmDelete(false);
  }, [note?.id]);

  const handleSave = async () => {
    if (!note || saving) return;
    setSaving(true);
    try {
      await onSaveNote();
      setIsDirty(false);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!note) {
    return (
      <main className="editor-pane">
        <div className="editor-toolbar desktop-only">
          <div className="editor-toolbar-left" />
          <div className="editor-toolbar-right">
            {isAuthenticated ? (
              <SyncBadge
                status={syncStatus}
                onClick={onSyncClick}
                title={syncError ?? undefined}
              />
            ) : (
              <button type="button" className="auth-pill-btn" onClick={onOpenAuth}>
                <LogIn size={13} />
                <span>Войти</span>
              </button>
            )}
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

  const currentFolder = activeFolders.find((f) => f.id === note.folderId) ?? null;
  const folderTone = currentFolder ? getFolderTone(currentFolder.name) : 'amber';

  const wordCount = note.content.trim() ? note.content.trim().split(/\s+/).length : 0;
  const charCount = note.content.length;

  const handleEdit = (
    patch: Partial<Pick<Note, 'title' | 'content' | 'folderId' | 'pinned'>>,
  ) => {
    setIsDirty(true);
    onUpdateNote(note.id, patch);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue = `${note.content.slice(0, start)}  ${note.content.slice(end)}`;
      handleEdit({ content: nextValue });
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
            className="editor-square-btn mobile-only"
            onClick={onBackMobile}
            aria-label="Назад к списку"
          >
            <ArrowLeft size={16} />
          </button>

          <button
            type="button"
            className={`editor-square-btn ${note.pinned ? 'is-pinned' : ''}`}
            onClick={() => onTogglePin(note.id)}
            title={note.pinned ? 'Открепить' : 'Закрепить'}
          >
            <Sparkles size={16} />
          </button>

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
              className="editor-square-btn danger"
              onClick={() => setConfirmDelete(true)}
              title="Удалить заметку"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>

        <div className="editor-toolbar-right">
          <button
            type="button"
            className={`save-btn ${isDirty ? 'dirty' : 'saved'}`}
            onClick={() => void handleSave()}
            disabled={saving}
            title="Сохранить заметку (Ctrl+S)"
          >
            {isDirty || saving ? (
              <>
                <Save size={14} />
                <span>{saving ? 'Сохр...' : 'Сохранить'}</span>
              </>
            ) : (
              <>
                <Check size={14} className="save-check" />
                <span>Сохранить</span>
              </>
            )}
          </button>

          <span className="desktop-only">
            {isAuthenticated ? (
              <SyncBadge
                status={syncStatus}
                onClick={onSyncClick}
                title={syncError ?? undefined}
              />
            ) : (
              <button type="button" className="auth-pill-btn" onClick={onOpenAuth}>
                <LogIn size={13} />
                <span>Войти</span>
              </button>
            )}
          </span>
        </div>
      </div>

      <div className="editor-meta-bar">
        <div className="editor-meta-left">
          <label className={`folder-pill tone-${currentFolder ? folderTone : 'neutral'} folder-pill-select-wrap`}>
            <Feather size={11} />
            <select
              className="folder-pill-select"
              value={note.folderId ?? ''}
              onChange={(e) => handleEdit({ folderId: e.target.value || null })}
              aria-label="Папка заметки"
            >
              <option value="">Без папки</option>
              {activeFolders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </label>
          <span className="editor-meta-time">{formatRelativeTime(note.updatedAt)}</span>
        </div>

        <span className="editor-meta-counts">
          {wordCount} слова &nbsp; {charCount} симв.
        </span>
      </div>

      <div className={`editor-body ${mode === 'split' ? 'is-split' : ''}`}>
        <div className="editor-header-fields">
          <input
            type="text"
            className="editor-title-input"
            placeholder="Заголовок..."
            value={note.title}
            onChange={(e) => handleEdit({ title: e.target.value })}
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
                onChange={(e) => handleEdit({ content: e.target.value })}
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
    </main>
  );
}
