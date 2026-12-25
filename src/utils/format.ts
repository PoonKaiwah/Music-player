import type { SourceType } from '@/types/music';

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatPlayCount(count?: number): string {
  if (!count || count <= 0) return '';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 10_000) return `${(count / 10_000).toFixed(1)}万`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}

export function getSourceLabel(source: SourceType): string {
  const map: Record<SourceType, string> = {
    audius: 'Audius',
    radio: '全球广播',
    itunes: 'Apple 目录',
    'netease-custom': '网易云扩展',
    jamendo: 'Jamendo',
    subsonic: 'Navidrome',
    jellyfin: 'Jellyfin',
    local: '本地曲库',
  };
  return map[source] || source;
}

export function generateArtworkPlaceholder(title: string, seed = ''): string {
  const palette = [
    ['#FF5E7E', '#FA243C'],
    ['#FF9F5A', '#FF5E62'],
    ['#5AC8FA', '#007AFF'],
    ['#34C759', '#00A878'],
    ['#FFCC00', '#FF9500'],
    ['#5856D6', '#2D7FF9'],
    ['#FF6B8B', '#D63447'],
    ['#30B0C7', '#1E7A8C'],
  ];
  const key = `${title}${seed}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  const [c1, c2] = palette[Math.abs(hash) % palette.length];
  const initial = (title.trim()[0] || '♪').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="240" cy="60" r="90" fill="rgba(255,255,255,0.14)"/><circle cx="60" cy="250" r="110" fill="rgba(0,0,0,0.08)"/><text x="150" y="176" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-weight="700" font-size="108" fill="rgba(255,255,255,0.92)">${escapeXml(initial)}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(str: string): string {
  return str.replace(/[<>&'"]/g, (ch) => {
    switch (ch) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case "'":
        return '&apos;';
      case '"':
        return '&quot;';
      default:
        return ch;
    }
  });
}

export function exportPlaylistAsM3U(name: string, tracks: Array<{ title: string; artist: string; duration: number; streamUrl: string }>): string {
  const lines = ['#EXTM3U', `#PLAYLIST:${name}`];
  for (const t of tracks) {
    lines.push(`#EXTINF:${Math.round(t.duration || 0)},${t.artist} - ${t.title}`);
    lines.push(t.streamUrl);
  }
  return lines.join('\n');
}
