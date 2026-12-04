import { FileText, LayoutGrid, Settings } from 'lucide-react';

interface BottomNavProps {
  sidebarOpen: boolean;
  settingsOpen: boolean;
  onToggleFolders: () => void;
  onSelectNotes: () => void;
  onOpenSettings: () => void;
}

export function BottomNav({
  sidebarOpen,
  settingsOpen,
  onToggleFolders,
  onSelectNotes,
  onOpenSettings,
}: BottomNavProps) {
  const isFolders = sidebarOpen && !settingsOpen;
  const isNotes = !sidebarOpen && !settingsOpen;

  return (
    <nav className="mobile-bottom-nav" aria-label="Навигация">
      <button
        type="button"
        className={`bottom-nav-btn ${isFolders ? 'active' : ''}`}
        onClick={onToggleFolders}
        aria-label="Папки и теги"
      >
        <LayoutGrid size={21} strokeWidth={1.8} />
      </button>

      <button
        type="button"
        className={`bottom-nav-btn ${isNotes ? 'active' : ''}`}
        onClick={onSelectNotes}
        aria-label="Заметки"
      >
        <FileText size={21} strokeWidth={2} />
      </button>

      <button
        type="button"
        className={`bottom-nav-btn ${settingsOpen ? 'active' : ''}`}
        onClick={onOpenSettings}
        aria-label="Настройки"
      >
        <Settings size={21} strokeWidth={1.8} />
      </button>
    </nav>
  );
}
