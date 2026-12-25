import React, { useEffect, useState } from 'react';
import { ChevronRight, Play, RefreshCw } from 'lucide-react';
import type { UnifiedTrack } from '@/types/music';
import { audiusProvider } from '@/providers/audiusProvider';
import { itunesProvider } from '@/providers/itunesProvider';
import { radioBrowserProvider } from '@/providers/radioBrowserProvider';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';
import { MediaCard } from '@/components/MediaCard';
import { ArtworkImg } from '@/components/ArtworkImg';
import type { NavRoute } from '@/components/Sidebar';

interface ListenNowPageProps {
  onNavigate: (route: NavRoute) => void;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 6) return '夜深了，听点安静的音乐';
  if (h < 12) return '早上好 · 开启今日好声音';
  if (h < 18) return '下午好 · 沉浸片刻旋律';
  return '晚上好 · 放松身心听首歌';
}

export const ListenNowPage: React.FC<ListenNowPageProps> = ({ onNavigate }) => {
  const [audiusTracks, setAudiusTracks] = useState<UnifiedTrack[]>([]);
  const [catalogTracks, setCatalogTracks] = useState<UnifiedTrack[]>([]);
  const [radioStations, setRadioStations] = useState<UnifiedTrack[]>([]);
  const [loading, setLoading] = useState(true);

  const playTrack = usePlayerStore((s) => s.playTrack);
  const recentlyPlayed = useLibraryStore((s) => s.recentlyPlayed);
  const sources = useSettingsStore((s) => s.sources);

  const loadFeed = async () => {
    setLoading(true);
    const [audRes, catRes, radRes] = await Promise.allSettled([
      sources.audiusEnabled ? audiusProvider.getFeatured(undefined, 12) : Promise.resolve([]),
      sources.itunesEnabled ? itunesProvider.getFeatured('Mandopop', 10) : Promise.resolve([]),
      sources.radioEnabled ? radioBrowserProvider.getFeatured('lofi', 8) : Promise.resolve([]),
    ]);
    if (audRes.status === 'fulfilled') setAudiusTracks(audRes.value);
    if (catRes.status === 'fulfilled') setCatalogTracks(catRes.value);
    if (radRes.status === 'fulfilled') setRadioStations(radRes.value);
    setLoading(false);
  };

  useEffect(() => {
    void loadFeed();
  }, [sources.audiusEnabled, sources.itunesEnabled, sources.radioEnabled]);

  const heroItems = [
    audiusTracks[0] && {
      kicker: '编辑精选 · 320KBPS 完整在线曲库',
      track: audiusTracks[0],
      queue: audiusTracks,
    },
    catalogTracks[0] && {
      kicker: '华语热歌 · APPLE 目录精选',
      track: catalogTracks[0],
      queue: catalogTracks,
    },
    radioStations[0] && {
      kicker: '全球直播电台 · 24H LO-FI & CHILL',
      track: radioStations[0],
      queue: radioStations,
    },
  ].filter(Boolean) as Array<{ kicker: string; track: UnifiedTrack; queue: UnifiedTrack[] }>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">立即收听</h1>
          <p className="page-subtitle">{getGreeting()}</p>
        </div>
        <button className="secondary-btn" onClick={() => void loadFeed()} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : ''} />
          <span>刷新推荐</span>
        </button>
      </div>

      {/* Editorial Hero Showcase */}
      <section className="section-block">
        <div className="section-header">
          <h2 className="section-title">今日精选推荐</h2>
        </div>

        {loading && heroItems.length === 0 ? (
          <div className="hero-grid">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton" style={{ height: 224 }} />
            ))}
          </div>
        ) : (
          <div className="hero-grid">
            {heroItems.map((item) => (
              <article
                key={item.track.id}
                className="hero-card"
                onClick={() => void playTrack(item.track, item.queue)}
              >
                <ArtworkImg className="hero-card-bg" src={item.track.coverUrl} title={item.track.title} seed={item.track.artist} />
                <div className="hero-card-scrim" />
                <div className="hero-card-content">
                  <div style={{ minWidth: 0 }}>
                    <div className="hero-kicker">{item.kicker}</div>
                    <h3 className="hero-card-title">{item.track.title}</h3>
                    <p className="hero-card-sub">{item.track.artist}</p>
                  </div>
                  <button
                    className="hero-play-fab"
                    aria-label={`播放 ${item.track.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      void playTrack(item.track, item.queue);
                    }}
                  >
                    <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Recently Played */}
      {recentlyPlayed.length > 0 && (
        <section className="section-block">
          <div className="section-header">
            <h2 className="section-title">最近播放</h2>
            <button className="section-link" onClick={() => onNavigate({ view: 'recent' })}>
              查看全部 <ChevronRight size={15} />
            </button>
          </div>
          <div className="media-grid">
            {recentlyPlayed.slice(0, 6).map((t) => (
              <MediaCard key={t.id} track={t} contextQueue={recentlyPlayed} />
            ))}
          </div>
        </section>
      )}

      {/* Audius Full-Track Trending */}
      <section className="section-block">
        <div className="section-header">
          <h2 className="section-title">本周完整曲目热门 · Audius</h2>
          <button className="section-link" onClick={() => onNavigate({ view: 'browse' })}>
            浏览全部流派 <ChevronRight size={15} />
          </button>
        </div>

        {loading && audiusTracks.length === 0 ? (
          <div className="media-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ aspectRatio: '1 / 1' }} />
            ))}
          </div>
        ) : (
          <div className="media-grid">
            {audiusTracks.slice(0, 12).map((track) => (
              <MediaCard key={track.id} track={track} contextQueue={audiusTracks} />
            ))}
          </div>
        )}
      </section>

      {/* Apple / iTunes Mainstream Highlights */}
      {catalogTracks.length > 0 && (
        <section className="section-block">
          <div className="section-header">
            <h2 className="section-title">华语流行精选 · Apple 目录</h2>
            <button className="section-link" onClick={() => onNavigate({ view: 'browse' })}>
              更多榜单 <ChevronRight size={15} />
            </button>
          </div>
          <div className="media-grid">
            {catalogTracks.slice(0, 6).map((track) => (
              <MediaCard key={track.id} track={track} contextQueue={catalogTracks} />
            ))}
          </div>
        </section>
      )}

      {/* Global Live Radio */}
      {radioStations.length > 0 && (
        <section className="section-block">
          <div className="section-header">
            <h2 className="section-title">全球精选广播 · LIVE</h2>
            <button className="section-link" onClick={() => onNavigate({ view: 'radio' })}>
              探索电台 <ChevronRight size={15} />
            </button>
          </div>
          <div className="media-grid">
            {radioStations.slice(0, 6).map((station) => (
              <MediaCard key={station.id} track={station} contextQueue={radioStations} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
