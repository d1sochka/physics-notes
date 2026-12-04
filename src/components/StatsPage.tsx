import { ArrowLeft, Cloud, FileText, Folder, Hash, Pin } from 'lucide-react';
import type { ManagedDevice } from '../types/devices';
import type { Folder as FolderType, Note } from '../types/notes';

interface StatsPageProps {
  notes: Note[];
  folders: FolderType[];
  devices: ManagedDevice[];
  onBack: () => void;
}

export function StatsPage({ notes, folders, devices, onBack }: StatsPageProps) {
  const activeNotes = notes.filter((n) => n.deletedAt === null);
  const activeFolders = folders.filter((f) => f.deletedAt === null);
  const pinnedCount = activeNotes.filter((n) => n.pinned).length;

  const uniqueTags = new Set<string>();
  let totalWords = 0;
  let totalChars = 0;

  for (const n of activeNotes) {
    for (const t of n.tags) uniqueTags.add(t);
    totalChars += n.content.length;
    totalWords += n.content.trim() ? n.content.trim().split(/\s+/).length : 0;
  }

  const onlineDevices = devices.filter((d) => d.online).length;

  return (
    <section className="page-pane">
      <div className="page-scroll">
        <div className="stats-header">
          <button type="button" className="editor-square-btn" onClick={onBack} aria-label="Назад">
            <ArrowLeft size={16} />
          </button>
          <h2 className="page-section-title" style={{ margin: 0 }}>
            Статистика
          </h2>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <FileText size={18} className="stat-icon" />
            <div className="stat-value">{activeNotes.length}</div>
            <div className="stat-label">Всего заметок</div>
          </div>

          <div className="stat-card">
            <Pin size={18} className="stat-icon" />
            <div className="stat-value">{pinnedCount}</div>
            <div className="stat-label">Закреплённых</div>
          </div>

          <div className="stat-card">
            <Folder size={18} className="stat-icon" />
            <div className="stat-value">{activeFolders.length}</div>
            <div className="stat-label">Папок</div>
          </div>

          <div className="stat-card">
            <Hash size={18} className="stat-icon" />
            <div className="stat-value">{uniqueTags.size}</div>
            <div className="stat-label">Уникальных тегов</div>
          </div>

          <div className="stat-card">
            <Cloud size={18} className="stat-icon" />
            <div className="stat-value">
              {onlineDevices}/{devices.length}
            </div>
            <div className="stat-label">Устройств в сети</div>
          </div>

          <div className="stat-card">
            <FileText size={18} className="stat-icon" />
            <div className="stat-value">{totalWords}</div>
            <div className="stat-label">Слов ({totalChars} симв.)</div>
          </div>
        </div>
      </div>
    </section>
  );
}
