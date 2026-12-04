import { FileText, LayoutGrid, Settings } from 'lucide-react';

interface BottomNavProps {
  activeTab: 'menu' | 'notes';
  settingsOpen: boolean;
  onSelectMenu: () => void;
  onSelectNotes: () => void;
  onOpenSettings: () => void;
}

export function BottomNav({
  activeTab,
  settingsOpen,
  onSelectMenu,
  onSelectNotes,
  onOpenSettings,
}: BottomNavProps) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Навигация">
      <button
        type="button"
        className={`bottom-nav-btn ${!settingsOpen && activeTab === 'menu' ? 'active' : ''}`}
        onClick={onSelectMenu}
        aria-label="Меню"
      >
        <LayoutGrid size={21} strokeWidth={1.9} />
      </button>

      <button
        type="button"
        className={`bottom-nav-btn ${!settingsOpen && activeTab === 'notes' ? 'active' : ''}`}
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
