import type { EmailOtpType } from '@supabase/supabase-js';

export type ParsedConfirmation =
  | { kind: 'otp'; token: string }
  | { kind: 'sessionTokens'; accessToken: string; refreshToken: string }
  | { kind: 'tokenHash'; tokenHash: string; type: EmailOtpType }
  | { kind: 'verifyUrl'; url: string }
  | { kind: 'invalid' };

/**
 * Parses a confirmation code (6-8 digits) or pasted confirmation/redirect URL from email.
 */
export function parseConfirmationInput(rawInput: string): ParsedConfirmation {
  const trimmed = rawInput.trim();
  if (!trimmed) return { kind: 'invalid' };

  // 6-8 digit numeric OTP code
  const digitsOnly = trimmed.replace(/\s+/g, '');
  if (/^\d{6,8}$/.test(digitsOnly)) {
    return { kind: 'otp', token: digitsOnly };
  }

  // URL (either Supabase /auth/v1/verify?... or redirected URL with #access_token=...)
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);

      const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      if (accessToken && refreshToken) {
        return { kind: 'sessionTokens', accessToken, refreshToken };
      }

      const tokenHash = parsed.searchParams.get('token_hash');
      const rawType = (parsed.searchParams.get('type') ?? 'signup') as EmailOtpType;
      if (tokenHash) {
        return { kind: 'tokenHash', tokenHash, type: rawType };
      }

      const token = parsed.searchParams.get('token');
      if (token && parsed.pathname.includes('/auth/v1/verify')) {
        return { kind: 'verifyUrl', url: trimmed };
      }
    } catch {
      return { kind: 'invalid' };
    }
  }

  return { kind: 'invalid' };
}

/**
 * Translates common Supabase Auth error messages into clear Russian text.
 */
export function formatAuthError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err ?? 'Ошибка авторизации');
  const lower = message.toLowerCase();

  if (lower.includes('email not confirmed')) {
    return 'Почта ещё не подтверждена. Введите код из письма или отправьте письмо повторно.';
  }
  if (lower.includes('rate limit') || lower.includes('429')) {
    return 'Превышен лимит отправки писем (на бесплатном тарифе Supabase — 2 письма в час). Подождите немного или используйте код из уже полученного письма.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Неверный email или пароль.';
  }
  if (lower.includes('token has expired') || lower.includes('otp_expired') || lower.includes('invalid')) {
    if (lower.includes('token') || lower.includes('otp')) {
      return 'Код недействителен или срок его действия истёк. Запросите новое письмо.';
    }
  }
  if (lower.includes('user already registered')) {
    return 'Этот email уже зарегистрирован. Перейдите во вкладку «Вход» или подтвердите почту.';
  }

  return message;
}
