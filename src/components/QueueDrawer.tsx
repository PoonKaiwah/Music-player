import React, { useState } from 'react';
import { GripVertical, Trash2, X } from 'lucide-react';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { formatTime } from '@/utils/format';

export const QueueDrawer: React.FC = () => {
  const {
    queue,
    queueIndex,
    currentTrack,
    queueDrawerOpen,
    setQueueDrawerOpen,
    playQueueAt,
    playTrack,
    removeFromQueue,
    reorderQueue,
    clearQueue,
  } = usePlayerStore();

  const recentlyPlayed = useLibraryStore((s) => s.recentlyPlayed);
  const [tab, setTab] = useState<'queue' | 'history'>('queue');
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  if (!queueDrawerOpen) return null;

  return (
    <div className="drawer-backdrop" onClick={() => setQueueDrawerOpen(false)}>
      <aside
        className="queue-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="播放队列"
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className={`pill-btn ${tab === 'queue' ? 'active' : ''}`}
              onClick={() => setTab('queue')}
              style={{ padding: '5px 12px', fontSize: 12.5 }}
            >
              播放队列 ({queue.length})
            </button>
            <button
              className={`pill-btn ${tab === 'history' ? 'active' : ''}`}
              onClick={() => setTab('history')}
              style={{ padding: '5px 12px', fontSize: 12.5 }}
            >
              历史记录
            </button>
          </div>

          <div style={{ display: 'flex', gap: 4 }}>
            {tab === 'queue' && queue.length > 1 && (
              <button
                className="icon-btn"
                onClick={clearQueue}
                title="清空待播列表"
                style={{ fontSize: 11.5, width: 'auto', padding: '0 8px' }}
              >
                清空
              </button>
            )}
            <button className="icon-btn" onClick={() => setQueueDrawerOpen(false)} aria-label="关闭队列">
              <X size={16} />
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {tab === 'queue' ? (
            queue.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', paddingTop: 48, fontSize: 13 }}>
                播放队列为空
              </div>
            ) : (
              queue.map((track, idx) => {
                const isCurrent = idx === queueIndex && currentTrack?.id === track.id;
                return (
                  <div
                    key={`${track.id}-${idx}`}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx !== null && dragIdx !== idx) {
                        reorderQueue(dragIdx, idx);
                      }
                      setDragIdx(null);
                    }}
                    onClick={() => void playQueueAt(idx)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '7px 8px',
                      borderRadius: 9,
                      cursor: 'pointer',
                      background: isCurrent ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <GripVertical size={14} style={{ color: 'var(--text-tertiary)', cursor: 'grab', flexShrink: 0 }} />
                    <img
                      src={track.coverUrl}
                      alt={track.title}
                      style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: isCurrent ? 600 : 500,
                          color: isCurrent ? 'var(--accent)' : 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {track.title}
                      </div>
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {track.artist}
                      </div>
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontVariantNumeric: 'tabular-nums' }}>
                      {track.isLive ? 'LIVE' : formatTime(track.duration)}
                    </span>
                    <button
                      className="icon-btn"
                      style={{ width: 24, height: 24 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFromQueue(idx);
                      }}
                      aria-label="移出队列"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })
            )
          ) : recentlyPlayed.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', paddingTop: 48, fontSize: 13 }}>
              暂无历史播放记录
            </div>
          ) : (
            recentlyPlayed.map((track, idx) => (
              <div
                key={`${track.id}-${idx}`}
                onClick={() => void playTrack(track, recentlyPlayed)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '7px 8px',
                  borderRadius: 9,
                  cursor: 'pointer',
                }}
              >
                <img
                  src={track.coverUrl}
                  alt={track.title}
                  style={{ width: 36, height: 36, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {track.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {track.artist}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
