import { Activity, FileText, LayoutGrid, Sparkles } from 'lucide-react';
import type { FilterScope, SyncStatus } from '../types/notes';

interface BottomNavProps {
  scope: FilterScope;
  sidebarOpen: boolean;
  settingsOpen: boolean;
  syncStatus: SyncStatus;
  onSelectAll: () => void;
  onToggleFolders: () => void;
  onSelectPinned: () => void;
  onOpenSettings: () => void;
}

export function BottomNav({
  scope,
  sidebarOpen,
  settingsOpen,
  syncStatus,
  onSelectAll,
  onToggleFolders,
  onSelectPinned,
  onOpenSettings,
}: BottomNavProps) {
  const isAll = !sidebarOpen && !settingsOpen && scope.type === 'all';
  const isFolders =
    sidebarOpen || (!settingsOpen && (scope.type === 'folder' || scope.type === 'tag'));
  const isPinned = !sidebarOpen && !settingsOpen && scope.type === 'pinned';

  return (
    <nav className="mobile-bottom-nav" aria-label="Навигация">
      <button
        type="button"
        className={`bottom-nav-btn ${isAll ? 'active' : ''}`}
        onClick={onSelectAll}
        aria-label="Все заметки"
      >
        <LayoutGrid size={21} strokeWidth={1.9} />
      </button>

      <button
        type="button"
        className={`bottom-nav-btn ${isFolders ? 'active' : ''}`}
        onClick={onToggleFolders}
        aria-label="Папки и теги"
      >
        <FileText size={21} strokeWidth={1.8} />
      </button>

      <button
        type="button"
        className={`bottom-nav-btn ${isPinned ? 'active' : ''}`}
        onClick={onSelectPinned}
        aria-label="Закреплённые"
      >
        <Sparkles size={21} strokeWidth={1.8} />
      </button>

      <button
        type="button"
        className={`bottom-nav-btn ${settingsOpen ? 'active' : ''}`}
        onClick={onOpenSettings}
        aria-label="Синхронизация и настройки"
      >
        <span className="bottom-nav-icon-wrap">
          <Activity size={21} strokeWidth={1.8} />
          <span className={`bottom-nav-dot ${syncStatus}`} />
        </span>
      </button>
    </nav>
  );
}
