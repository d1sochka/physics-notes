import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseConfig } from '../types/notes';

const CONFIG_STORAGE_KEY = 'physics_notes_supabase_config';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseConfig(): SupabaseConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      if (parsed.url?.trim() && parsed.anonKey?.trim()) {
        return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (envUrl?.trim() && envKey?.trim()) {
    return { url: envUrl.trim(), anonKey: envKey.trim() };
  }

  return null;
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  const normalized: SupabaseConfig = {
    url: config.url.trim().replace(/\/+$/, ''),
    anonKey: config.anonKey.trim(),
  };
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(normalized));
  cachedClient = null;
  cachedKey = '';
}

export function clearSupabaseConfig(): void {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
  cachedClient = null;
  cachedKey = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config) return null;

  const cacheSignature = `${config.url}::${config.anonKey}`;
  if (cachedClient && cachedKey === cacheSignature) {
    return cachedClient;
  }

  cachedClient = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  cachedKey = cacheSignature;
  return cachedClient;
}
