import * as Crypto from 'expo-crypto';

/**
 * Minimal WebCrypto polyfill for React Native / Hermes using `expo-crypto`.
 * Enables Supabase Auth PKCE to use `S256` (SHA-256) code challenges instead of
 * falling back to `plain` and logging "WebCrypto API is not supported".
 */
export function ensureWebCryptoPolyfill(): void {
  const g = globalThis as unknown as {
    crypto?: {
      getRandomValues?: <T extends ArrayBufferView>(array: T) => T;
      subtle?: {
        digest?: (algorithm: string | { name?: string }, data: BufferSource) => Promise<ArrayBuffer>;
      };
    };
  };

  if (!g.crypto) {
    g.crypto = {};
  }

  if (typeof g.crypto.getRandomValues !== 'function') {
    g.crypto.getRandomValues = <T extends ArrayBufferView>(array: T): T => {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      const random = Crypto.getRandomBytes(bytes.byteLength);
      bytes.set(random);
      return array;
    };
  }

  if (!g.crypto.subtle) {
    g.crypto.subtle = {};
  }

  if (typeof g.crypto.subtle.digest !== 'function') {
    g.crypto.subtle.digest = async (
      algorithm: string | { name?: string },
      data: BufferSource,
    ): Promise<ArrayBuffer> => {
      const rawName = typeof algorithm === 'string' ? algorithm : algorithm?.name ?? '';
      const normalized = rawName.toUpperCase();

      let digestAlg: Crypto.CryptoDigestAlgorithm;
      switch (normalized) {
        case 'SHA-1':
          digestAlg = Crypto.CryptoDigestAlgorithm.SHA1;
          break;
        case 'SHA-256':
          digestAlg = Crypto.CryptoDigestAlgorithm.SHA256;
          break;
        case 'SHA-384':
          digestAlg = Crypto.CryptoDigestAlgorithm.SHA384;
          break;
        case 'SHA-512':
          digestAlg = Crypto.CryptoDigestAlgorithm.SHA512;
          break;
        default:
          throw new Error(`Unsupported digest algorithm: ${rawName}`);
      }

      const bytes = ArrayBuffer.isView(data)
        ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
        : new Uint8Array(data);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      return Crypto.digest(digestAlg, copy);
    };
  }
}
