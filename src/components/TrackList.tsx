import React, { useState } from 'react';
import { Heart, ListPlus, Pause, Play, Plus, Trash2 } from 'lucide-react';
import type { UnifiedTrack } from '@/types/music';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { formatTime, getSourceLabel } from '@/utils/format';
import { ArtworkImg } from './ArtworkImg';

interface TrackListProps {
  tracks: UnifiedTrack[];
  emptyMessage?: string;
  onRemoveTrack?: (track: UnifiedTrack) => void;
}

export const TrackList: React.FC<TrackListProps> = ({
  tracks,
  emptyMessage = '暂无曲目',
  onRemoveTrack,
}) => {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const addNextInQueue = usePlayerStore((s) => s.addNextInQueue);

  const favorites = useLibraryStore((s) => s.favorites);
  const playlists = useLibraryStore((s) => s.playlists);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const addTrackToPlaylist = useLibraryStore((s) => s.addTrackToPlaylist);

  const [menuTrackId, setMenuTrackId] = useState<string | null>(null);

  if (tracks.length === 0) {
    return (
      <div
        style={{
          padding: '44px 20px',
          textAlign: 'center',
          color: 'var(--text-tertiary)',
          background: 'var(--bg-surface)',
          borderRadius: 14,
          fontSize: 14,
        }}
      >
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="track-table" role="table">
      <div className="track-table-head" role="row">
        <span style={{ textAlign: 'center' }}>#</span>
        <span>歌曲 / 艺人</span>
        <span className="track-album-col">专辑</span>
        <span>来源 / 音质</span>
        <span style={{ textAlign: 'right' }}>时长</span>
        <span style={{ textAlign: 'right' }}>操作</span>
      </div>

      {tracks.map((track, idx) => {
        const isActive = currentTrack?.id === track.id;
        const isFav = favorites.some((f) => f.id === track.id);

        return (
          <div
            key={`${track.id}-${idx}`}
            className={`track-row ${isActive ? 'active' : ''}`}
            onClick={() => {
              if (isActive) {
                void togglePlay();
              } else {
                void playTrack(track, tracks);
              }
            }}
            role="row"
          >
            <div className="track-index-cell">
              {isActive && isPlaying ? (
                <div className="eq-bars" aria-label="正在播放">
                  <span />
                  <span />
                  <span />
                </div>
              ) : (
                <>
                  <span className="row-index-num">{idx + 1}</span>
                  <span className="row-play-icon">
                    {isActive && isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                  </span>
                </>
              )}
            </div>

            <div className="track-main-cell">
              <ArtworkImg className="track-thumb" src={track.coverUrl} title={track.title} seed={track.artist} loading="lazy" />
              <div className="track-text">
                <span className="track-name">{track.title}</span>
                <span className="track-artist">{track.artist}</span>
              </div>
            </div>

            <span className="track-album track-album-col">{track.album}</span>

            <div>
              <span className={`quality-badge ${track.isLive ? 'live' : ''}`} title={getSourceLabel(track.source)}>
                {track.isLive && <span className="live-dot" />}
                {getSourceLabel(track.source)} · {track.qualityBadge}
              </span>
            </div>

            <span className="track-duration">{track.isLive ? 'LIVE' : formatTime(track.duration)}</span>

            <div className="track-actions" onClick={(e) => e.stopPropagation()} style={{ position: 'relative' }}>
              <button
                className={`icon-btn ${isFav ? 'active' : ''}`}
                style={{ width: 28, height: 28 }}
                onClick={() => toggleFavorite(track)}
                title={isFav ? '取消喜欢' : '喜欢'}
                aria-label="喜欢"
              >
                <Heart size={14} fill={isFav ? 'currentColor' : 'none'} />
              </button>

              <button
                className="icon-btn"
                style={{ width: 28, height: 28 }}
                onClick={() => addNextInQueue(track)}
                title="下一首播放"
                aria-label="下一首播放"
              >
                <ListPlus size={14} />
              </button>

              <button
                className="icon-btn"
                style={{ width: 28, height: 28 }}
                onClick={() => setMenuTrackId(menuTrackId === track.id ? null : track.id)}
                title="添加到歌单"
                aria-label="添加到歌单"
              >
                <Plus size={14} />
              </button>

              {onRemoveTrack && (
                <button
                  className="icon-btn"
                  style={{ width: 28, height: 28 }}
                  onClick={() => onRemoveTrack(track)}
                  title="移出列表"
                  aria-label="移出列表"
                >
                  <Trash2 size={14} />
                </button>
              )}

              {menuTrackId === track.id && (
                <div
                  style={{
                    position: 'absolute',
                    top: 32,
                    right: 0,
                    minWidth: 186,
                    background: 'var(--bg-popover)',
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 11,
                    boxShadow: 'var(--shadow-popover)',
                    padding: 6,
                    zIndex: 60,
                  }}
                >
                  <div style={{ padding: '4px 8px', fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)' }}>
                    添加到自建歌单
                  </div>
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      className="nav-item"
                      style={{ height: 30, fontSize: 12.5 }}
                      onClick={() => {
                        addTrackToPlaylist(pl.id, track);
                        setMenuTrackId(null);
                      }}
                    >
                      <span className="nav-item-label">{pl.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
