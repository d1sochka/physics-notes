import { Capacitor, registerPlugin } from '@capacitor/core';
import type { DeviceAction } from '../types/devices';

export interface PingResult {
  online: boolean;
  latencyMs: number;
  protocol: 'TCP';
  error?: string;
}

export interface CommandResult {
  ok: boolean;
  statusCode: number;
  body?: string;
}

interface DeviceControlBridge {
  pingTcp(opts: { host: string; port: number; timeoutMs?: number }): Promise<PingResult>;
  sendWol(opts: {
    mac: string;
    broadcastIp?: string;
    targetIp?: string;
    port?: number;
  }): Promise<{ ok: boolean }>;
  sendCommand(opts: {
    host: string;
    port: number;
    action: DeviceAction;
    delaySeconds?: number;
  }): Promise<CommandResult>;
}

declare global {
  interface Window {
    physicsDesktop?: {
      platform: string;
      pingTcp?: DeviceControlBridge['pingTcp'];
      sendWol?: DeviceControlBridge['sendWol'];
      sendCommand?: DeviceControlBridge['sendCommand'];
    };
  }
}

const NativeDeviceControl = registerPlugin<DeviceControlBridge>('DeviceControl');

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

export function isValidIPv4(ip: string): boolean {
  return IPV4_REGEX.test(ip.trim());
}

export function isValidPort(port: number | string): boolean {
  const num = typeof port === 'number' ? port : Number(String(port).trim());
  return Number.isInteger(num) && num >= 1 && num <= 65535;
}

export function isValidMac(mac: string): boolean {
  const cleaned = mac.trim().replace(/[:\-.]/g, '');
  return /^[0-9a-fA-F]{12}$/.test(cleaned);
}

export function isPrivateIPv4(ip: string): boolean {
  const trimmed = ip.trim();
  if (!isValidIPv4(trimmed)) return false;
  const parts = trimmed.split('.').map(Number);
  if (parts[0] === 10 || parts[0] === 127) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  return false;
}

export function deriveSubnetBroadcast(ip: string): string {
  const trimmed = ip.trim();
  if (!isValidIPv4(trimmed)) return '255.255.255.255';
  const parts = trimmed.split('.');
  return `${parts[0]}.${parts[1]}.${parts[2]}.255`;
}

export function formatTimerLabel(minutes: number): string {
  if (minutes === 60) return '1 час';
  if (minutes === 120) return '2 часа';
  if (minutes === 180) return '3 часа';
  if (minutes >= 60 && minutes % 60 === 0) {
    const hrs = minutes / 60;
    return `${hrs} ч.`;
  }
  return `${minutes} минут`;
}

export async function pingDeviceTcp(
  host: string,
  port: number,
  timeoutMs = 2500,
): Promise<PingResult> {
  if (Capacitor.isNativePlatform()) {
    return NativeDeviceControl.pingTcp({ host, port, timeoutMs });
  }
  if (window.physicsDesktop?.pingTcp) {
    return window.physicsDesktop.pingTcp({ host, port, timeoutMs });
  }

  // Browser fallback
  const start = performance.now();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(`http://${host}:${port}/`, { mode: 'no-cors', signal: controller.signal });
    return {
      online: true,
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      protocol: 'TCP',
    };
  } catch (err) {
    return {
      online: false,
      latencyMs: 0,
      protocol: 'TCP',
      error: err instanceof Error ? err.message : 'Unreachable',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function sendWakeOnLan(
  mac: string,
  ip: string,
  wolPort = 9,
): Promise<{ ok: boolean }> {
  const targetIp = ip.trim();
  const broadcastIp = isPrivateIPv4(targetIp) ? deriveSubnetBroadcast(targetIp) : targetIp;
  if (Capacitor.isNativePlatform()) {
    return NativeDeviceControl.sendWol({ mac, broadcastIp, targetIp, port: wolPort });
  }
  if (window.physicsDesktop?.sendWol) {
    return window.physicsDesktop.sendWol({ mac, broadcastIp, targetIp, port: wolPort });
  }
  throw new Error('Wake-on-LAN доступен в приложении Android и Windows.');
}

export async function sendDeviceCommand(
  host: string,
  port: number,
  action: DeviceAction,
  delaySeconds = 0,
): Promise<CommandResult> {
  if (Capacitor.isNativePlatform()) {
    return NativeDeviceControl.sendCommand({ host, port, action, delaySeconds });
  }
  if (window.physicsDesktop?.sendCommand) {
    return window.physicsDesktop.sendCommand({ host, port, action, delaySeconds });
  }

  const res = await fetch(`http://${host}:${port}/api/command`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, delaySeconds }),
  });
  return { ok: res.ok, statusCode: res.status };
}
