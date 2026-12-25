import React, { useEffect, useState } from 'react';
import { Play, Shuffle } from 'lucide-react';
import type { UnifiedTrack } from '@/types/music';
import { audiusProvider } from '@/providers/audiusProvider';
import { itunesProvider } from '@/providers/itunesProvider';
import { usePlayerStore } from '@/store/playerStore';
import { TrackList } from '@/components/TrackList';

const AUDIUS_GENRES = [
  { id: 'All', label: '全部热门' },
  { id: 'Electronic', label: '电子 Electronic' },
  { id: 'Pop', label: '流行 Pop' },
  { id: 'Hip-Hop/Rap', label: '说唱 Hip-Hop' },
  { id: 'Lo-Fi', label: 'Lo-Fi 轻音乐' },
  { id: 'Rock', label: '摇滚 Rock' },
  { id: 'Ambient', label: '氛围 Ambient' },
  { id: 'Jazz', label: '爵士 Jazz' },
];

const CATALOG_REGIONS = [
  { id: 'Mandopop', label: '华语流行' },
  { id: 'Pop', label: '欧美热歌' },
  { id: 'J-Pop', label: '日语 J-Pop' },
  { id: 'K-Pop', label: '韩语 K-Pop' },
  { id: 'Jazz', label: '爵士精选' },
  { id: 'Classical', label: '古典大师' },
];

export const BrowsePage: React.FC = () => {
  const [board, setBoard] = useState<'audius' | 'itunes'>('audius');
  const [genre, setGenre] = useState('All');
  const [tracks, setTracks] = useState<UnifiedTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const playTrack = usePlayerStore((s) => s.playTrack);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const shuffle = usePlayerStore((s) => s.shuffle);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    const run = async () => {
      try {
        const list =
          board === 'audius'
            ? await audiusProvider.getFeatured(genre, 30)
            : await itunesProvider.getFeatured(genre, 25);
        if (alive) setTracks(list);
      } catch (err) {
        if (alive) {
          setError(err instanceof Error ? err.message : '加载榜单失败');
          setTracks([]);
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    void run();
    return () => {
      alive = false;
    };
  }, [board, genre]);

  const switchBoard = (next: 'audius' | 'itunes') => {
    setBoard(next);
    setGenre(next === 'audius' ? 'All' : 'Mandopop');
  };

  const genres = board === 'audius' ? AUDIUS_GENRES : CATALOG_REGIONS;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">浏览与榜单</h1>
          <p className="page-subtitle">
            {board === 'audius'
              ? 'Audius 开放流媒体 · 320kbps 完整曲目免密钥直接畅听'
              : 'Apple / iTunes 全球曲库目录 · 高清封面、主流艺人检索与 30 秒试听'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="primary-btn"
            disabled={tracks.length === 0}
            onClick={() => tracks[0] && void playTrack(tracks[0], tracks)}
          >
            <Play size={15} fill="currentColor" />
            <span>播放全部</span>
          </button>
          <button
            className="secondary-btn"
            disabled={tracks.length === 0}
            onClick={() => {
              if (!shuffle) toggleShuffle();
              const pick = tracks[Math.floor(Math.random() * tracks.length)];
              if (pick) void playTrack(pick, tracks);
            }}
          >
            <Shuffle size={15} />
            <span>随机播放</span>
          </button>
        </div>
      </div>

      {/* Board Switcher */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <button
          id="tab-board-audius"
          className={`secondary-btn ${board === 'audius' ? 'active' : ''}`}
          style={
            board === 'audius'
              ? { background: 'var(--accent-soft)', color: 'var(--accent)', borderColor: 'transparent', fontWeight: 600 }
              : undefined
          }
          onClick={() => switchBoard('audius')}
        >
          Audius 完整曲目热榜 (320k)
        </button>
        <button
          id="tab-board-itunes"
          className={`secondary-btn ${board === 'itunes' ? 'active' : ''}`}
          style={
            board === 'itunes'
              ? { background: 'var(--accent-soft)', color: 'var(--accent)', borderColor: 'transparent', fontWeight: 600 }
              : undefined
          }
          onClick={() => switchBoard('itunes')}
        >
          Apple 全球与华语曲库榜
        </button>
      </div>

      {/* Genre Pills */}
      <div className="pill-row">
        {genres.map((g) => (
          <button
            key={g.id}
            className={`pill-btn ${genre === g.id ? 'active' : ''}`}
            onClick={() => setGenre(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="settings-card" style={{ color: 'var(--accent)', fontSize: 13.5 }}>
          加载失败：{error}
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 52 }} />
          ))}
        </div>
      ) : (
        <TrackList tracks={tracks} emptyMessage="当前分类暂无曲目，请尝试切换其他流派" />
      )}
    </div>
  );
};
