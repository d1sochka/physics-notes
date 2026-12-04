import { Cloud, CloudOff, LogIn, RefreshCw, User } from 'lucide-react';
import type { SyncStatus } from '../types/notes';

interface MobileTopBarProps {
  syncStatus: SyncStatus;
  syncError: string | null;
  isAuthenticated: boolean;
  userEmail: string | null;
  onSyncClick: () => void;
  onOpenSettings: () => void;
}

const SYNC_LABELS: Record<SyncStatus, string> = {
  local: 'Локально',
  syncing: 'Синхронизация',
  synced: 'Успешно',
  offline: 'Оффлайн',
  error: 'Ошибка',
};

export function MobileTopBar({
  syncStatus,
  syncError,
  isAuthenticated,
  userEmail,
  onSyncClick,
  onOpenSettings,
}: MobileTopBarProps) {
  const initial = userEmail ? userEmail[0].toUpperCase() : null;

  return (
    <header className="mobile-top-bar mobile-only">
      <div className="mobile-top-left">
        <img src="./logo.png" alt="Physics" className="mobile-top-logo" />
        <span className="mobile-top-brand">Physics</span>

        {isAuthenticated ? (
          <button
            type="button"
            className={`mobile-status-pill ${syncStatus}`}
            onClick={onSyncClick}
            title={syncError ?? SYNC_LABELS[syncStatus]}
          >
            {syncStatus === 'syncing' ? (
              <RefreshCw size={12} />
            ) : syncStatus === 'offline' || syncStatus === 'local' ? (
              <CloudOff size={12} />
            ) : (
              <Cloud size={12} />
            )}
            <span>{SYNC_LABELS[syncStatus]}</span>
          </button>
        ) : (
          <button type="button" className="mobile-login-pill" onClick={onOpenSettings}>
            <LogIn size={12} />
            <span>Войти</span>
          </button>
        )}
      </div>

      <button
        type="button"
        className="mobile-avatar-btn"
        onClick={onOpenSettings}
        aria-label="Профиль и настройки"
        title={userEmail ?? 'Войти в аккаунт'}
      >
        {initial ? <span>{initial}</span> : <User size={16} />}
      </button>
    </header>
  );
}
