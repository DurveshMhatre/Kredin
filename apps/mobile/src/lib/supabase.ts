import * as SecureStore from 'expo-secure-store';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ensureWebCryptoPolyfill } from './webcrypto-polyfill';

// Ensure React Native / Hermes exposes crypto.getRandomValues + crypto.subtle.digest
// (backed by expo-crypto) before Supabase Auth initializes PKCE.
ensureWebCryptoPolyfill();

const CHUNK_SIZE = 1800;
const chunkMetaKey = (key: string) => `${key}.__cc_chunks`;
const chunkItemKey = (key: string, index: number) => `${key}.__cc_${index}`;

/**
 * Encrypted device storage adapter backed by expo-secure-store (Android Keystore).
 * Transparently chunks values larger than 1800 bytes so Android SecureStore never
 * hits its 2048-byte limit when storing full Supabase OAuth/JWT sessions.
 * Never uses unencrypted AsyncStorage for authentication tokens.
 */
const secureStoreAdapter = {
  async getItem(key: string): Promise<string | null> {
    const meta = await SecureStore.getItemAsync(chunkMetaKey(key));
    if (meta) {
      const count = Number.parseInt(meta, 10);
      if (Number.isFinite(count) && count > 0) {
        const parts: string[] = [];
        for (let i = 0; i < count; i += 1) {
          const part = await SecureStore.getItemAsync(chunkItemKey(key, i));
          if (part === null) {
            return null;
          }
          parts.push(part);
        }
        return parts.join('');
      }
    }
    return SecureStore.getItemAsync(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    // Clean up any previously stored chunk metadata before overwriting.
    await secureStoreAdapter.removeItem(key);
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const count = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < count; i += 1) {
      await SecureStore.setItemAsync(
        chunkItemKey(key, i),
        value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
      );
    }
    await SecureStore.setItemAsync(chunkMetaKey(key), String(count));
  },

  async removeItem(key: string): Promise<void> {
    const meta = await SecureStore.getItemAsync(chunkMetaKey(key));
    if (meta) {
      const count = Number.parseInt(meta, 10);
      if (Number.isFinite(count) && count > 0) {
        for (let i = 0; i < count; i += 1) {
          await SecureStore.deleteItemAsync(chunkItemKey(key, i));
        }
      }
      await SecureStore.deleteItemAsync(chunkMetaKey(key));
    }
    await SecureStore.deleteItemAsync(key);
  },
};

let cachedClient: SupabaseClient | null | undefined;

export function getSupabaseMobileClient(): SupabaseClient | null {
  if (cachedClient !== undefined) {
    return cachedClient;
  }

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    cachedClient = null;
    return null;
  }

  cachedClient = createClient(url, anonKey, {
    auth: {
      storage: secureStoreAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });

  return cachedClient;
}
