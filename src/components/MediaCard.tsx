import React from 'react';
import { Heart, Pause, Play } from 'lucide-react';
import type { UnifiedTrack } from '@/types/music';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { getSourceLabel } from '@/utils/format';
import { ArtworkImg } from './ArtworkImg';

interface MediaCardProps {
  track: UnifiedTrack;
  contextQueue: UnifiedTrack[];
}

export const MediaCard: React.FC<MediaCardProps> = ({ track, contextQueue }) => {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const favorites = useLibraryStore((s) => s.favorites);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);

  const isCurrent = currentTrack?.id === track.id;
  const isFav = favorites.some((f) => f.id === track.id);

  const handlePlay = () => {
    if (isCurrent) {
      void togglePlay();
    } else {
      void playTrack(track, contextQueue);
    }
  };

  return (
    <article className={`media-card ${isCurrent ? 'playing' : ''}`} onClick={handlePlay}>
      <div className="media-card-art">
        <ArtworkImg src={track.coverUrl} title={track.title} seed={track.artist} loading="lazy" />
        <div className="media-card-overlay">
          <button
            className="card-play-btn"
            aria-label={isCurrent && isPlaying ? '暂停' : '播放'}
            onClick={(e) => {
              e.stopPropagation();
              handlePlay();
            }}
          >
            {isCurrent && isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
          </button>

          <button
            className="card-play-btn"
            style={{
              width: 30,
              height: 30,
              background: isFav ? 'var(--accent)' : 'rgba(20, 20, 22, 0.56)',
              color: '#ffffff',
            }}
            aria-label="收藏"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorite(track);
            }}
          >
            <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
          </button>
        </div>

        <span
          className={`quality-badge ${track.isLive ? 'live' : ''}`}
          style={{
            position: 'absolute',
            top: 8,
            left: 8,
            backdropFilter: 'blur(12px)',
            background: track.isLive ? 'rgba(250, 36, 60, 0.88)' : 'rgba(255, 255, 255, 0.86)',
            color: track.isLive ? '#ffffff' : '#1d1d1f',
          }}
        >
          {track.isLive && <span className="live-dot" />}
          {track.isLive ? 'LIVE' : track.qualityBadge}
        </span>
      </div>

      <div>
        <div className="media-card-title" title={track.title}>
          {track.title}
        </div>
        <div className="media-card-sub" title={`${track.artist} · ${getSourceLabel(track.source)}`}>
          {track.artist}
        </div>
      </div>
    </article>
  );
};
