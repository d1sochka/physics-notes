import { describe, expect, it } from 'vitest';
import { formatAuthError, parseConfirmationInput } from './authConfirmation';

describe('parseConfirmationInput', () => {
  it('parses 6-digit and spaced OTP codes', () => {
    expect(parseConfirmationInput('123456')).toEqual({ kind: 'otp', token: '123456' });
    expect(parseConfirmationInput(' 123 456 ')).toEqual({ kind: 'otp', token: '123456' });
  });

  it('parses session tokens from redirected URL hash', () => {
    const res = parseConfirmationInput(
      'http://localhost:3000/#access_token=abc&refresh_token=def&type=signup',
    );
    expect(res).toEqual({
      kind: 'sessionTokens',
      accessToken: 'abc',
      refreshToken: 'def',
    });
  });

  it('parses token_hash URL', () => {
    const res = parseConfirmationInput(
      'https://example.com/confirm?token_hash=th123&type=email',
    );
    expect(res).toEqual({
      kind: 'tokenHash',
      tokenHash: 'th123',
      type: 'email',
    });
  });

  it('parses Supabase verify URL', () => {
    const url = 'https://proj.supabase.co/auth/v1/verify?token=pkce_xyz&type=signup';
    expect(parseConfirmationInput(url)).toEqual({ kind: 'verifyUrl', url });
  });

  it('returns invalid for empty or unrecognized strings', () => {
    expect(parseConfirmationInput('')).toEqual({ kind: 'invalid' });
    expect(parseConfirmationInput('hello')).toEqual({ kind: 'invalid' });
  });
});

describe('formatAuthError', () => {
  it('translates common Supabase auth errors to Russian', () => {
    expect(formatAuthError(new Error('Email not confirmed'))).toContain('Почта ещё не подтверждена');
    expect(formatAuthError(new Error('email rate limit exceeded'))).toContain('лимит отправки писем');
    expect(formatAuthError(new Error('Invalid login credentials'))).toBe('Неверный email или пароль.');
  });
});
