import { useState } from 'react';
import {
  Layers,
  Link2,
  Lock,
  Moon,
  Power,
  RefreshCw,
  RotateCw,
  Settings,
  Timer,
} from 'lucide-react';
import { formatTimerLabel } from '../services/deviceControl';
import type { DeviceAction, DeviceEventLog, ManagedDevice } from '../types/devices';
import { DeviceSettingsModal } from './DeviceSettingsModal';
import { ShutdownTimerModal } from './ShutdownTimerModal';

interface DevicesPageProps {
  devices: ManagedDevice[];
  logs: DeviceEventLog[];
  onConnectDevice: (ip: string, port: string) => Promise<ManagedDevice>;
  onRefreshDevice: (device: ManagedDevice) => Promise<unknown>;
  onUpdateDevice: (
    id: string,
    patch: Partial<Pick<ManagedDevice, 'name' | 'ip' | 'port' | 'mac' | 'wolPort' | 'secret'>>,
  ) => void;
  onRemoveDevice: (id: string) => void;
  onPowerOn: (device: ManagedDevice) => Promise<void>;
  onSendAction: (device: ManagedDevice, action: DeviceAction) => Promise<void>;
  onSaveTimer: (device: ManagedDevice, minutes: number) => Promise<void>;
  onClearTimer: (device: ManagedDevice) => void;
}

export function DevicesPage({
  devices,
  logs,
  onConnectDevice,
  onRefreshDevice,
  onUpdateDevice,
  onRemoveDevice,
  onPowerOn,
  onSendAction,
  onSaveTimer,
  onClearTimer,
}: DevicesPageProps) {
  const [ipInput, setIpInput] = useState('');
  const [portInput, setPortInput] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [timerDevice, setTimerDevice] = useState<ManagedDevice | null>(null);
  const [editingDevice, setEditingDevice] = useState<ManagedDevice | null>(null);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setConnecting(true);
    try {
      await onConnectDevice(ipInput, portInput);
      setIpInput('');
      setPortInput('');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Не удалось добавить устройство');
    } finally {
      setConnecting(false);
    }
  };

  const handleAction = async (fn: () => Promise<void>) => {
    setFeedback(null);
    try {
      await fn();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Ошибка выполнения команды');
    }
  };

  const handlePingAll = async () => {
    if (devices.length === 0 || pinging) return;
    setFeedback(null);
    setPinging(true);
    try {
      await Promise.all(devices.map((d) => onRefreshDevice(d)));
    } finally {
      setPinging(false);
    }
  };

  return (
    <section className="page-pane">
      <div className="page-scroll">
        {/* Add Device Card */}
        <form className="device-add-card" onSubmit={(e) => void handleConnect(e)}>
          <h2 className="device-card-heading">Добавление устройства</h2>

          <div className="device-ip-row">
            <div className="device-ip-input-wrap">
              <Layers size={16} className="device-input-icon" />
              <input
                type="text"
                inputMode="decimal"
                className="device-input"
                placeholder="IP Адрес (IPV4)"
                value={ipInput}
                onChange={(e) => setIpInput(e.target.value)}
              />
            </div>
            <span className="device-colon">:</span>
            <input
              type="text"
              inputMode="numeric"
              className="device-port-input"
              placeholder="Порт"
              value={portInput}
              onChange={(e) => setPortInput(e.target.value)}
            />
          </div>

          <button type="submit" className="device-connect-btn" disabled={connecting}>
            <Link2 size={16} />
            <span>{connecting ? 'Подключение...' : 'Подключиться'}</span>
          </button>

          {feedback && <div className="error-text">{feedback}</div>}
        </form>

        {/* Managed Devices */}
        <div className="device-section-header">
          <h2 className="page-section-title" style={{ margin: 0 }}>
            Управление устройствами
          </h2>
          <button
            type="button"
            className="device-ping-btn"
            onClick={() => void handlePingAll()}
            disabled={devices.length === 0 || pinging}
            title="Проверить доступность устройств"
          >
            <RefreshCw size={14} className={pinging ? 'spin' : undefined} />
            <span>Пинг</span>
          </button>
        </div>

        {devices.length === 0 ? (
          <div className="device-empty-card">
            Устройств пока нет. Введите IPv4-адрес и порт вашего ПК выше (например,
            192.168.10.60 и порт 51820).
          </div>
        ) : (
          <div className="devices-list">
            {devices.map((device) => (
              <div key={device.id} className="device-card">
                <div className="device-card-top">
                  <span className="device-name">{device.name}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setEditingDevice(device)}
                    aria-label="Настройки устройства"
                  >
                    <Settings size={17} />
                  </button>
                </div>

                <div className="device-status-row">
                  <button
                    type="button"
                    className="device-status-btn"
                    onClick={() => void onRefreshDevice(device)}
                    title="Проверить статус"
                  >
                    <span className={`device-status-dot ${device.online ? 'online' : 'offline'}`} />
                    <span>{device.online ? 'В сети' : 'Не в сети'}</span>
                  </button>
                  <span className="device-endpoint">
                    {device.ip}:{device.port}
                  </span>
                </div>

                <div className="device-badges-row">
                  <span className="device-badge tone-teal">
                    {device.uptimeText
                      ? `Аптайм: ${device.uptimeText}`
                      : device.lastCheckedAt
                        ? `Пров.: ${new Date(device.lastCheckedAt).toLocaleTimeString('ru-RU', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Ожидание'}
                  </span>
                  <span className="device-badge tone-green">
                    Пинг: {device.latencyMs != null ? `${device.latencyMs} мс.` : '—'}
                  </span>
                  <span className="device-badge tone-amber">{device.protocol}</span>
                </div>

                {/* Power On / Off (+ inline timer button when no timer is active) */}
                <div className="device-power-row">
                  <button
                    type="button"
                    className="device-btn-green"
                    onClick={() => void handleAction(() => onPowerOn(device))}
                  >
                    <Power size={15} />
                    <span>Включить</span>
                  </button>

                  <button
                    type="button"
                    className="device-btn-red"
                    onClick={() => void handleAction(() => onSendAction(device, 'shutdown'))}
                  >
                    <Power size={15} />
                    <span>Выключить</span>
                  </button>

                  {!device.timerMinutes && (
                    <button
                      type="button"
                      className="device-timer-square-btn"
                      onClick={() => setTimerDevice(device)}
                      aria-label="Таймер выключения"
                    >
                      <Timer size={17} />
                    </button>
                  )}
                </div>

                {/* Active Shutdown Timer Bar */}
                {device.timerMinutes && (
                  <button
                    type="button"
                    className="device-timer-active-bar"
                    onClick={() => setTimerDevice(device)}
                  >
                    <Timer size={16} />
                    <span>{formatTimerLabel(device.timerMinutes)}</span>
                  </button>
                )}

                {/* Sleep / Restart / Lock */}
                <div className="device-secondary-grid">
                  <button
                    type="button"
                    className="device-secondary-btn"
                    onClick={() => void handleAction(() => onSendAction(device, 'sleep'))}
                  >
                    <Moon size={16} />
                    <span>Сон</span>
                  </button>
                  <button
                    type="button"
                    className="device-secondary-btn"
                    onClick={() => void handleAction(() => onSendAction(device, 'restart'))}
                  >
                    <RotateCw size={16} />
                    <span>Рестарт</span>
                  </button>
                  <button
                    type="button"
                    className="device-secondary-btn"
                    onClick={() => void handleAction(() => onSendAction(device, 'lock'))}
                  >
                    <Lock size={16} />
                    <span>Блок</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Event Log */}
        <div className="device-log-header">
          <h2 className="page-section-title" style={{ margin: 0 }}>
            Журнал событий
          </h2>
          {devices.length > 0 && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                devices.forEach((d) => void onRefreshDevice(d));
              }}
              title="Обновить статус устройств"
            >
              <RefreshCw size={14} />
            </button>
          )}
        </div>

        {logs.length === 0 ? (
          <div className="device-empty-card">Событий пока нет</div>
        ) : (
          <div className="device-logs-list">
            {logs.map((entry) => (
              <div key={entry.id} className="device-log-item">
                <div className="device-log-left">
                  <Power size={15} className={`device-log-icon tone-${entry.tone}`} />
                  <span className="device-log-text">{entry.message}</span>
                </div>
                <span className="device-log-time">{entry.timestamp}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <ShutdownTimerModal
        device={timerDevice}
        onClose={() => setTimerDevice(null)}
        onSave={async (minutes) => {
          if (!timerDevice) return;
          await onSaveTimer(timerDevice, minutes);
          setTimerDevice(null);
        }}
        onClear={() => {
          if (!timerDevice) return;
          onClearTimer(timerDevice);
          setTimerDevice(null);
        }}
      />

      <DeviceSettingsModal
        device={editingDevice}
        onClose={() => setEditingDevice(null)}
        onSave={(patch) => {
          if (!editingDevice) return;
          onUpdateDevice(editingDevice.id, patch);
          setEditingDevice(null);
        }}
        onDelete={() => {
          if (!editingDevice) return;
          onRemoveDevice(editingDevice.id);
          setEditingDevice(null);
        }}
      />
    </section>
  );
}
