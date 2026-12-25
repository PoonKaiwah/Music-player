import React, { useRef } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Subtitles,
  Sun,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';
import { formatTime, getSourceLabel } from '@/utils/format';
import { ArtworkImg } from './ArtworkImg';

export const TopPlayerBar: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeatMode,
    queueDrawerOpen,
    eqOpen,
    immersiveOpen,
    desktopLyricsOpen,
    miniMode,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    setImmersiveOpen,
    setQueueDrawerOpen,
    setEqOpen,
    toggleMiniMode,
    toggleDesktopLyrics,
  } = usePlayerStore();

  const favorites = useLibraryStore((s) => s.favorites);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);

  const progressRef = useRef<HTMLDivElement>(null);

  const isFav = currentTrack ? favorites.some((f) => f.id === currentTrack.id) : false;
  const effectiveDuration = duration > 0 ? duration : currentTrack?.duration || 0;
  const progressPct =
    currentTrack?.isLive
      ? 100
      : effectiveDuration > 0
        ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100))
        : 0;

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressRef.current || !currentTrack || currentTrack.isLive || effectiveDuration <= 0) return;
    const rect = progressRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    seekTo(ratio * effectiveDuration);
  };

  return (
    <header className="topbar" role="banner">
      {/* Left: Brand aligned with Sidebar */}
      <div className="topbar-left">
        <div className="brand-mark" title="Sonora Music Player">
          <span className="brand-icon" aria-hidden="true">
            <Disc3 size={15} strokeWidth={2.3} />
          </span>
          <span>Sonora</span>
        </div>
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.02em' }}>
          MUSIC
        </span>
      </div>

      {/* Transport Controls */}
      <div className="topbar-transport">
        <div className="transport-group no-drag">
          <button
            id="btn-shuffle"
            className={`icon-btn ${shuffle ? 'active' : ''}`}
            onClick={toggleShuffle}
            title="随机播放"
            aria-label="随机播放"
          >
            <Shuffle size={15} />
          </button>
          <button
            id="btn-prev"
            className="icon-btn"
            onClick={() => void prevTrack()}
            title="上一首"
            aria-label="上一首"
          >
            <SkipBack size={17} fill="currentColor" />
          </button>
          <button
            id="btn-play-pause"
            className="icon-btn play-primary"
            onClick={() => void togglePlay()}
            title={isPlaying ? '暂停 (Space)' : '播放 (Space)'}
            aria-label={isPlaying ? '暂停' : '播放'}
          >
            {isPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
          </button>
          <button
            id="btn-next"
            className="icon-btn"
            onClick={() => void nextTrack(true)}
            title="下一首"
            aria-label="下一首"
          >
            <SkipForward size={17} fill="currentColor" />
          </button>
          <button
            id="btn-repeat"
            className={`icon-btn ${repeatMode !== 'off' ? 'active' : ''}`}
            onClick={cycleRepeatMode}
            title={
              repeatMode === 'one'
                ? '单曲循环'
                : repeatMode === 'all'
                  ? '列表循环'
                  : '顺序播放'
            }
            aria-label="循环模式"
          >
            {repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
          </button>
        </div>
      </div>

      {/* Center: Classic Apple Music LCD Capsule */}
      <div className="topbar-center">
        <div className="lcd-capsule no-drag">
          {currentTrack ? (
            <>
              <button
                id="btn-open-immersive"
                className="lcd-artwork-btn"
                onClick={() => setImmersiveOpen(true)}
                title="展开全屏动态歌词"
                aria-label="展开全屏动态歌词"
              >
                <ArtworkImg src={currentTrack.coverUrl} title={currentTrack.title} seed={currentTrack.artist} />
                <span className="lcd-artwork-hover">
                  <Maximize2 size={14} />
                </span>
              </button>

              <div className="lcd-info">
                <div className="lcd-meta-row">
                  <div className="lcd-title-wrap">
                    <span className="lcd-title">{currentTrack.title}</span>
                    <span className="lcd-artist">— {currentTrack.artist}</span>
                  </div>
                  <div className="lcd-times">
                    <span className={`quality-badge ${currentTrack.isLive ? 'live' : ''}`}>
                      {currentTrack.isLive && <span className="live-dot" />}
                      {currentTrack.qualityBadge} · {getSourceLabel(currentTrack.source)}
                    </span>
                    {!currentTrack.isLive && (
                      <span>
                        {isLoading ? '缓冲中...' : `${formatTime(currentTime)} / ${formatTime(effectiveDuration)}`}
                      </span>
                    )}
                  </div>
                </div>

                <div
                  ref={progressRef}
                  className="lcd-progress-track"
                  onClick={handleScrub}
                  role="slider"
                  aria-label="播放进度"
                  aria-valuemin={0}
                  aria-valuemax={effectiveDuration}
                  aria-valuenow={Math.round(currentTime)}
                >
                  <div className="lcd-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
              </div>

              <button
                id="btn-like-current"
                className={`icon-btn ${isFav ? 'active' : ''}`}
                onClick={() => toggleFavorite(currentTrack)}
                title={isFav ? '取消收藏' : '添加到收藏夹'}
                aria-label="收藏当前曲目"
                style={{ width: 28, height: 28 }}
              >
                <Heart size={14} fill={isFav ? 'currentColor' : 'none'} />
              </button>
            </>
          ) : (
            <div className="lcd-idle">
              <Disc3 size={16} />
              <span>Sonora · 选择任意在线曲目、全球电台或本地无损音频开始聆听</span>
            </div>
          )}
        </div>
      </div>

      {/* Right: Volume, EQ, Lyrics, Queue, Mini Mode & Theme */}
      <div className="topbar-right no-drag">
        <div className="volume-control">
          <button
            id="btn-mute"
            className="icon-btn"
            onClick={toggleMute}
            title={muted ? '取消静音' : '静音'}
            aria-label="静音切换"
            style={{ width: 28, height: 28 }}
          >
            {muted || volume === 0 ? (
              <VolumeX size={15} />
            ) : volume < 0.5 ? (
              <Volume1 size={15} />
            ) : (
              <Volume2 size={15} />
            )}
          </button>
          <input
            id="input-volume"
            type="range"
            className="apple-range"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="音量"
            style={{ width: 78 }}
          />
        </div>

        <button
          id="btn-eq"
          className={`icon-btn ${eqOpen ? 'active' : ''}`}
          onClick={() => setEqOpen(!eqOpen)}
          title="10段均衡器与音效"
          aria-label="均衡器"
        >
          <SlidersHorizontal size={16} />
        </button>

        <button
          id="btn-lyrics"
          className={`icon-btn ${immersiveOpen ? 'active' : ''}`}
          onClick={() => currentTrack && setImmersiveOpen(!immersiveOpen)}
          disabled={!currentTrack}
          title="全屏流光歌词"
          aria-label="全屏歌词"
        >
          <Subtitles size={17} />
        </button>

        {window.sonoraDesktop && (
          <button
            id="btn-desktop-lyrics"
            className={`icon-btn ${desktopLyricsOpen ? 'active' : ''}`}
            onClick={() => void toggleDesktopLyrics()}
            title="悬浮桌面歌词 (Cmd/Ctrl+Shift+L)"
            aria-label="桌面歌词"
          >
            <span style={{ fontSize: 12, fontWeight: 700 }}>词</span>
          </button>
        )}

        <button
          id="btn-queue"
          className={`icon-btn ${queueDrawerOpen ? 'active' : ''}`}
          onClick={() => setQueueDrawerOpen(!queueDrawerOpen)}
          title="播放队列与历史"
          aria-label="播放队列"
        >
          <ListMusic size={17} />
        </button>

        <button
          id="btn-mini-mode"
          className={`icon-btn ${miniMode ? 'active' : ''}`}
          onClick={() => void toggleMiniMode()}
          title="迷你播放器模式"
          aria-label="迷你模式"
        >
          <Minimize2 size={15} />
        </button>

        <button
          id="btn-theme-toggle"
          className="icon-btn"
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          title={theme === 'light' ? '切换深色模式' : '切换浅色模式'}
          aria-label="切换明暗主题"
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
        </button>
      </div>
    </header>
  );
};
