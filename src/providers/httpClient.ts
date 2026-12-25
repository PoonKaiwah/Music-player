/**
 * Unified HTTP client that works across Electron (CORS-free IPC net.fetch)
 * and Web preview mode (direct fetch with automatic fallback to Vite /api/proxy).
 */

export interface FetchJsonOptions {
  timeoutMs?: number;
  preferProxy?: boolean;
  headers?: Record<string, string>;
}

const responseCache = new Map<string, { expiresAt: number; data: unknown }>();

export async function fetchJson<T>(
  url: string,
  options: FetchJsonOptions = {},
  cacheTtlMs = 45_000,
): Promise<T> {
  const { timeoutMs = 10_000, preferProxy = false, headers } = options;

  if (cacheTtlMs > 0) {
    const cached = responseCache.get(url);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
  }

  let data: T;

  if (typeof window !== 'undefined' && window.sonoraDesktop?.proxyFetch) {
    const res = await window.sonoraDesktop.proxyFetch(url, headers);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    data = JSON.parse(res.body) as T;
  } else {
    const attemptFetch = async (targetUrl: string): Promise<T> => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(targetUrl, {
          headers,
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} for ${targetUrl}`);
        }
        return (await res.json()) as T;
      } finally {
        clearTimeout(timer);
      }
    };

    const proxyUrl = `/api/proxy?url=${encodeURIComponent(url)}`;
    if (preferProxy) {
      try {
        data = await attemptFetch(proxyUrl);
      } catch {
        data = await attemptFetch(url);
      }
    } else {
      try {
        data = await attemptFetch(url);
      } catch {
        data = await attemptFetch(proxyUrl);
      }
    }
  }

  if (cacheTtlMs > 0) {
    responseCache.set(url, { expiresAt: Date.now() + cacheTtlMs, data });
  }
  return data;
}

export function clearHttpCache(): void {
  responseCache.clear();
}
