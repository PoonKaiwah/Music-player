import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Heart,
  Languages,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';
import { extractFluidPalette, type FluidPalette } from '@/engine/colorExtractor';
import { findActiveLyricIndex } from '@/engine/lyricsEngine';
import { audioEngine } from '@/engine/audioEngine';
import { formatTime, getSourceLabel } from '@/utils/format';

export const ImmersiveLyricsView: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeatMode,
    lyrics,
    lyricsLoading,
    lyricOffsetSeconds,
    showTranslation,
    immersiveOpen,
    setImmersiveOpen,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    adjustLyricOffset,
    setShowTranslation,
  } = usePlayerStore();

  const favorites = useLibraryStore((s) => s.favorites);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const showVisualizer = useSettingsStore((s) => s.showVisualizer);

  const [palette, setPalette] = useState<FluidPalette>({
    colors: ['#2b1b2e', '#5e1b31', '#1d2b44', '#16161b'],
    accent: '#FA243C',
  });
  const [bars, setBars] = useState<number[]>(() => new Array(20).fill(0.1));
  const activeLineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!immersiveOpen || !currentTrack) return;
    let alive = true;
    void extractFluidPalette(currentTrack.coverUrl).then((p) => {
      if (alive) setPalette(p);
    });
    return () => {
      alive = false;
    };
  }, [immersiveOpen, currentTrack?.coverUrl]);

  // Real-time FFT spectrum animation loop
  useEffect(() => {
    if (!immersiveOpen || !showVisualizer || !isPlaying) return;
    let raf = 0;
    const tick = () => {
      const data = audioEngine.getFrequencyData(20);
      const hasSignal = data.some((v) => v > 0.02);
      if (hasSignal) {
        setBars(data);
      } else {
        // Gentle organic fallback wave when streaming non-CORS radio/audio
        const t = performance.now() * 0.004;
        setBars(
          Array.from({ length: 20 }, (_, i) => 0.14 + 0.28 * Math.abs(Math.sin(t + i * 0.48))),
        );
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [immersiveOpen, showVisualizer, isPlaying]);

  const activeIdx = findActiveLyricIndex(lyrics.lines, currentTime, lyricOffsetSeconds);

  useEffect(() => {
    if (!immersiveOpen) return;
    activeLineRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [activeIdx, immersiveOpen]);

  useEffect(() => {
    if (!immersiveOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImmersiveOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [immersiveOpen, setImmersiveOpen]);

  if (!immersiveOpen || !currentTrack) return null;

  const effectiveDuration = duration > 0 ? duration : currentTrack.duration || 0;
  const isFav = favorites.some((f) => f.id === currentTrack.id);

  return (
    <div className="immersive-overlay" role="dialog" aria-label="全屏动态歌词">
      {/* Dynamic 4-Orb Fluid Cover Background */}
      <div className="fluid-bg">
        <div className="fluid-orb orb-1" style={{ background: palette.colors[0] }} />
        <div className="fluid-orb orb-2" style={{ background: palette.colors[1] }} />
        <div className="fluid-orb orb-3" style={{ background: palette.colors[2] }} />
        <div className="fluid-orb orb-4" style={{ background: palette.colors[3] }} />
      </div>
      <div className="immersive-scrim" />

      {/* Top Bar */}
      <div className="immersive-header">
        <button
          id="btn-close-immersive"
          className="immersive-pill-btn"
          onClick={() => setImmersiveOpen(false)}
          aria-label="收起全屏歌词"
        >
          <ChevronDown size={16} />
          <span>收起</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="immersive-pill-btn" style={{ cursor: 'default' }}>
            {getSourceLabel(currentTrack.source)} · {currentTrack.qualityBadge}
            {lyrics.source !== 'none' ? ` · 歌词来源: ${lyrics.source.toUpperCase()}` : ''}
          </span>

          <button
            className="immersive-pill-btn"
            onClick={() => adjustLyricOffset(-0.5)}
            title="歌词提前 0.5 秒"
          >
            <Minus size={13} />
            <span>0.5s</span>
          </button>
          <span style={{ fontSize: 12, opacity: 0.78, fontVariantNumeric: 'tabular-nums' }}>
            {lyricOffsetSeconds >= 0 ? `+${lyricOffsetSeconds.toFixed(1)}s` : `${lyricOffsetSeconds.toFixed(1)}s`}
          </span>
          <button
            className="immersive-pill-btn"
            onClick={() => adjustLyricOffset(0.5)}
            title="歌词延后 0.5 秒"
          >
            <Plus size={13} />
            <span>0.5s</span>
          </button>

          <button
            className="immersive-pill-btn"
            onClick={() => setShowTranslation(!showTranslation)}
            title="切换翻译歌词"
            style={{ opacity: showTranslation ? 1 : 0.6 }}
          >
            <Languages size={14} />
            <span>译</span>
          </button>
        </div>
      </div>

      {/* Main Split: Cover + Controls | Depth-of-Field Synced Lyrics */}
      <div className="immersive-body">
        <div className="immersive-left">
          <div className={`immersive-cover ${isPlaying ? '' : 'paused'}`}>
            <img src={currentTrack.coverUrl} alt={currentTrack.title} />
          </div>

          <div className="immersive-track-meta">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <h2 className="immersive-title">{currentTrack.title}</h2>
                <p className="immersive-artist">
                  {currentTrack.artist} · {currentTrack.album}
                </p>
              </div>
              <button
                className="immersive-ctrl-btn"
                onClick={() => toggleFavorite(currentTrack)}
                style={{ color: isFav ? '#ff445d' : 'rgba(255,255,255,0.78)' }}
                aria-label="收藏"
              >
                <Heart size={20} fill={isFav ? 'currentColor' : 'none'} />
              </button>
            </div>

            {/* Progress Slider */}
            {!currentTrack.isLive && (
              <div>
                <input
                  type="range"
                  className="apple-range"
                  min={0}
                  max={effectiveDuration || 1}
                  step={0.1}
                  value={Math.min(currentTime, effectiveDuration || 1)}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#ffffff' }}
                  aria-label="全屏进度条"
                />
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginTop: 5,
                    fontSize: 11.5,
                    opacity: 0.72,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <span>{formatTime(currentTime)}</span>
                  <span>-{formatTime(Math.max(0, effectiveDuration - currentTime))}</span>
                </div>
              </div>
            )}

            {/* Real-time Audio Visualizer */}
            {showVisualizer && (
              <div
                aria-hidden="true"
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  gap: 4,
                  height: 26,
                  opacity: isPlaying ? 0.85 : 0.28,
                }}
              >
                {bars.map((val, i) => (
                  <span
                    key={i}
                    style={{
                      width: 3.5,
                      height: `${Math.max(14, Math.round(val * 100))}%`,
                      borderRadius: 999,
                      background: 'rgba(255, 255, 255, 0.82)',
                      transition: 'height 0.08s linear',
                    }}
                  />
                ))}
              </div>
            )}

            {/* Transport Controls */}
            <div className="immersive-controls">
              <button
                className="immersive-ctrl-btn"
                onClick={toggleShuffle}
                style={{ color: shuffle ? '#ff546b' : undefined }}
                aria-label="随机"
              >
                <Shuffle size={18} />
              </button>
              <button className="immersive-ctrl-btn" onClick={() => void prevTrack()} aria-label="上一首">
                <SkipBack size={22} fill="currentColor" />
              </button>
              <button
                className="immersive-ctrl-btn primary"
                onClick={() => void togglePlay()}
                aria-label={isPlaying ? '暂停' : '播放'}
              >
                {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
              </button>
              <button className="immersive-ctrl-btn" onClick={() => void nextTrack(true)} aria-label="下一首">
                <SkipForward size={22} fill="currentColor" />
              </button>
              <button
                className="immersive-ctrl-btn"
                onClick={cycleRepeatMode}
                style={{ color: repeatMode !== 'off' ? '#ff546b' : undefined }}
                aria-label="循环"
              >
                {repeatMode === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Synced Lyrics Column */}
        <div className="lyrics-column" aria-label="同步歌词">
          {currentTrack.isLive ? (
            <div style={{ paddingTop: 40, opacity: 0.82 }}>
              <div className="lyric-main-text">正在收听全球直播电台</div>
              <p style={{ fontSize: 16, opacity: 0.72, marginTop: 12 }}>
                {currentTrack.title} · {currentTrack.artist}
              </p>
            </div>
          ) : lyricsLoading ? (
            <div style={{ paddingTop: 40, opacity: 0.72, fontSize: 20, fontWeight: 600 }}>
              正在从 LRCLIB 匹配同步歌词...
            </div>
          ) : lyrics.lines.length === 0 ? (
            <div style={{ paddingTop: 40, opacity: 0.76 }}>
              <div className="lyric-main-text">纯音乐或暂未收录同步歌词</div>
              <p style={{ fontSize: 15, opacity: 0.68, marginTop: 12 }}>
                静享当下旋律 · 本地曲目支持同目录 .lrc 字幕自动加载
              </p>
            </div>
          ) : (
            lyrics.lines.map((line, idx) => {
              const isActive = idx === activeIdx;
              const isNear = Math.abs(idx - activeIdx) === 1;
              return (
                <div
                  key={`${line.time}-${idx}`}
                  ref={isActive ? activeLineRef : undefined}
                  className={`lyric-line ${isActive ? 'active' : isNear ? 'near' : ''}`}
                  onClick={() => lyrics.synced && seekTo(Math.max(0, line.time - lyricOffsetSeconds))}
                >
                  <div className="lyric-main-text">{line.text}</div>
                  {showTranslation && line.translation && (
                    <div className="lyric-trans-text">{line.translation}</div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
