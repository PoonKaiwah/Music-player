import type { MusicSourceProvider, UnifiedTrack } from '@/types/music';
import { fetchJson } from './httpClient';
import { generateArtworkPlaceholder } from '@/utils/format';

const AUDIUS_BASE = 'https://api.audius.co/v1';
const APP_NAME = 'SonoraMusicPlayer';

interface AudiusTrackRaw {
  id: string;
  title?: string;
  duration?: number;
  genre?: string;
  play_count?: number;
  release_date?: string;
  permalink?: string;
  artwork?: {
    '150x150'?: string;
    '480x480'?: string;
    '1000x1000'?: string;
  };
  user?: {
    name?: string;
    handle?: string;
  };
}

interface AudiusResponse<T> {
  data?: T;
}

export function normalizeAudiusTrack(raw: AudiusTrackRaw): UnifiedTrack {
  const title = raw.title || 'Untitled Track';
  const artist = raw.user?.name || raw.user?.handle || 'Independent Artist';
  const cover =
    raw.artwork?.['480x480'] ||
    raw.artwork?.['1000x1000'] ||
    raw.artwork?.['150x150'] ||
    generateArtworkPlaceholder(title, artist);
  const year = raw.release_date ? Number.parseInt(raw.release_date.slice(0, 4), 10) : undefined;

  return {
    id: `audius:${raw.id}`,
    providerTrackId: raw.id,
    title,
    artist,
    album: raw.genre ? `${raw.genre} · Audius` : 'Audius Singles',
    duration: Math.round(raw.duration || 0),
    coverUrl: cover,
    streamUrl: `${AUDIUS_BASE}/tracks/${encodeURIComponent(raw.id)}/stream?app_name=${APP_NAME}`,
    source: 'audius',
    qualityBadge: '320k',
    genre: raw.genre || 'Electronic',
    year: Number.isFinite(year) ? year : undefined,
    playCount: raw.play_count || 0,
    externalUrl: raw.permalink ? `https://audius.co${raw.permalink}` : undefined,
  };
}

export class AudiusProvider implements MusicSourceProvider {
  readonly id = 'audius' as const;
  readonly name = 'Audius 完整曲库';

  async getFeatured(genre?: string, limit = 24): Promise<UnifiedTrack[]> {
    const params = new URLSearchParams({
      app_name: APP_NAME,
      limit: String(limit),
      time: 'week',
    });
    if (genre && genre !== 'All' && genre !== '全部') {
      params.set('genre', genre);
    }

    const res = await fetchJson<AudiusResponse<AudiusTrackRaw[]>>(
      `${AUDIUS_BASE}/tracks/trending?${params.toString()}`,
      { timeoutMs: 12_000 },
      120_000,
    );
    return (res.data || []).filter((t) => Boolean(t?.id)).map(normalizeAudiusTrack);
  }

  async search(query: string, limit = 20): Promise<UnifiedTrack[]> {
    const q = query.trim();
    if (!q) return [];
    const params = new URLSearchParams({
      query: q,
      app_name: APP_NAME,
      limit: String(limit),
    });

    const res = await fetchJson<AudiusResponse<AudiusTrackRaw[]>>(
      `${AUDIUS_BASE}/tracks/search?${params.toString()}`,
      { timeoutMs: 12_000 },
      60_000,
    );
    return (res.data || []).filter((t) => Boolean(t?.id)).map(normalizeAudiusTrack);
  }

  async checkHealth(): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = performance.now();
    try {
      const tracks = await this.getFeatured(undefined, 1);
      const latencyMs = Math.round(performance.now() - start);
      return {
        ok: tracks.length > 0,
        latencyMs,
        message: tracks.length > 0 ? '已连接 · 320kbps 完整音轨就绪' : '接口响应为空',
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        message: err instanceof Error ? err.message : '连接失败',
      };
    }
  }
}

export const audiusProvider = new AudiusProvider();
