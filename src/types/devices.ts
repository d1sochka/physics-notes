export type DeviceProtocol = 'TCP' | 'HTTP' | 'WOL';

export type DeviceAction = 'shutdown' | 'sleep' | 'restart' | 'lock' | 'timer';

export interface ManagedDevice {
  id: string;
  name: string;
  ip: string;
  port: number;
  mac: string;
  wolPort: number;
  secret?: string;
  online: boolean;
  latencyMs: number | null;
  uptimeText: string | null;
  protocol: DeviceProtocol;
  timerMinutes: number | null;
  timerEndsAt: string | null;
  lastCheckedAt: string | null;
}

export interface DeviceEventLog {
  id: string;
  deviceId: string;
  message: string;
  timestamp: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
}
