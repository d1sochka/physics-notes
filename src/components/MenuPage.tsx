import { Activity, CheckSquare, Cloud, FolderOpen, Search, X } from 'lucide-react';

interface MenuPageProps {
  searchQuery: string;
  activeTasksCount: number;
  onSearchChange: (q: string) => void;
  onOpenTasks: () => void;
  onOpenDevices: () => void;
  onOpenStats: () => void;
  onOpenFolders: () => void;
}

export function MenuPage({
  searchQuery,
  activeTasksCount,
  onSearchChange,
  onOpenTasks,
  onOpenDevices,
  onOpenStats,
  onOpenFolders,
}: MenuPageProps) {
  return (
    <section className="page-pane">
      <div className="page-search-wrap">
        <div className="search-box">
          <Search size={15} className="search-icon" />
          <input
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

      <div className="page-scroll">
        <h2 className="page-section-title">Меню</h2>

        <div className="menu-list">
          <button type="button" className="menu-card-btn" onClick={onOpenTasks}>
            <CheckSquare size={20} strokeWidth={1.8} className="menu-card-icon" />
            <span>Задачи и список дел</span>
            {activeTasksCount > 0 && (
              <span className="nav-count" style={{ marginLeft: 'auto' }}>
                {activeTasksCount}
              </span>
            )}
          </button>

          <button type="button" className="menu-card-btn" onClick={onOpenDevices}>
            <Cloud size={20} strokeWidth={1.8} className="menu-card-icon" />
            <span>Управление устройствами</span>
          </button>

          <button type="button" className="menu-card-btn" onClick={onOpenStats}>
            <Activity size={20} strokeWidth={1.8} className="menu-card-icon" />
            <span>Статистика</span>
          </button>

          <button type="button" className="menu-card-btn" onClick={onOpenFolders}>
            <FolderOpen size={20} strokeWidth={1.8} className="menu-card-icon" />
            <span>Папки и теги</span>
          </button>
        </div>
      </div>
    </section>
  );
}
