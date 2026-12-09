import { useState } from 'react';
import {
  Activity,
  Check,
  CheckSquare,
  Cloud,
  FileText,
  Folder as FolderIcon,
  LogIn,
  Monitor,
  Moon,
  Pencil,
  Pin,
  Plus,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { FilterScope, Folder, Note, SyncStatus, ThemeMode } from '../types/notes';

interface SidebarProps {
  notes: Note[];
  folders: Folder[];
  scope: FilterScope;
  activeSection: 'notes' | 'tasks' | 'devices' | 'stats';
  activeTasksCount: number;
  themeMode: ThemeMode;
  syncStatus: SyncStatus;
  userEmail: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectScope: (scope: FilterScope) => void;
  onOpenTasks: () => void;
  onOpenDevices: () => void;
  onOpenStats: () => void;
  onCreateFolder: (name: string) => Promise<void>;
  onRenameFolder: (id: string, name: string) => Promise<void>;
  onDeleteFolder: (id: string) => Promise<void>;
  onCycleTheme: () => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  notes,
  folders,
  scope,
  activeSection,
  activeTasksCount,
  themeMode,
  syncStatus,
  userEmail,
  mobileOpen,
  onCloseMobile,
  onSelectScope,
  onOpenTasks,
  onOpenDevices,
  onOpenStats,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCycleTheme,
  onOpenSettings,
}: SidebarProps) {
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  const activeNotes = notes.filter((n) => n.deletedAt === null);
  const activeFolders = folders
    .filter((f) => f.deletedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  const pinnedCount = activeNotes.filter((n) => n.pinned).length;

  const tagCounts = new Map<string, number>();
  for (const note of activeNotes) {
    for (const tag of note.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const sortedTags = Array.from(tagCounts.entries()).sort((a, b) =>
    a[0].localeCompare(b[0], 'ru'),
  );

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) {
      setCreatingFolder(false);
      return;
    }
    await onCreateFolder(newFolderName);
    setNewFolderName('');
    setCreatingFolder(false);
  };

  const handleRenameSubmit = async (e: React.FormEvent, folderId: string) => {
    e.preventDefault();
    if (editingFolderName.trim()) {
      await onRenameFolder(folderId, editingFolderName);
    }
    setEditingFolderId(null);
  };

  const selectAndClose = (nextScope: FilterScope) => {
    onSelectScope(nextScope);
    onCloseMobile();
  };

  const themeLabel =
    themeMode === 'light' ? 'Светлая тема' : themeMode === 'dark' ? 'Тёмная тема' : 'Как в системе';

  return (
    <>
      {mobileOpen && <div className="sidebar-scrim mobile-only" onClick={onCloseMobile} />}
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <div className="brand">
            <img src="./logo.png" alt="" className="brand-logo" />
            <span>Physics Notes</span>
          </div>
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={onCloseMobile}
            aria-label="Закрыть меню"
          >
            <X size={16} />
          </button>
        </div>

        <div className="sidebar-scroll">
          <button
            type="button"
            className={`nav-item ${activeSection === 'notes' && scope.type === 'all' ? 'active' : ''}`}
            onClick={() => selectAndClose({ type: 'all' })}
          >
            <span className="nav-item-main">
              <FileText size={15} />
              <span className="nav-item-label">Все заметки</span>
            </span>
            <span className="nav-count">{activeNotes.length}</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeSection === 'notes' && scope.type === 'pinned' ? 'active' : ''}`}
            onClick={() => selectAndClose({ type: 'pinned' })}
          >
            <span className="nav-item-main">
              <Pin size={15} />
              <span className="nav-item-label">Закреплённые</span>
            </span>
            <span className="nav-count">{pinnedCount}</span>
          </button>

          <div className="sidebar-section">
            <div className="sidebar-section-header">
              <span>Система</span>
            </div>
            <button
              type="button"
              className={`nav-item ${activeSection === 'tasks' ? 'active' : ''}`}
              onClick={() => {
                onOpenTasks();
                onCloseMobile();
              }}
            >
              <span className="nav-item-main">
                <CheckSquare size={15} />
                <span className="nav-item-label">Задачи и список дел</span>
              </span>
              {activeTasksCount > 0 && <span className="nav-count">{activeTasksCount}</span>}
            </button>
            <button
              type="button"
              className={`nav-item ${activeSection === 'devices' ? 'active' : ''}`}
              onClick={() => {
                onOpenDevices();
                onCloseMobile();
              }}
            >
              <span className="nav-item-main">
                <Cloud size={15} />
                <span className="nav-item-label">Управление устройствами</span>
              </span>
            </button>
            <button
              type="button"
              className={`nav-item ${activeSection === 'stats' ? 'active' : ''}`}
              onClick={() => {
                onOpenStats();
                onCloseMobile();
              }}
            >
              <span className="nav-item-main">
                <Activity size={15} />
                <span className="nav-item-label">Статистика</span>
              </span>
            </button>
          </div>

          <div className="sidebar-section">
            <div className="sidebar-section-header">
              <span>Папки</span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 22, height: 22 }}
                onClick={() => setCreatingFolder((prev) => !prev)}
                title="Новая папка"
              >
                <Plus size={14} />
              </button>
            </div>

            {creatingFolder && (
              <form className="inline-folder-form" onSubmit={(e) => void handleCreateSubmit(e)}>
                <input
                  className="inline-input"
                  placeholder="Название папки..."
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onBlur={() => {
                    if (!newFolderName.trim()) setCreatingFolder(false);
                  }}
                />
              </form>
            )}

            {activeFolders.map((folder) => {
              const count = activeNotes.filter((n) => n.folderId === folder.id).length;
              const isSelected = scope.type === 'folder' && scope.folderId === folder.id;

              if (editingFolderId === folder.id) {
                return (
                  <form
                    key={folder.id}
                    className="inline-folder-form"
                    onSubmit={(e) => void handleRenameSubmit(e, folder.id)}
                  >
                    <div style={{ display: 'flex', gap: 4 }}>
                      <input
                        className="inline-input"
                        autoFocus
                        value={editingFolderName}
                        onChange={(e) => setEditingFolderName(e.target.value)}
                      />
                      <button type="submit" className="icon-btn" title="Сохранить">
                        <Check size={14} />
                      </button>
                    </div>
                  </form>
                );
              }

              return (
                <div key={folder.id} className="folder-row">
                  <button
                    type="button"
                    className={`nav-item ${isSelected ? 'active' : ''}`}
                    onClick={() => selectAndClose({ type: 'folder', folderId: folder.id })}
                  >
                    <span className="nav-item-main">
                      <FolderIcon size={15} />
                      <span className="nav-item-label">{folder.name}</span>
                    </span>
                    <span className="nav-count">{count}</span>
                  </button>
                  <div className="folder-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 24, height: 24 }}
                      title="Переименовать"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingFolderId(folder.id);
                        setEditingFolderName(folder.name);
                      }}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      style={{ width: 24, height: 24 }}
                      title="Удалить папку"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDeleteFolder(folder.id);
                        if (isSelected) onSelectScope({ type: 'all' });
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {sortedTags.length > 0 && (
            <div className="sidebar-section">
              <div className="sidebar-section-header">
                <span>Теги</span>
              </div>
              <div className="tags-wrap">
                {sortedTags.map(([tag, count]) => {
                  const isActive = scope.type === 'tag' && scope.tag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`tag-chip ${isActive ? 'active' : ''}`}
                      onClick={() =>
                        selectAndClose(isActive ? { type: 'all' } : { type: 'tag', tag })
                      }
                    >
                      <span>#{tag}</span>
                      <span style={{ opacity: 0.65 }}>{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <button type="button" className="nav-item" onClick={onCycleTheme}>
            <span className="nav-item-main">
              {themeMode === 'light' ? (
                <Sun size={15} />
              ) : themeMode === 'dark' ? (
                <Moon size={15} />
              ) : (
                <Monitor size={15} />
              )}
              <span className="nav-item-label">{themeLabel}</span>
            </span>
          </button>

          <button
            type="button"
            className="nav-item"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
          >
            <span className="nav-item-main">
              {userEmail ? <Settings size={15} /> : <LogIn size={15} />}
              <span className="nav-item-label">
                {userEmail ? userEmail : 'Войти в аккаунт'}
              </span>
            </span>
            <span
              className="sync-dot"
              style={{
                background:
                  syncStatus === 'synced'
                    ? 'var(--success)'
                    : syncStatus === 'error'
                      ? 'var(--danger)'
                      : syncStatus === 'syncing'
                        ? 'var(--warning)'
                        : 'var(--text-muted)',
              }}
            />
          </button>
        </div>
      </aside>
    </>
  );
}
