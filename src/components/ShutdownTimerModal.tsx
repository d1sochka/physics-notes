import { useEffect, useState } from 'react';
import { Check, CornerDownLeft, Timer } from 'lucide-react';
import type { ManagedDevice } from '../types/devices';

interface ShutdownTimerModalProps {
  device: ManagedDevice | null;
  onClose: () => void;
  onSave: (minutes: number) => Promise<void>;
  onClear: () => void;
}

const PRESETS = [
  { label: '5 минут', minutes: 5 },
  { label: '10 минут', minutes: 10 },
  { label: '30 минут', minutes: 30 },
  { label: '1 час', minutes: 60 },
  { label: '2 часа', minutes: 120 },
  { label: '3 часа', minutes: 180 },
];

export function ShutdownTimerModal({
  device,
  onClose,
  onSave,
  onClear,
}: ShutdownTimerModalProps) {
  const [selectedMinutes, setSelectedMinutes] = useState<number>(30);
  const [customMinutes, setCustomMinutes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!device) return;
    const initial = device.timerMinutes ?? 30;
    setSelectedMinutes(initial);
    const isPreset = PRESETS.some((p) => p.minutes === initial);
    setCustomMinutes(isPreset ? '' : String(initial));
  }, [device]);

  if (!device) return null;

  const effectiveMinutes = customMinutes.trim()
    ? Math.max(1, Math.round(Number(customMinutes)))
    : selectedMinutes;

  const handleSave = async () => {
    if (!Number.isFinite(effectiveMinutes) || effectiveMinutes < 1) return;
    setSaving(true);
    try {
      await onSave(effectiveMinutes);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="timer-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="timer-modal-header">
          <h2 className="timer-modal-title">Таймер выключения</h2>
          <span className="timer-modal-device">{device.name}</span>
        </div>

        <div className="timer-custom-input-wrap">
          <Timer size={16} className="device-input-icon" />
          <input
            type="number"
            min={1}
            max={1440}
            className="device-input"
            placeholder="Своё время"
            value={customMinutes}
            onChange={(e) => setCustomMinutes(e.target.value)}
          />
        </div>

        <div className="timer-presets-grid">
          {PRESETS.map((preset) => {
            const active = !customMinutes.trim() && selectedMinutes === preset.minutes;
            return (
              <button
                key={preset.minutes}
                type="button"
                className={`timer-preset-btn ${active ? 'active' : ''}`}
                onClick={() => {
                  setCustomMinutes('');
                  setSelectedMinutes(preset.minutes);
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="device-connect-btn"
          disabled={saving}
          onClick={() => void handleSave()}
        >
          <Check size={16} />
          <span>{saving ? 'Сохранение...' : 'Сохранить'}</span>
        </button>

        {device.timerMinutes && (
          <button
            type="button"
            className="timer-back-btn"
            style={{ color: 'var(--danger)' }}
            onClick={onClear}
          >
            Отменить активный таймер
          </button>
        )}

        <button type="button" className="timer-back-btn" onClick={onClose}>
          <CornerDownLeft size={15} />
          <span>Вернуться назад</span>
        </button>
      </div>
    </div>
  );
}
