import { useCallback, useEffect, useState } from 'react';
import {
  formatTimerLabel,
  formatUptimeSeconds,
  isValidIPv4,
  isValidMac,
  isValidPort,
  pingDeviceTcp,
  queryAgentStatus,
  sendDeviceCommand,
  sendWakeOnLan,
} from '../services/deviceControl';
import type { DeviceAction, DeviceEventLog, ManagedDevice } from '../types/devices';
import { generateId } from '../utils/notes';

const DEVICES_KEY = 'physics_notes_devices';
const LOGS_KEY = 'physics_notes_device_logs';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function nowTimeStr(): string {
  return new Date().toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function useDevicesStore() {
  const [devices, setDevices] = useState<ManagedDevice[]>(() =>
    readJson<ManagedDevice[]>(DEVICES_KEY, []),
  );
  const [logs, setLogs] = useState<DeviceEventLog[]>(() =>
    readJson<DeviceEventLog[]>(LOGS_KEY, []),
  );

  useEffect(() => {
    localStorage.setItem(DEVICES_KEY, JSON.stringify(devices));
  }, [devices]);

  useEffect(() => {
    localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
  }, [logs]);

  const appendLog = useCallback(
    (deviceId: string, message: string, tone: DeviceEventLog['tone'] = 'neutral') => {
      const entry: DeviceEventLog = {
        id: generateId(),
        deviceId,
        message,
        timestamp: nowTimeStr(),
        tone,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 30));
    },
    [],
  );

  const pingAndUpdate = useCallback(
    async (device: ManagedDevice) => {
      const res = await pingDeviceTcp(device.ip, device.port);
      const now = new Date().toISOString();

      let uptimeText = device.uptimeText;
      let resolvedName = device.name;
      if (res.online && device.secret?.trim()) {
        const status = await queryAgentStatus(device.ip, device.port, device.secret).catch(
          () => null,
        );
        if (status?.ok) {
          if (typeof status.uptimeSec === 'number') {
            uptimeText = formatUptimeSeconds(status.uptimeSec);
          }
          if (status.pcName && (device.name === 'HOME-PC' || device.name.startsWith('PC-'))) {
            resolvedName = status.pcName;
          }
        }
      }

      setDevices((prev) =>
        prev.map((d) =>
          d.id === device.id
            ? {
                ...d,
                name: resolvedName,
                online: res.online,
                latencyMs: res.online ? res.latencyMs : null,
                uptimeText: res.online ? uptimeText : null,
                protocol: res.protocol,
                lastCheckedAt: now,
              }
            : d,
        ),
      );

      if (res.online) {
        appendLog(device.id, `Статус: ПК в сети (TCP, ${res.latencyMs} мс.)`, 'success');
      } else {
        appendLog(device.id, `Статус: нет ответа (${device.ip}:${device.port})`, 'danger');
      }
      return res;
    },
    [appendLog],
  );

  const connectDevice = useCallback(
    async (ipInput: string, portInput: string): Promise<ManagedDevice> => {
      const ip = ipInput.trim();
      const port = Number(portInput.trim() || '51820');

      if (!isValidIPv4(ip)) {
        throw new Error('Введите корректный IPv4 адрес (например, 192.168.10.60).');
      }
      if (!isValidPort(port)) {
        throw new Error('Укажите корректный порт от 1 до 65535.');
      }

      const existing = devices.find((d) => d.ip === ip && d.port === port);
      if (existing) {
        await pingAndUpdate(existing);
        return existing;
      }

      const lastOctet = ip.split('.')[3] || 'PC';
      const newDevice: ManagedDevice = {
        id: generateId(),
        name: devices.length === 0 ? 'HOME-PC' : `PC-${lastOctet}`,
        ip,
        port,
        mac: '',
        wolPort: 9,
        online: false,
        latencyMs: null,
        uptimeText: null,
        protocol: 'TCP',
        timerMinutes: null,
        timerEndsAt: null,
        lastCheckedAt: null,
      };

      setDevices((prev) => [newDevice, ...prev]);
      const res = await pingDeviceTcp(ip, port);
      const checked: ManagedDevice = {
        ...newDevice,
        online: res.online,
        latencyMs: res.online ? res.latencyMs : null,
        lastCheckedAt: new Date().toISOString(),
      };
      setDevices((prev) => prev.map((d) => (d.id === newDevice.id ? checked : d)));

      if (res.online) {
        appendLog(newDevice.id, `Статус: ПК в сети (TCP, ${res.latencyMs} мс.)`, 'success');
      } else {
        appendLog(newDevice.id, `Устройство ${ip}:${port} добавлено (оффлайн)`, 'warning');
      }
      return checked;
    },
    [devices, pingAndUpdate, appendLog],
  );

  const updateDevice = useCallback(
    (
      id: string,
      patch: Partial<Pick<ManagedDevice, 'name' | 'ip' | 'port' | 'mac' | 'wolPort' | 'secret'>>,
    ) => {
      setDevices((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    },
    [],
  );

  const removeDevice = useCallback((id: string) => {
    setDevices((prev) => prev.filter((d) => d.id !== id));
    setLogs((prev) => prev.filter((l) => l.deviceId !== id));
  }, []);

  const powerOnDevice = useCallback(
    async (device: ManagedDevice) => {
      if (!isValidMac(device.mac)) {
        appendLog(
          device.id,
          `Wake-on-LAN: укажите MAC-адрес в настройках ${device.name}`,
          'warning',
        );
        throw new Error('Для включения по Wake-on-LAN укажите MAC-адрес в настройках устройства.');
      }

      await sendWakeOnLan(device.mac, device.ip, device.wolPort || 9);
      appendLog(device.id, `Wake-on-LAN: пакет отправлен на ${device.mac}`, 'success');
    },
    [appendLog],
  );

  const sendAction = useCallback(
    async (device: ManagedDevice, action: DeviceAction, delayMinutes?: number) => {
      const labels: Record<DeviceAction, string> = {
        shutdown: 'Выключение',
        sleep: 'Сон',
        restart: 'Рестарт',
        lock: 'Блокировка',
        timer: `Таймер (${delayMinutes ?? 0} мин.)`,
      };

      try {
        const delaySeconds = delayMinutes ? delayMinutes * 60 : 0;
        const res = await sendDeviceCommand(
          device.ip,
          device.port,
          action,
          delaySeconds,
          device.secret || '',
        );
        if (res.ok) {
          appendLog(device.id, `Команда: ${labels[action]} отправлена`, 'success');
        } else if (res.statusCode === 400 || res.statusCode === 401) {
          const authMsg = 'Ошибка авторизации агента: проверьте секретный ключ в настройках устройства.';
          appendLog(device.id, authMsg, 'danger');
          throw new Error(authMsg);
        } else {
          appendLog(
            device.id,
            `Ошибка команды ${labels[action]} (код ${res.statusCode})`,
            'danger',
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Нет связи с агентом ПК';
        appendLog(device.id, `Команда ${labels[action]}: ${msg}`, 'danger');
        throw err;
      }
    },
    [appendLog],
  );

  const saveShutdownTimer = useCallback(
    async (device: ManagedDevice, minutes: number) => {
      const endsAt = new Date(Date.now() + minutes * 60_000).toISOString();
      setDevices((prev) =>
        prev.map((d) =>
          d.id === device.id ? { ...d, timerMinutes: minutes, timerEndsAt: endsAt } : d,
        ),
      );
      appendLog(
        device.id,
        `Таймер выключения: ${formatTimerLabel(minutes)}`,
        'warning',
      );
      // Try sending timer command to PC agent if reachable
      await sendDeviceCommand(
        device.ip,
        device.port,
        'timer',
        minutes * 60,
        device.secret || '',
      ).catch(() => {});
    },
    [appendLog],
  );

  const clearShutdownTimer = useCallback(
    (device: ManagedDevice) => {
      setDevices((prev) =>
        prev.map((d) =>
          d.id === device.id ? { ...d, timerMinutes: null, timerEndsAt: null } : d,
        ),
      );
      appendLog(device.id, 'Таймер выключения отменён', 'neutral');
      void sendDeviceCommand(device.ip, device.port, 'timer', 0, device.secret || '').catch(
        () => {},
      );
    },
    [appendLog],
  );

  return {
    devices,
    logs,
    connectDevice,
    pingAndUpdate,
    updateDevice,
    removeDevice,
    powerOnDevice,
    sendAction,
    saveShutdownTimer,
    clearShutdownTimer,
  };
}
