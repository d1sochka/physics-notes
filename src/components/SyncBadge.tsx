import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import type { SyncStatus } from '../types/notes';

interface SyncBadgeProps {
  status: SyncStatus;
  onClick: () => void;
  title?: string;
}

const LABELS: Record<SyncStatus, string> = {
  local: 'Локально',
  syncing: 'Синхронизация...',
  synced: 'Синхронизировано',
  offline: 'Оффлайн',
  error: 'Ошибка синхр.',
};

export function SyncBadge({ status, onClick, title }: SyncBadgeProps) {
  return (
    <button
      type="button"
      className={`sync-badge ${status}`}
      onClick={onClick}
      title={title ?? LABELS[status]}
    >
      <span className="sync-dot" />
      {status === 'syncing' ? (
        <RefreshCw size={12} />
      ) : status === 'offline' || status === 'local' ? (
        <CloudOff size={12} />
      ) : (
        <Cloud size={12} />
      )}
      <span>{LABELS[status]}</span>
    </button>
  );
}
