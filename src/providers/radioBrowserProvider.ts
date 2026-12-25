import type { MusicSourceProvider, UnifiedTrack } from '@/types/music';
import { fetchJson } from './httpClient';
import { generateArtworkPlaceholder } from '@/utils/format';

const RADIO_MIRRORS = [
  'https://de1.api.radio-browser.info/json',
  'https://at1.api.radio-browser.info/json',
  'https://nl1.api.radio-browser.info/json',
];

interface RadioStationRaw {
  stationuuid: string;
  name?: string;
  url_resolved?: string;
  url?: string;
  favicon?: string;
  tags?: string;
  country?: string;
  language?: string;
  codec?: string;
  bitrate?: number;
  votes?: number;
  clickcount?: number;
  lastcheckok?: number;
}

export function normalizeRadioStation(raw: RadioStationRaw): UnifiedTrack {
  const title = (raw.name || 'Live Radio').trim();
  const tags = (raw.tags || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
  const artist = [raw.country, tags[0]].filter(Boolean).join(' · ') || 'Global Radio';
  const streamUrl = raw.url_resolved || raw.url || '';
  const coverUrl =
    raw.favicon && /^https?:\/\//i.test(raw.favicon)
      ? raw.favicon
      : generateArtworkPlaceholder(title, raw.country || 'radio');

  return {
    id: `radio:${raw.stationuuid}`,
    providerTrackId: raw.stationuuid,
    title,
    artist,
    album: tags.length > 0 ? tags.join(' / ') : '全球在线广播',
    duration: 0,
    coverUrl,
    streamUrl,
    source: 'radio',
    qualityBadge: 'Live',
    isLive: true,
    genre: tags[0] || 'Radio',
    bitrate: raw.bitrate || 128,
    format: raw.codec || 'MP3',
    playCount: raw.clickcount || raw.votes || 0,
  };
}

async function fetchRadioWithFallback<T>(pathWithQuery: string): Promise<T> {
  let lastErr: unknown;
  for (const base of RADIO_MIRRORS) {
    try {
      return await fetchJson<T>(`${base}${pathWithQuery}`, { timeoutMs: 8_000 }, 120_000);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('All Radio Browser mirrors failed');
}

export class RadioBrowserProvider implements MusicSourceProvider {
  readonly id = 'radio' as const;
  readonly name = '全球音乐广播';

  async getFeatured(tag?: string, limit = 24): Promise<UnifiedTrack[]> {
    const cleanTag = tag && tag !== 'All' && tag !== '全部' ? tag.toLowerCase() : '';
    const query = cleanTag
      ? `/stations/bytag/${encodeURIComponent(cleanTag)}?limit=${limit}&order=clickcount&reverse=true&hidebroken=true`
      : `/stations/topclick/${limit}?hidebroken=true`;

    const stations = await fetchRadioWithFallback<RadioStationRaw[]>(query);
    return stations
      .filter((s) => Boolean(s.url_resolved || s.url) && s.lastcheckok !== 0)
      .filter((s) => (s.url_resolved || s.url || '').startsWith('https://'))
      .map(normalizeRadioStation);
  }

  async search(query: string, limit = 16): Promise<UnifiedTrack[]> {
    const q = query.trim();
    if (!q) return [];
    const stations = await fetchRadioWithFallback<RadioStationRaw[]>(
      `/stations/search?name=${encodeURIComponent(q)}&limit=${limit}&order=clickcount&reverse=true&hidebroken=true`,
    );
    return stations
      .filter((s) => Boolean(s.url_resolved || s.url) && (s.url_resolved || s.url || '').startsWith('https://'))
      .map(normalizeRadioStation);
  }

  async checkHealth(): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = performance.now();
    try {
      const stations = await this.getFeatured(undefined, 3);
      return {
        ok: stations.length > 0,
        latencyMs: Math.round(performance.now() - start),
        message: stations.length > 0 ? '已连接 · 全球 HTTPS 电台直播流就绪' : '未返回可用电台',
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

export const radioBrowserProvider = new RadioBrowserProvider();
