import React, { useEffect, useState } from 'react';
import { Lock, Maximize2, Pause, Play, SkipBack, SkipForward, Unlock } from 'lucide-react';
import { usePlayerStore } from '@/store/playerStore';
import { formatTime } from '@/utils/format';
import type { DesktopLyricsPayload } from '@/types/desktop';

export const MiniPlayer: React.FC = () => {
  const { currentTrack, isPlaying, currentTime, duration, togglePlay, nextTrack, prevTrack, toggleMiniMode } =
    usePlayerStore();
  const effectiveDuration = duration > 0 ? duration : currentTrack?.duration || 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-surface)',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 400,
          background: 'var(--bg-elevated)',
          borderRadius: 16,
          padding: 14,
          border: '1px solid var(--border-hairline)',
          boxShadow: 'var(--shadow-popover)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {currentTrack ? (
            <img
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              style={{ width: 54, height: 54, borderRadius: 10, objectFit: 'cover', boxShadow: 'var(--shadow-card)' }}
            />
          ) : (
            <div style={{ width: 54, height: 54, borderRadius: 10, background: 'var(--bg-surface)' }} />
          )}

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {currentTrack?.title || 'Sonora 迷你播放器'}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {currentTrack?.artist || '未在播放'}
            </div>
          </div>

          <button
            className="icon-btn"
            onClick={() => void toggleMiniMode()}
            title="恢复完整窗口"
            aria-label="恢复完整窗口"
          >
            <Maximize2 size={15} />
          </button>
        </div>

        <div className="lcd-progress-track">
          <div className="lcd-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontVariantNumeric: 'tabular-nums' }}>
            {currentTrack?.isLive ? 'LIVE' : formatTime(currentTime)}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="icon-btn" onClick={() => void prevTrack()} aria-label="上一首">
              <SkipBack size={16} fill="currentColor" />
            </button>
            <button
              className="primary-btn"
              style={{ width: 36, height: 36, borderRadius: '50%', padding: 0 }}
              onClick={() => void togglePlay()}
              aria-label="播放暂停"
            >
              {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
            </button>
            <button className="icon-btn" onClick={() => void nextTrack(true)} aria-label="下一首">
              <SkipForward size={16} fill="currentColor" />
            </button>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontVariantNumeric: 'tabular-nums' }}>
            {currentTrack?.isLive ? '直播中' : formatTime(effectiveDuration)}
          </span>
        </div>
      </div>
    </div>
  );
};

export const DesktopLyricsOverlay: React.FC = () => {
  const [payload, setPayload] = useState<DesktopLyricsPayload>({
    title: 'Sonora',
    artist: '桌面悬浮歌词已就绪',
    currentLine: 'Sonora · 等待播放歌曲',
    nextLine: '',
    isPlaying: false,
  });
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    const unsub = window.sonoraDesktop?.onDesktopLyricsUpdate((data) => setPayload(data));
    return () => {
      unsub?.();
    };
  }, []);

  const toggleLock = async () => {
    const next = !locked;
    setLocked(next);
    await window.sonoraDesktop?.setLyricsIgnoreMouse(next);
  };

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: locked ? 'transparent' : 'rgba(24, 24, 28, 0.56)',
        backdropFilter: locked ? 'none' : 'blur(18px)',
        borderRadius: 16,
        padding: '10px 20px',
        color: '#ffffff',
        textAlign: 'center',
        position: 'relative',
      }}
    >
      <button
        onClick={() => void toggleLock()}
        style={{
          position: 'absolute',
          top: 8,
          right: 10,
          color: 'rgba(255,255,255,0.75)',
          padding: 4,
        }}
        title={locked ? '解锁桌面歌词' : '锁定鼠标穿透'}
      >
        {locked ? <Lock size={14} /> : <Unlock size={14} />}
      </button>

      <div
        style={{
          fontSize: 24,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          textShadow: '0 2px 12px rgba(0,0,0,0.65)',
        }}
      >
        {payload.currentLine}
      </div>
      {(payload.translation || payload.nextLine) && (
        <div
          style={{
            marginTop: 4,
            fontSize: 14,
            opacity: 0.82,
            textShadow: '0 1px 8px rgba(0,0,0,0.55)',
          }}
        >
          {payload.translation || payload.nextLine}
        </div>
      )}
    </div>
  );
};
