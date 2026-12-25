import type { MusicSourceProvider, UnifiedTrack } from '@/types/music';
import { fetchJson } from './httpClient';
import { generateArtworkPlaceholder } from '@/utils/format';

interface ITunesResultRaw {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  primaryGenreName?: string;
  releaseDate?: string;
  trackViewUrl?: string;
}

interface ITunesSearchResponse {
  resultCount?: number;
  results?: ITunesResultRaw[];
}

export function upgradeItunesArtwork(url?: string, size = 600): string {
  if (!url) return '';
  return url.replace(/\d+x\d+bb\./i, `${size}x${size}bb.`);
}

export function normalizeItunesTrack(raw: ITunesResultRaw): UnifiedTrack {
  const title = raw.trackName || 'Unknown Track';
  const artist = raw.artistName || 'Unknown Artist';
  const cover =
    upgradeItunesArtwork(raw.artworkUrl100 || raw.artworkUrl60, 600) ||
    generateArtworkPlaceholder(title, artist);
  const year = raw.releaseDate ? Number.parseInt(raw.releaseDate.slice(0, 4), 10) : undefined;

  return {
    id: `itunes:${raw.trackId}`,
    providerTrackId: String(raw.trackId || ''),
    title,
    artist,
    album: raw.collectionName || 'Single',
    duration: Math.round((raw.trackTimeMillis || 30_000) / 1000),
    coverUrl: cover,
    streamUrl: raw.previewUrl || '',
    source: 'itunes',
    qualityBadge: 'Preview',
    isPreview: true,
    genre: raw.primaryGenreName || 'Pop',
    year: Number.isFinite(year) ? year : undefined,
    externalUrl: raw.trackViewUrl,
  };
}

export class ITunesProvider implements MusicSourceProvider {
  readonly id = 'itunes' as const;
  readonly name = 'Apple / iTunes 目录';

  async getFeatured(regionOrGenre = 'Mandopop', limit = 20): Promise<UnifiedTrack[]> {
    const termMap: Record<string, { term: string; country: string }> = {
      Mandopop: { term: '周杰伦', country: 'HK' },
      华语: { term: '林俊杰', country: 'HK' },
      Pop: { term: 'Taylor Swift', country: 'US' },
      'J-Pop': { term: 'YOASOBI', country: 'JP' },
      'K-Pop': { term: 'NewJeans', country: 'US' },
      Jazz: { term: 'Bill Evans', country: 'US' },
      Classical: { term: 'Chopin', country: 'US' },
    };
    const preset = termMap[regionOrGenre] || { term: regionOrGenre, country: 'US' };
    try {
      const tracks = await this.search(preset.term, limit, preset.country);
      if (tracks.length > 0) return tracks;
    } catch {
      // Fallback to US store
    }
    return this.search(preset.term, limit, 'US');
  }

  async search(query: string, limit = 20, country = 'US'): Promise<UnifiedTrack[]> {
    const q = query.trim();
    if (!q) return [];
    const params = new URLSearchParams({
      term: q,
      entity: 'song',
      limit: String(limit),
      country,
    });
    const url = `https://itunes.apple.com/search?${params.toString()}`;
    const res = await fetchJson<ITunesSearchResponse>(url, { preferProxy: false, timeoutMs: 10_000 }, 120_000);
    return (res.results || [])
      .filter((r) => Boolean(r.trackId && r.previewUrl))
      .map(normalizeItunesTrack);
  }

  async checkHealth(): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = performance.now();
    try {
      const tracks = await this.search('Chopin', 1, 'US');
      return {
        ok: tracks.length > 0,
        latencyMs: Math.round(performance.now() - start),
        message: tracks.length > 0 ? '已连接 · 全球主流曲库元数据与试听就绪' : '接口响应为空',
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

export const itunesProvider = new ITunesProvider();
