import { describe, expect, it } from 'vitest';
import {
  deriveSubnetBroadcast,
  formatTimerLabel,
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
});
