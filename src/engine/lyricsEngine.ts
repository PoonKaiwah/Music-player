import type { LyricLine, LyricsResult, SourceConfigs, UnifiedTrack } from '@/types/music';
import { fetchJson } from '@/providers/httpClient';
import { customNeteaseProvider } from '@/providers/customApiProvider';

const TIME_TAG_RE = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;
const WORD_TAG_RE = /<(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?>([^<]*)/g;

function parseTimestamp(minStr: string, secStr: string, fracStr?: string): number {
  const mins = Number.parseInt(minStr, 10) || 0;
  const secs = Number.parseInt(secStr, 10) || 0;
  let ms = 0;
  if (fracStr) {
    ms = fracStr.length === 2 ? Number.parseInt(fracStr, 10) * 10 : Number.parseInt(fracStr.padEnd(3, '0'), 10);
  }
  return mins * 60 + secs + ms / 1000;
}

/**
 * Parses standard LRC and Enhanced LRC (`<mm:ss.xx>word`) into sorted LyricLine entries.
 * Optionally merges a secondary translation LRC by nearest timestamp alignment.
 */
export function parseLrc(lrcText: string, translationLrc?: string): LyricLine[] {
  if (!lrcText || !lrcText.trim()) return [];
  const parsed: LyricLine[] = [];

  for (const rawLine of lrcText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const times: number[] = [];
    TIME_TAG_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = TIME_TAG_RE.exec(line)) !== null) {
      times.push(parseTimestamp(match[1], match[2], match[3]));
    }
    if (times.length === 0) continue;

    const content = line.replace(TIME_TAG_RE, '').trim();
    if (!content) continue;

    // Parse optional word-level enhanced LRC timestamps
    const words: LyricLine['words'] = [];
    WORD_TAG_RE.lastIndex = 0;
    let wordMatch: RegExpExecArray | null;
    while ((wordMatch = WORD_TAG_RE.exec(content)) !== null) {
      const wTime = parseTimestamp(wordMatch[1], wordMatch[2], wordMatch[3]);
      words.push({ time: wTime, duration: 0.4, text: wordMatch[4] });
    }

    const cleanText = words.length > 0 ? words.map((w) => w.text).join('') : content;
    if (words.length > 1) {
      for (let i = 0; i < words.length - 1; i++) {
        words[i].duration = Math.max(0.1, words[i + 1].time - words[i].time);
      }
    }

    for (const time of times) {
      parsed.push({
        time,
        text: cleanText,
        words: words.length > 0 ? words : undefined,
      });
    }
  }

  parsed.sort((a, b) => a.time - b.time);

  // Merge translation lines if provided
  if (translationLrc && translationLrc.trim()) {
    const transLines = parseLrc(translationLrc);
    for (const line of parsed) {
      const nearest = transLines.find((t) => Math.abs(t.time - line.time) <= 0.6);
      if (nearest && nearest.text !== line.text) {
        line.translation = nearest.text;
      }
    }
  }

  return parsed;
}

export function findActiveLyricIndex(lines: LyricLine[], currentTime: number, offsetSeconds = 0): number {
  if (lines.length === 0) return -1;
  const adjusted = currentTime + offsetSeconds;
  let low = 0;
  let high = lines.length - 1;
  let ans = -1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].time <= adjusted) {
      ans = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return ans;
}

interface LrcLibRecord {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  duration?: number;
}

const lyricsMemoryCache = new Map<string, LyricsResult>();

export async function fetchLyricsForTrack(
  track: UnifiedTrack,
  configs: SourceConfigs,
): Promise<LyricsResult> {
  if (track.isLive) {
    return { synced: false, lines: [], source: 'none' };
  }

  const cacheKey = track.id;
  const cached = lyricsMemoryCache.get(cacheKey);
  if (cached) return cached;

  // 1. Local sidecar or embedded LRC
  if (track.localLrc) {
    const lines = parseLrc(track.localLrc);
    if (lines.length > 0) {
      const res: LyricsResult = { synced: true, lines, source: 'local' };
      lyricsMemoryCache.set(cacheKey, res);
      return res;
    }
  }

  // 2. Self-hosted Netease API lyrics (with translation)
  if (track.source === 'netease-custom' && track.providerTrackId && configs.neteaseCustom.enabled) {
    try {
      const nRes = await customNeteaseProvider.fetchLyrics(configs.neteaseCustom, track.providerTrackId);
      if (nRes.lrc) {
        const lines = parseLrc(nRes.lrc, nRes.tlyric);
        if (lines.length > 0) {
          const res: LyricsResult = { synced: true, lines, source: 'netease' };
          lyricsMemoryCache.set(cacheKey, res);
          return res;
        }
      }
    } catch {
      // Fallback to LRCLIB
    }
  }

  // 3. LRCLIB open synced lyrics database (exact signature -> fuzzy search)
  try {
    const cleanTitle = track.title.replace(/\s*\((?:feat\.|ft\.|Official|Remix|Live|Remastered)[^)]*\)/gi, '').trim();
    const params = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: track.artist,
    });
    if (track.duration > 35) {
      params.set('duration', String(Math.round(track.duration)));
    }

    let record: LrcLibRecord | null = null;
    try {
      record = await fetchJson<LrcLibRecord>(
        `https://lrclib.net/api/get?${params.toString()}`,
        { timeoutMs: 7_000 },
        300_000,
      );
    } catch {
      // Fuzzy search fallback
      const searchParams = new URLSearchParams({ q: `${cleanTitle} ${track.artist}` });
      const list = await fetchJson<LrcLibRecord[]>(
        `https://lrclib.net/api/search?${searchParams.toString()}`,
        { timeoutMs: 7_000 },
        300_000,
      );
      if (Array.isArray(list) && list.length > 0) {
        record = list.find((r) => Boolean(r.syncedLyrics)) || list[0];
      }
    }

    if (record?.syncedLyrics) {
      const lines = parseLrc(record.syncedLyrics);
      if (lines.length > 0) {
        const res: LyricsResult = { synced: true, lines, plainText: record.plainLyrics || undefined, source: 'lrclib' };
        lyricsMemoryCache.set(cacheKey, res);
        return res;
      }
    }

    if (record?.plainLyrics) {
      const lines = record.plainLyrics
        .split(/\r?\n/)
        .filter((s) => s.trim())
        .map((text, idx) => ({ time: idx * 4, text: text.trim() }));
      const res: LyricsResult = { synced: false, lines, plainText: record.plainLyrics, source: 'lrclib' };
      lyricsMemoryCache.set(cacheKey, res);
      return res;
    }
  } catch {
    // Graceful no-lyrics state
  }

  const empty: LyricsResult = { synced: false, lines: [], source: 'none' };
  lyricsMemoryCache.set(cacheKey, empty);
  return empty;
}
