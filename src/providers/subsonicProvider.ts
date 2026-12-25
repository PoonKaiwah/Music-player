import type { JellyfinConfig, SubsonicConfig, UnifiedTrack } from '@/types/music';
import { md5 } from '@/utils/md5';
import { fetchJson } from './httpClient';
import { generateArtworkPlaceholder } from '@/utils/format';

/**
 * Builds standard OpenSubsonic / Navidrome REST API v1.16.1 authenticated query params
 * using a random salt + `md5(password + salt)` token (never sending plaintext passwords).
 */
export function buildSubsonicAuthParams(
  config: Pick<SubsonicConfig, 'username' | 'password'>,
  saltOverride?: string,
): URLSearchParams {
  const salt = saltOverride || Math.random().toString(36).slice(2, 10);
  const token = md5(`${config.password}${salt}`);
  return new URLSearchParams({
    u: config.username,
    t: token,
    s: salt,
    v: '1.16.1',
    c: 'SonoraMusicPlayer',
    f: 'json',
  });
}

interface SubsonicSongRaw {
  id: string;
  title?: string;
  artist?: string;
  album?: string;
  duration?: number;
  coverArt?: string;
  bitRate?: number;
  suffix?: string;
  genre?: string;
  year?: number;
  playCount?: number;
}

interface SubsonicEnvelope<T> {
  'subsonic-response'?: {
    status: 'ok' | 'failed';
    error?: { code: number; message: string };
  } & T;
}

export class SubsonicProvider {
  readonly id = 'subsonic' as const;
  readonly name = 'Navidrome / Subsonic';

  private baseUrl(config: SubsonicConfig): string {
    return config.serverUrl.trim().replace(/\/+$/, '');
  }

  private buildUrl(config: SubsonicConfig, endpoint: string, extra?: Record<string, string>): string {
    const params = buildSubsonicAuthParams(config);
    if (extra) {
      for (const [k, v] of Object.entries(extra)) {
        params.set(k, v);
      }
    }
    return `${this.baseUrl(config)}/rest/${endpoint}.view?${params.toString()}`;
  }

  private normalizeSong(config: SubsonicConfig, s: SubsonicSongRaw): UnifiedTrack {
    const suffix = (s.suffix || '').toUpperCase();
    const isLossless = suffix === 'FLAC' || suffix === 'WAV' || suffix === 'ALAC';
    const coverUrl = s.coverArt
      ? this.buildUrl(config, 'getCoverArt', { id: s.coverArt, size: '600' })
      : generateArtworkPlaceholder(s.title || 'S', s.artist || '');

    return {
      id: `subsonic:${s.id}`,
      providerTrackId: s.id,
      title: s.title || 'Untitled',
      artist: s.artist || 'Unknown Artist',
      album: s.album || 'Unknown Album',
      duration: Math.round(s.duration || 0),
      coverUrl,
      streamUrl: this.buildUrl(config, 'stream', { id: s.id }),
      source: 'subsonic',
      qualityBadge: isLossless ? 'Lossless' : '320k',
      bitrate: s.bitRate,
      format: suffix || 'AUDIO',
      genre: s.genre,
      year: s.year,
      playCount: s.playCount,
    };
  }

  async testConnection(config: SubsonicConfig): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = performance.now();
    if (!config.serverUrl.trim() || !config.username.trim()) {
      return { ok: false, latencyMs: 0, message: '请填写服务器地址与用户名' };
    }
    try {
      const res = await fetchJson<SubsonicEnvelope<Record<string, unknown>>>(
        this.buildUrl(config, 'ping'),
        { preferProxy: true, timeoutMs: 8_000 },
        0,
      );
      const ok = res['subsonic-response']?.status === 'ok';
      return {
        ok,
        latencyMs: Math.round(performance.now() - start),
        message: ok
          ? '连接成功 · OpenSubsonic / Navidrome 已就绪'
          : res['subsonic-response']?.error?.message || '认证失败',
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        message: err instanceof Error ? err.message : '连接失败',
      };
    }
  }

  async getRandomSongs(config: SubsonicConfig, size = 30): Promise<UnifiedTrack[]> {
    if (!config.enabled || !config.serverUrl.trim()) return [];
    const res = await fetchJson<SubsonicEnvelope<{ randomSongs?: { song?: SubsonicSongRaw[] } }>>(
      this.buildUrl(config, 'getRandomSongs', { size: String(size) }),
      { preferProxy: true },
      60_000,
    );
    return (res['subsonic-response']?.randomSongs?.song || []).map((s) => this.normalizeSong(config, s));
  }

  async search(config: SubsonicConfig, query: string, limit = 20): Promise<UnifiedTrack[]> {
    if (!config.enabled || !config.serverUrl.trim() || !query.trim()) return [];
    const res = await fetchJson<SubsonicEnvelope<{ searchResult3?: { song?: SubsonicSongRaw[] } }>>(
      this.buildUrl(config, 'search3', {
        query: query.trim(),
        songCount: String(limit),
        albumCount: '0',
        artistCount: '0',
      }),
      { preferProxy: true },
      30_000,
    );
    return (res['subsonic-response']?.searchResult3?.song || []).map((s) => this.normalizeSong(config, s));
  }
}

interface JellyfinItemRaw {
  Id: string;
  Name?: string;
  Artists?: string[];
  AlbumArtist?: string;
  Album?: string;
  RunTimeTicks?: number;
  ProductionYear?: number;
  Genres?: string[];
  Container?: string;
}

export class JellyfinProvider {
  readonly id = 'jellyfin' as const;
  readonly name = 'Jellyfin 媒体库';

  private baseUrl(config: JellyfinConfig): string {
    return config.serverUrl.trim().replace(/\/+$/, '');
  }

  private normalizeItem(config: JellyfinConfig, item: JellyfinItemRaw): UnifiedTrack {
    const base = this.baseUrl(config);
    const title = item.Name || 'Untitled';
    const artist = item.Artists?.join(' / ') || item.AlbumArtist || 'Unknown Artist';
    const container = (item.Container || '').toUpperCase();
    const isLossless = container === 'FLAC' || container === 'WAV' || container === 'ALAC';
    return {
      id: `jellyfin:${item.Id}`,
      providerTrackId: item.Id,
      title,
      artist,
      album: item.Album || 'Jellyfin Library',
      duration: item.RunTimeTicks ? Math.round(item.RunTimeTicks / 10_000_000) : 0,
      coverUrl: `${base}/Items/${item.Id}/Images/Primary?maxWidth=600&api_key=${encodeURIComponent(config.apiKey)}`,
      streamUrl: `${base}/Audio/${item.Id}/universal?UserId=${encodeURIComponent(config.userId)}&api_key=${encodeURIComponent(config.apiKey)}&Container=mp3,flac,aac,ogg`,
      source: 'jellyfin',
      qualityBadge: isLossless ? 'Lossless' : '320k',
      format: container || 'AUDIO',
      year: item.ProductionYear,
      genre: item.Genres?.[0],
    };
  }

  async search(config: JellyfinConfig, query: string, limit = 20): Promise<UnifiedTrack[]> {
    if (!config.enabled || !config.serverUrl.trim() || !config.apiKey.trim()) return [];
    const base = this.baseUrl(config);
    const params = new URLSearchParams({
      searchTerm: query.trim(),
      IncludeItemTypes: 'Audio',
      Recursive: 'true',
      Limit: String(limit),
      api_key: config.apiKey.trim(),
    });
    const res = await fetchJson<{ Items?: JellyfinItemRaw[] }>(`${base}/Items?${params.toString()}`, {
      preferProxy: true,
    });
    return (res.Items || []).map((i) => this.normalizeItem(config, i));
  }

  async testConnection(config: JellyfinConfig): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = performance.now();
    if (!config.serverUrl.trim() || !config.apiKey.trim()) {
      return { ok: false, latencyMs: 0, message: '请填写 Jellyfin 地址与 API Key' };
    }
    try {
      const base = this.baseUrl(config);
      await fetchJson(`${base}/System/Info?api_key=${encodeURIComponent(config.apiKey.trim())}`, {
        preferProxy: true,
        timeoutMs: 8_000,
      }, 0);
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        message: '连接成功 · Jellyfin 媒体库就绪',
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

export const subsonicProvider = new SubsonicProvider();
export const jellyfinProvider = new JellyfinProvider();
