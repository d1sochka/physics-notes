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
    action: DeviceAction | 'status';
    delaySeconds?: number;
    bodyJson?: string;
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

export function formatUptimeSeconds(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  if (hrs > 0) return `${hrs}ч. ${mins}м.`;
  return `${mins}м.`;
}

function generateNonce(): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function computeAgentSignature(
  secret: string,
  cmd: string,
  ts: number,
  nonce: string,
  delaySec?: number,
): Promise<string> {
  const base = delaySec !== undefined ? `${cmd}|${ts}|${nonce}|${delaySec}` : `${cmd}|${ts}|${nonce}`;
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(base));
  return Array.from(new Uint8Array(sigBuf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function mapActionToAgentCmd(
  action: DeviceAction | 'status',
  delaySeconds = 0,
): { cmd: string; delaySec?: number } {
  switch (action) {
    case 'status':
      return { cmd: 'status' };
    case 'shutdown':
      return { cmd: 'shutdown' };
    case 'restart':
      return { cmd: 'reboot' };
    case 'sleep':
      return { cmd: 'sleep' };
    case 'lock':
      return { cmd: 'lock' };
    case 'timer':
      return delaySeconds > 0
        ? { cmd: 'schedule_shutdown', delaySec: Math.max(10, Math.floor(delaySeconds)) }
        : { cmd: 'cancel_shutdown' };
  }
}

export async function buildSignedAgentPayload(
  secret: string,
  action: DeviceAction | 'status',
  delaySeconds = 0,
): Promise<string> {
  const { cmd, delaySec } = mapActionToAgentCmd(action, delaySeconds);
  const ts = Math.floor(Date.now() / 1000);
  const nonce = generateNonce();
  const sig = await computeAgentSignature(secret, cmd, ts, nonce, delaySec);
  const payload: Record<string, unknown> = { cmd, ts, nonce, sig };
  if (delaySec !== undefined) {
    payload.delay_sec = delaySec;
  }
  return JSON.stringify(payload);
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
  action: DeviceAction | 'status',
  delaySeconds = 0,
  secret = '',
): Promise<CommandResult> {
  const trimmedSecret = secret.trim();
  const bodyJson = trimmedSecret
    ? await buildSignedAgentPayload(trimmedSecret, action, delaySeconds)
    : '';

  if (Capacitor.isNativePlatform()) {
    return NativeDeviceControl.sendCommand({ host, port, action, delaySeconds, bodyJson });
  }
  if (window.physicsDesktop?.sendCommand) {
    return window.physicsDesktop.sendCommand({ host, port, action, delaySeconds, bodyJson });
  }

  const res = await fetch(`http://${host}:${port}/api/command`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bodyJson || JSON.stringify({ action, delaySeconds }),
  });
  const body = await res.text().catch(() => '');
  return { ok: res.ok, statusCode: res.status, body };
}

export interface AgentStatusResponse {
  ok: boolean;
  pcName?: string;
  uptimeSec?: number;
  shutdownInSec?: number | null;
}

export async function queryAgentStatus(
  host: string,
  port: number,
  secret: string,
): Promise<AgentStatusResponse> {
  if (!secret.trim()) return { ok: false };
  const res = await sendDeviceCommand(host, port, 'status', 0, secret);
  if (!res.ok || !res.body) return { ok: false };
  try {
    const parsed = JSON.parse(res.body) as {
      ok?: boolean;
      pc_name?: string;
      uptime_sec?: number;
      shutdown_in_sec?: number | null;
    };
    return {
      ok: Boolean(parsed.ok),
      pcName: parsed.pc_name,
      uptimeSec: typeof parsed.uptime_sec === 'number' ? parsed.uptime_sec : undefined,
      shutdownInSec:
        typeof parsed.shutdown_in_sec === 'number' ? parsed.shutdown_in_sec : null,
    };
  } catch {
    return { ok: false };
  }
}
