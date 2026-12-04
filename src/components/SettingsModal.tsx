import { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ChevronDown, ChevronUp, LogOut, MailCheck, RefreshCw, X } from 'lucide-react';
import type { SupabaseConfig, SyncStatus, ThemeMode } from '../types/notes';
import { formatAuthError } from '../utils/authConfirmation';

interface SettingsModalProps {
  open: boolean;
  config: SupabaseConfig | null;
  user: User | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onClose: () => void;
  onSaveConfig: (config: SupabaseConfig) => void;
  onDisconnectConfig: () => Promise<void>;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  onVerifyConfirmation: (email: string, codeOrUrl: string) => Promise<void>;
  onResendConfirmation: (email: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onTriggerSync: () => Promise<void>;
}

type AuthView = 'signin' | 'signup' | 'confirm';

export function SettingsModal({
  open,
  config,
  user,
  syncStatus,
  syncError,
  lastSyncedAt,
  themeMode,
  onChangeTheme,
  onClose,
  onSaveConfig,
  onDisconnectConfig,
  onSignIn,
  onSignUp,
  onVerifyConfirmation,
  onResendConfirmation,
  onSignOut,
  onTriggerSync,
}: SettingsModalProps) {
  const [url, setUrl] = useState(config?.url ?? '');
  const [anonKey, setAnonKey] = useState(config?.anonKey ?? '');
  const [showConnectionConfig, setShowConnectionConfig] = useState(!config);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmationInput, setConfirmationInput] = useState('');
  const [authView, setAuthView] = useState<AuthView>('signin');
  const [needsConfirmEmail, setNeedsConfirmEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  if (!open) return null;

  const handleSaveKeys = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!url.trim().startsWith('https://') || !anonKey.trim()) {
      setFeedback({
        type: 'error',
        text: 'Укажите корректный Supabase Project URL (https://...) и Anon / Publishable Key.',
      });
      return;
    }
    onSaveConfig({ url, anonKey });
    setShowConnectionConfig(false);
    setFeedback({
      type: 'success',
      text: 'Подключение Supabase сохранено. Теперь войдите или зарегистрируйтесь.',
    });
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setNeedsConfirmEmail(null);
    setBusy(true);
    try {
      const normalizedEmail = email.trim();
      if (authView === 'signin') {
        await onSignIn(normalizedEmail, password);
        setFeedback({ type: 'success', text: 'Вход выполнен, синхронизация запущена.' });
      } else if (authView === 'signup') {
        const res = await onSignUp(normalizedEmail, password);
        if (res.needsConfirmation) {
          setAuthView('confirm');
          setConfirmationInput('');
          setFeedback({
            type: 'success',
            text: `Письмо с подтверждением отправлено на ${normalizedEmail}.`,
          });
        } else {
          setFeedback({ type: 'success', text: 'Аккаунт создан и подключён.' });
        }
      }
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message.toLowerCase() : '';
      if (rawMessage.includes('email not confirmed')) {
        setNeedsConfirmEmail(email.trim());
      }
      setFeedback({
        type: 'error',
        text: formatAuthError(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      await onVerifyConfirmation(email.trim(), confirmationInput);
      setConfirmationInput('');
      setAuthView('signin');
      setNeedsConfirmEmail(null);
      setFeedback({ type: 'success', text: 'Почта подтверждена! Синхронизация запущена.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatAuthError(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setFeedback({ type: 'error', text: 'Укажите email для повторной отправки.' });
      return;
    }
    setFeedback(null);
    setBusy(true);
    try {
      await onResendConfirmation(email.trim());
      setFeedback({
        type: 'success',
        text: `Новое письмо отправлено на ${email.trim()}. Проверьте «Входящие» и «Спам».`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatAuthError(err),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Облачная синхронизация</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>

        {config && (
          <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: 14 }}>
            {user ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 13 }}>
                  Аккаунт: <strong>{user.email}</strong>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Статус: {syncStatus}
                  {lastSyncedAt
                    ? ` · Последняя синхр.: ${new Date(lastSyncedAt).toLocaleTimeString('ru-RU')}`
                    : ''}
                </div>
                {syncError && <div className="error-text">{syncError}</div>}

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => void onTriggerSync()}
                    disabled={syncStatus === 'syncing'}
                  >
                    <RefreshCw size={14} />
                    Синхронизировать
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => void onSignOut()}
                  >
                    <LogOut size={14} />
                    Выйти
                  </button>
                </div>
              </div>
            ) : authView === 'confirm' ? (
              <form
                onSubmit={(e) => void handleConfirmSubmit(e)}
                style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <div className="info-box">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                    <MailCheck size={15} />
                    <span>Подтверждение почты</span>
                  </div>
                  <div style={{ marginTop: 4 }}>
                    Откройте письмо, отправленное на <strong>{email || 'вашу почту'}</strong>, и
                    вставьте <strong>6-значный код</strong> или <strong>ссылку</strong> из кнопки
                    подтверждения:
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">Email</label>
                  <input
                    type="email"
                    className="text-input"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label">Код из письма или ссылка подтверждения</label>
                  <input
                    type="text"
                    className="text-input"
                    placeholder="123456 или https://..."
                    required
                    autoFocus
                    value={confirmationInput}
                    onChange={(e) => setConfirmationInput(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="submit" className="primary-btn" disabled={busy}>
                    {busy ? 'Проверка...' : 'Подтвердить'}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={busy}
                    onClick={() => void handleResend()}
                  >
                    Отправить письмо снова
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={busy}
                    onClick={() => {
                      setAuthView('signin');
                      setFeedback(null);
                    }}
                  >
                    Назад ко входу
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={(e) => void handleAuthSubmit(e)}
                style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <div className="segmented" style={{ alignSelf: 'flex-start' }}>
                  <button
                    type="button"
                    className={`segmented-btn ${authView === 'signin' ? 'active' : ''}`}
                    onClick={() => {
                      setAuthView('signin');
                      setFeedback(null);
                      setNeedsConfirmEmail(null);
                    }}
                  >
                    Вход
                  </button>
                  <button
                    type="button"
                    className={`segmented-btn ${authView === 'signup' ? 'active' : ''}`}
                    onClick={() => {
                      setAuthView('signup');
                      setFeedback(null);
                      setNeedsConfirmEmail(null);
                    }}
                  >
                    Регистрация
                  </button>
                  <button
                    type="button"
                    className="segmented-btn"
                    onClick={() => {
                      setAuthView('confirm');
                      setFeedback(null);
                      setNeedsConfirmEmail(null);
                    }}
                  >
                    Есть код
                  </button>
                </div>

                <div className="field-group">
                  <label className="field-label">Email</label>
                  <input
                    type="email"
                    className="text-input"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label">Пароль</label>
                  <input
                    type="password"
                    className="text-input"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="submit" className="primary-btn" disabled={busy}>
                    {busy
                      ? 'Подождите...'
                      : authView === 'signin'
                        ? 'Войти и синхронизировать'
                        : 'Создать аккаунт'}
                  </button>

                  {needsConfirmEmail && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        setEmail(needsConfirmEmail);
                        setAuthView('confirm');
                        setFeedback(null);
                      }}
                    >
                      Подтвердить почту
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        )}

        {feedback && (
          <div className={feedback.type === 'error' ? 'error-text' : 'success-text'}>
            {feedback.text}
          </div>
        )}

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <div className="field-label" style={{ marginBottom: 8 }}>
            Тема оформления
          </div>
          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${themeMode === 'dark' ? 'active' : ''}`}
              onClick={() => onChangeTheme('dark')}
            >
              Тёмная
            </button>
            <button
              type="button"
              className={`segmented-btn ${themeMode === 'light' ? 'active' : ''}`}
              onClick={() => onChangeTheme('light')}
            >
              Светлая
            </button>
            <button
              type="button"
              className={`segmented-btn ${themeMode === 'system' ? 'active' : ''}`}
              onClick={() => onChangeTheme('system')}
            >
              Система
            </button>
          </div>
        </div>

        <div>
          <button
            type="button"
            className="nav-item"
            style={{ paddingLeft: 0, paddingRight: 0 }}
            onClick={() => setShowConnectionConfig((prev) => !prev)}
          >
            <span className="nav-item-main">
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {config ? 'Параметры сервера Supabase (подключено)' : 'Настроить сервер Supabase'}
              </span>
            </span>
            {showConnectionConfig ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {showConnectionConfig && (
            <form
              onSubmit={handleSaveKeys}
              style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}
            >
              <div className="field-group">
                <label className="field-label">Supabase Project URL</label>
                <input
                  type="url"
                  className="text-input"
                  placeholder="https://xxxxx.supabase.co"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label">Supabase Publishable / Anon Key</label>
                <input
                  type="password"
                  className="text-input"
                  placeholder="sb_publishable_..."
                  value={anonKey}
                  onChange={(e) => setAnonKey(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="secondary-btn">
                  Сохранить ключи
                </button>
                {config && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      void onDisconnectConfig();
                      setUrl('');
                      setAnonKey('');
                      setFeedback(null);
                    }}
                  >
                    Сбросить
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
