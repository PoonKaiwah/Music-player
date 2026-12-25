import type { SourceConfigs, SourceType, UnifiedTrack } from '@/types/music';
import { audiusProvider } from './audiusProvider';
import { radioBrowserProvider } from './radioBrowserProvider';
import { itunesProvider } from './itunesProvider';
import { customNeteaseProvider, jamendoProvider } from './customApiProvider';
import { jellyfinProvider, subsonicProvider } from './subsonicProvider';

export interface AggregatedSearchResult {
  tracks: UnifiedTrack[];
  bySource: Partial<Record<SourceType, UnifiedTrack[]>>;
  errors: Partial<Record<SourceType, string>>;
}

export async function searchAllSources(
  query: string,
  configs: SourceConfigs,
  localTracks: UnifiedTrack[],
  filterSource?: SourceType | 'all',
): Promise<AggregatedSearchResult> {
  const q = query.trim();
  const bySource: Partial<Record<SourceType, UnifiedTrack[]>> = {};
  const errors: Partial<Record<SourceType, string>> = {};
  if (!q) return { tracks: [], bySource, errors };

  const shouldRun = (src: SourceType) => !filterSource || filterSource === 'all' || filterSource === src;

  // Instant local search
  if (shouldRun('local')) {
    const lower = q.toLowerCase();
    bySource.local = localTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(lower) ||
        t.artist.toLowerCase().includes(lower) ||
        t.album.toLowerCase().includes(lower),
    );
  }

  const tasks: Array<Promise<void>> = [];

  if (configs.audiusEnabled && shouldRun('audius')) {
    tasks.push(
      audiusProvider
        .search(q, 18)
        .then((res) => {
          bySource.audius = res;
        })
        .catch((err) => {
          errors.audius = err instanceof Error ? err.message : 'Audius 搜索失败';
        }),
    );
  }

  if (configs.itunesEnabled && shouldRun('itunes')) {
    tasks.push(
      itunesProvider
        .search(q, 18)
        .then((res) => {
          bySource.itunes = res;
        })
        .catch((err) => {
          errors.itunes = err instanceof Error ? err.message : 'Apple 目录搜索失败';
        }),
    );
  }

  if (configs.radioEnabled && shouldRun('radio')) {
    tasks.push(
      radioBrowserProvider
        .search(q, 10)
        .then((res) => {
          bySource.radio = res;
        })
        .catch((err) => {
          errors.radio = err instanceof Error ? err.message : '电台搜索失败';
        }),
    );
  }

  if (configs.neteaseCustom.enabled && configs.neteaseCustom.baseUrl && shouldRun('netease-custom')) {
    tasks.push(
      customNeteaseProvider
        .search(configs.neteaseCustom, q, 18)
        .then((res) => {
          bySource['netease-custom'] = res;
        })
        .catch((err) => {
          errors['netease-custom'] = err instanceof Error ? err.message : '网易云扩展搜索失败';
        }),
    );
  }

  if (configs.jamendo.enabled && configs.jamendo.clientId && shouldRun('jamendo')) {
    tasks.push(
      jamendoProvider
        .search(configs.jamendo, q, 16)
        .then((res) => {
          bySource.jamendo = res;
        })
        .catch((err) => {
          errors.jamendo = err instanceof Error ? err.message : 'Jamendo 搜索失败';
        }),
    );
  }

  if (configs.subsonic.enabled && configs.subsonic.serverUrl && shouldRun('subsonic')) {
    tasks.push(
      subsonicProvider
        .search(configs.subsonic, q, 16)
        .then((res) => {
          bySource.subsonic = res;
        })
        .catch((err) => {
          errors.subsonic = err instanceof Error ? err.message : 'Navidrome 搜索失败';
        }),
    );
  }

  if (configs.jellyfin.enabled && configs.jellyfin.serverUrl && shouldRun('jellyfin')) {
    tasks.push(
      jellyfinProvider
        .search(configs.jellyfin, q, 16)
        .then((res) => {
          bySource.jellyfin = res;
        })
        .catch((err) => {
          errors.jellyfin = err instanceof Error ? err.message : 'Jellyfin 搜索失败';
        }),
    );
  }

  await Promise.allSettled(tasks);

  // Merge in priority order: local -> self-hosted -> full-track online -> catalog previews -> radio
  const order: SourceType[] = [
    'local',
    'subsonic',
    'jellyfin',
    'netease-custom',
    'audius',
    'jamendo',
    'itunes',
    'radio',
  ];
  const tracks: UnifiedTrack[] = [];
  for (const src of order) {
    if (bySource[src]?.length) {
      tracks.push(...bySource[src]!);
    }
  }

  return { tracks, bySource, errors };
}

export async function resolveTrackStreamUrl(
  track: UnifiedTrack,
  configs: SourceConfigs,
): Promise<string> {
  if (track.streamUrl) return track.streamUrl;
  if (track.source === 'netease-custom' && track.providerTrackId) {
    return customNeteaseProvider.resolveStreamUrl(configs.neteaseCustom, track.providerTrackId);
  }
  return '';
}
