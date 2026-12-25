import type { CustomNeteaseConfig, JamendoConfig, UnifiedTrack } from '@/types/music';
import { fetchJson } from './httpClient';
import { generateArtworkPlaceholder } from '@/utils/format';

/**
 * Self-hosted NeteaseCloudMusicApi-compatible adapter.
 * Users who run an instance of Binaryify/NeteaseCloudMusicApi (e.g. http://localhost:3000)
 * can plug in their Base URL in Sources Settings to search and play full Chinese catalog tracks.
 */
interface NeteaseSongRaw {
  id: number;
  name?: string;
  dt?: number;
  duration?: number;
  ar?: Array<{ name?: string }>;
  artists?: Array<{ name?: string }>;
  al?: { name?: string; picUrl?: string };
  album?: { name?: string; picUrl?: string };
}

export class CustomNeteaseProvider {
  readonly id = 'netease-custom' as const;
  readonly name = '自建网易云 API';

  private trimBase(url: string): string {
    return url.trim().replace(/\/+$/, '');
  }

  async search(config: CustomNeteaseConfig, query: string, limit = 20): Promise<UnifiedTrack[]> {
    if (!config.enabled || !config.baseUrl.trim() || !query.trim()) return [];
    const base = this.trimBase(config.baseUrl);
    const data = await fetchJson<{
      result?: { songs?: NeteaseSongRaw[] };
    }>(`${base}/cloudsearch?keywords=${encodeURIComponent(query)}&limit=${limit}`, {
      preferProxy: true,
    });

    const songs = data.result?.songs || [];
    return songs.map((s) => {
      const title = s.name || '未知歌曲';
      const artists = (s.ar || s.artists || []).map((a) => a.name).filter(Boolean).join(' / ') || '未知艺人';
      const album = s.al?.name || s.album?.name || '未知专辑';
      const cover = s.al?.picUrl || s.album?.picUrl || generateArtworkPlaceholder(title, artists);
      return {
        id: `netease-custom:${s.id}`,
        providerTrackId: String(s.id),
        title,
        artist: artists,
        album,
        duration: Math.round((s.dt || s.duration || 0) / 1000),
        coverUrl: cover,
        streamUrl: '',
        source: 'netease-custom',
        qualityBadge: '320k',
      };
    });
  }

  async resolveStreamUrl(config: CustomNeteaseConfig, trackId: string): Promise<string> {
    const base = this.trimBase(config.baseUrl);
    const data = await fetchJson<{ data?: Array<{ url?: string }> }>(
      `${base}/song/url/v1?id=${encodeURIComponent(trackId)}&level=exhigh`,
      { preferProxy: true },
      30_000,
    );
    return data.data?.[0]?.url || '';
  }

  async fetchLyrics(config: CustomNeteaseConfig, trackId: string): Promise<{ lrc?: string; tlyric?: string }> {
    const base = this.trimBase(config.baseUrl);
    const data = await fetchJson<{ lrc?: { lyric?: string }; tlyric?: { lyric?: string } }>(
      `${base}/lyric?id=${encodeURIComponent(trackId)}`,
      { preferProxy: true },
      300_000,
    );
    return {
      lrc: data.lrc?.lyric,
      tlyric: data.tlyric?.lyric,
    };
  }

  async testConnection(config: CustomNeteaseConfig): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = performance.now();
    if (!config.baseUrl.trim()) {
      return { ok: false, latencyMs: 0, message: '未填写 API 地址' };
    }
    try {
      const base = this.trimBase(config.baseUrl);
      await fetchJson(`${base}/search/hot`, { preferProxy: true, timeoutMs: 8_000 }, 0);
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        message: '连接成功 · 自建网易云接口可用',
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        message: err instanceof Error ? err.message : '无法连接服务',
      };
    }
  }
}

/**
 * Jamendo Open Creative Commons Music Provider (600k+ legal full tracks with free client_id).
 */
interface JamendoTrackRaw {
  id: string;
  name?: string;
  artist_name?: string;
  album_name?: string;
  duration?: number;
  image?: string;
  album_image?: string;
  audio?: string;
  shareurl?: string;
}

export class JamendoProvider {
  readonly id = 'jamendo' as const;
  readonly name = 'Jamendo CC 曲库';

  async search(config: JamendoConfig, query: string, limit = 20): Promise<UnifiedTrack[]> {
    if (!config.enabled || !config.clientId.trim() || !query.trim()) return [];
    const params = new URLSearchParams({
      client_id: config.clientId.trim(),
      format: 'json',
      limit: String(limit),
      namesearch: query.trim(),
      audioformat: 'mp32',
    });
    const res = await fetchJson<{ results?: JamendoTrackRaw[] }>(
      `https://api.jamendo.com/v3.0/tracks/?${params.toString()}`,
      { timeoutMs: 10_000 },
      60_000,
    );
    return (res.results || [])
      .filter((t) => Boolean(t.audio))
      .map((t) => ({
        id: `jamendo:${t.id}`,
        providerTrackId: t.id,
        title: t.name || 'Untitled',
        artist: t.artist_name || 'Jamendo Artist',
        album: t.album_name || 'Jamendo CC',
        duration: Math.round(t.duration || 0),
        coverUrl: t.album_image || t.image || generateArtworkPlaceholder(t.name || 'J'),
        streamUrl: t.audio || '',
        source: 'jamendo',
        qualityBadge: '320k',
        externalUrl: t.shareurl,
      }));
  }

  async testConnection(config: JamendoConfig): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = performance.now();
    if (!config.clientId.trim()) {
      return { ok: false, latencyMs: 0, message: '未填写 Jamendo Client ID' };
    }
    try {
      const tracks = await this.search({ enabled: true, clientId: config.clientId }, 'piano', 1);
      return {
        ok: tracks.length > 0,
        latencyMs: Math.round(performance.now() - start),
        message: tracks.length > 0 ? '连接成功 · 60 万首 CC 完整曲目就绪' : 'Client ID 无效或无结果',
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

export const customNeteaseProvider = new CustomNeteaseProvider();
export const jamendoProvider = new JamendoProvider();
