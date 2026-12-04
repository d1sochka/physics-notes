import { describe, expect, it } from 'vitest';
import {
  buildSignedAgentPayload,
  computeAgentSignature,
  deriveSubnetBroadcast,
  formatTimerLabel,
  formatUptimeSeconds,
  isPrivateIPv4,
  isValidIPv4,
  isValidMac,
  isValidPort,
} from './deviceControl';

describe('deviceControl validation & formatting', () => {
  it('validates IPv4 addresses and ports', () => {
    expect(isValidIPv4('192.168.10.60')).toBe(true);
    expect(isValidIPv4('255.255.255.0')).toBe(true);
    expect(isValidIPv4('999.168.1.1')).toBe(false);
    expect(isValidIPv4('localhost')).toBe(false);

    expect(isValidPort('51820')).toBe(true);
    expect(isValidPort(9)).toBe(true);
    expect(isValidPort('0')).toBe(false);
    expect(isValidPort('70000')).toBe(false);
  });

  it('validates MAC addresses and derives subnet broadcast IP', () => {
    expect(isValidMac('AA:BB:CC:DD:EE:FF')).toBe(true);
    expect(isValidMac('aa-bb-cc-dd-ee-ff')).toBe(true);
    expect(isValidMac('AABBCCDDEEFF')).toBe(true);
    expect(isValidMac('12:34')).toBe(false);

    expect(deriveSubnetBroadcast('192.168.10.60')).toBe('192.168.10.255');
  });

  it('formats timer labels cleanly in Russian', () => {
    expect(formatTimerLabel(30)).toBe('30 минут');
    expect(formatTimerLabel(60)).toBe('1 час');
    expect(formatTimerLabel(120)).toBe('2 часа');
    expect(formatTimerLabel(180)).toBe('3 часа');
  });

  it('detects private IPv4, formats uptime, and builds HMAC-signed agent payloads', async () => {
    expect(isPrivateIPv4('192.168.10.60')).toBe(true);
    expect(isPrivateIPv4('10.0.0.5')).toBe(true);
    expect(isPrivateIPv4('85.113.10.20')).toBe(false);

    expect(formatUptimeSeconds(9960)).toBe('2ч. 46м.');
    expect(formatUptimeSeconds(120)).toBe('2м.');

    const sig = await computeAgentSignature('test_secret_123456', 'status', 1700000000, 'abcd1234');
    expect(sig).toMatch(/^[0-9a-f]{64}$/);

    const body = JSON.parse(await buildSignedAgentPayload('test_secret_123456', 'restart'));
    expect(body.cmd).toBe('reboot');
    expect(typeof body.ts).toBe('number');
    expect(typeof body.nonce).toBe('string');
    expect(body.sig).toMatch(/^[0-9a-f]{64}$/);

    const timerBody = JSON.parse(
      await buildSignedAgentPayload('test_secret_123456', 'timer', 1800),
    );
    expect(timerBody.cmd).toBe('schedule_shutdown');
    expect(timerBody.delay_sec).toBe(1800);
  });
});
