import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { isValidIPv4, isValidMac, isValidPort } from '../services/deviceControl';
import type { ManagedDevice } from '../types/devices';

interface DeviceSettingsModalProps {
  device: ManagedDevice | null;
  onClose: () => void;
  onSave: (
    patch: Partial<Pick<ManagedDevice, 'name' | 'ip' | 'port' | 'mac' | 'wolPort' | 'secret'>>,
  ) => void;
  onDelete: () => void;
}

export function DeviceSettingsModal({
  device,
  onClose,
  onSave,
  onDelete,
}: DeviceSettingsModalProps) {
  const [name, setName] = useState('');
  const [ip, setIp] = useState('');
  const [port, setPort] = useState('');
  const [mac, setMac] = useState('');
  const [wolPort, setWolPort] = useState('9');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!device) return;
    setName(device.name);
    setIp(device.ip);
    setPort(String(device.port));
    setMac(device.mac);
    setWolPort(String(device.wolPort || 9));
    setSecret(device.secret || '');
    setError(null);
  }, [device]);

  if (!device) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Укажите название устройства.');
      return;
    }
    if (!isValidIPv4(ip)) {
      setError('Введите корректный IPv4 адрес.');
      return;
    }
    if (!isValidPort(port)) {
      setError('Укажите порт от 1 до 65535.');
      return;
    }
    if (mac.trim() && !isValidMac(mac)) {
      setError('MAC-адрес должен быть в формате AA:BB:CC:DD:EE:FF.');
      return;
    }

    onSave({
      name: name.trim(),
      ip: ip.trim(),
      port: Number(port),
      mac: mac.trim().toUpperCase(),
      wolPort: isValidPort(wolPort) ? Number(wolPort) : 9,
      secret: secret.trim(),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Настройки устройства</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field-group">
            <label className="field-label">Название</label>
            <input
              type="text"
              className="text-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 96px', gap: 8 }}>
            <div className="field-group">
              <label className="field-label">IP Адрес (IPv4)</label>
              <input
                type="text"
                className="text-input"
                value={ip}
                onChange={(e) => setIp(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Порт</label>
              <input
                type="number"
                className="text-input"
                value={port}
                onChange={(e) => setPort(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 96px', gap: 8 }}>
            <div className="field-group">
              <label className="field-label">MAC-адрес (для Wake-on-LAN)</label>
              <input
                type="text"
                className="text-input"
                placeholder="AA:BB:CC:DD:EE:FF"
                value={mac}
                onChange={(e) => setMac(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label">WOL порт</label>
              <input
                type="number"
                className="text-input"
                value={wolPort}
                onChange={(e) => setWolPort(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">Секретный ключ агента (HMAC)</label>
            <input
              type="text"
              className="text-input"
              placeholder="secret из config.json (если используется pc-agent)"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
          </div>

          {error && <div className="error-text">{error}</div>}

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
            <button type="submit" className="primary-btn">
              Сохранить
            </button>
            <button
              type="button"
              className="secondary-btn"
              style={{ color: 'var(--danger)' }}
              onClick={onDelete}
            >
              <Trash2 size={14} />
              <span>Удалить</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
