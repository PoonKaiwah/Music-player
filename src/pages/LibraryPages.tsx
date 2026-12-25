import React, { useEffect, useRef, useState } from 'react';
import { Download, FolderOpen, Play, RefreshCw, Server, Shuffle, Trash2, Upload } from 'lucide-react';
import type { UnifiedTrack } from '@/types/music';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useSettingsStore } from '@/store/settingsStore';
import { importBrowserAudioFiles } from '@/providers/localLibraryProvider';
import { subsonicProvider } from '@/providers/subsonicProvider';
import { jellyfinProvider } from '@/providers/subsonicProvider';
import { TrackList } from '@/components/TrackList';
import { exportPlaylistAsM3U } from '@/utils/format';
import type { NavRoute } from '@/components/Sidebar';

export const FavoritesPage: React.FC = () => {
  const favorites = useLibraryStore((s) => s.favorites);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const playTrack = usePlayerStore((s) => s.playTrack);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">我喜欢的歌曲</h1>
          <p className="page-subtitle">跨数据源统一收藏 · 共 {favorites.length} 首</p>
        </div>
        {favorites.length > 0 && (
          <button className="primary-btn" onClick={() => void playTrack(favorites[0], favorites)}>
            <Play size={15} fill="currentColor" />
            <span>播放全部</span>
          </button>
        )}
      </div>
      <TrackList
        tracks={favorites}
        emptyMessage="还没有收藏歌曲，点击任意歌曲旁的红心图标即可加入这里。"
        onRemoveTrack={(t) => toggleFavorite(t)}
      />
    </div>
  );
};

export const RecentPage: React.FC = () => {
  const recentlyPlayed = useLibraryStore((s) => s.recentlyPlayed);
  const playTrack = usePlayerStore((s) => s.playTrack);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">最近播放</h1>
          <p className="page-subtitle">自动记录你在各个音源的聆听足迹</p>
        </div>
        {recentlyPlayed.length > 0 && (
          <button className="primary-btn" onClick={() => void playTrack(recentlyPlayed[0], recentlyPlayed)}>
            <Play size={15} fill="currentColor" />
            <span>继续播放</span>
          </button>
        )}
      </div>
      <TrackList tracks={recentlyPlayed} emptyMessage="暂无播放记录，去「立即收听」挑一首歌吧。" />
    </div>
  );
};

export const PlaylistPage: React.FC<{ playlistId: string; onDeleted: () => void }> = ({
  playlistId,
  onDeleted,
}) => {
  const playlist = useLibraryStore((s) => s.playlists.find((p) => p.id === playlistId));
  const removeTrackFromPlaylist = useLibraryStore((s) => s.removeTrackFromPlaylist);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);
  const renamePlaylist = useLibraryStore((s) => s.renamePlaylist);
  const playTrack = usePlayerStore((s) => s.playTrack);

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(playlist?.name || '');

  useEffect(() => {
    setNameInput(playlist?.name || '');
    setEditing(false);
  }, [playlistId, playlist?.name]);

  if (!playlist) {
    return <div className="settings-card">该歌单不存在或已被删除。</div>;
  }

  const handleExportM3U = () => {
    const content = exportPlaylistAsM3U(playlist.name, playlist.tracks);
    const blob = new Blob([content], { type: 'audio/x-mpegurl;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${playlist.name}.m3u`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 24,
          paddingBottom: 24,
          marginBottom: 24,
          borderBottom: '1px solid var(--border-hairline)',
          flexWrap: 'wrap',
        }}
      >
        <img
          src={playlist.coverUrl}
          alt={playlist.name}
          style={{
            width: 192,
            height: 192,
            borderRadius: 14,
            objectFit: 'cover',
            boxShadow: 'var(--shadow-card-hover)',
            flexShrink: 0,
          }}
        />
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', letterSpacing: '0.04em' }}>
            自建歌单
          </div>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renamePlaylist(playlist.id, nameInput);
                setEditing(false);
              }}
              style={{ display: 'flex', gap: 8, marginTop: 8 }}
            >
              <input
                className="apple-input"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                autoFocus
              />
              <button type="submit" className="primary-btn">
                保存
              </button>
            </form>
          ) : (
            <h1
              className="page-title"
              style={{ marginTop: 6, cursor: 'pointer' }}
              onDoubleClick={() => setEditing(true)}
              title="双击重命名"
            >
              {playlist.name}
            </h1>
          )}
          <p className="page-subtitle" style={{ marginTop: 8 }}>
            {playlist.description || `共 ${playlist.tracks.length} 首歌曲 · 支持混排在线、电台与本地无损曲目`}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
            <button
              className="primary-btn"
              disabled={playlist.tracks.length === 0}
              onClick={() => playlist.tracks[0] && void playTrack(playlist.tracks[0], playlist.tracks)}
            >
              <Play size={15} fill="currentColor" />
              <span>播放</span>
            </button>
            <button
              className="secondary-btn"
              disabled={playlist.tracks.length === 0}
              onClick={() => {
                const pick = playlist.tracks[Math.floor(Math.random() * playlist.tracks.length)];
                if (pick) void playTrack(pick, playlist.tracks);
              }}
            >
              <Shuffle size={15} />
              <span>随机播放</span>
            </button>
            <button className="secondary-btn" onClick={() => setEditing(true)}>
              重命名
            </button>
            <button className="secondary-btn" onClick={handleExportM3U} disabled={playlist.tracks.length === 0}>
              <Download size={14} />
              <span>导出 M3U</span>
            </button>
            <button
              className="secondary-btn"
              style={{ color: 'var(--accent)' }}
              onClick={() => {
                deletePlaylist(playlist.id);
                onDeleted();
              }}
            >
              <Trash2 size={14} />
              <span>删除歌单</span>
            </button>
          </div>
        </div>
      </div>

      <TrackList
        tracks={playlist.tracks}
        emptyMessage="歌单还是空的：在任意曲目右侧点击「+」号即可将其加入本歌单。"
        onRemoveTrack={(t) => removeTrackFromPlaylist(playlist.id, t.id)}
      />
    </div>
  );
};

export const LocalMusicPage: React.FC = () => {
  const localTracks = useLibraryStore((s) => s.localTracks);
  const addLocalTracks = useLibraryStore((s) => s.addLocalTracks);
  const removeLocalTrack = useLibraryStore((s) => s.removeLocalTrack);
  const clearLocalTracks = useLibraryStore((s) => s.clearLocalTracks);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const updateSources = useSettingsStore((s) => s.updateSources);
  const localFolders = useSettingsStore((s) => s.sources.localFolders);

  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDesktopFolderScan = async () => {
    if (!window.sonoraDesktop) {
      fileInputRef.current?.click();
      return;
    }
    setImporting(true);
    try {
      const res = await window.sonoraDesktop.selectMusicFolder();
      if (!res.canceled && res.tracks.length > 0) {
        addLocalTracks(res.tracks);
        if (res.folderPath && !localFolders.includes(res.folderPath)) {
          updateSources({ localFolders: [...localFolders, res.folderPath] });
        }
      }
    } finally {
      setImporting(false);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImporting(true);
    try {
      const parsed = await importBrowserAudioFiles(files);
      if (parsed.length > 0) {
        addLocalTracks(parsed);
      }
    } finally {
      setImporting(false);
    }
  };

  const losslessCount = localTracks.filter(
    (t) => t.qualityBadge === 'Lossless' || t.qualityBadge === 'Hi-Res',
  ).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">本地无损音乐库</h1>
          <p className="page-subtitle">
            支持 MP3 / FLAC / WAV / M4A / ALAC / OGG · 自动解析 ID3 标签、内嵌高清封面与同目录 .lrc 同步歌词
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {localTracks.length > 0 && (
            <button className="primary-btn" onClick={() => void playTrack(localTracks[0], localTracks)}>
              <Play size={15} fill="currentColor" />
              <span>播放全部 ({localTracks.length})</span>
            </button>
          )}
          <button className="secondary-btn" onClick={() => void handleDesktopFolderScan()} disabled={importing}>
            <FolderOpen size={15} />
            <span>{window.sonoraDesktop ? '扫描本地文件夹' : '导入音频与 .lrc 文件'}</span>
          </button>
          {localTracks.length > 0 && (
            <button className="secondary-btn" onClick={clearLocalTracks}>
              清空
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        id="local-file-input"
        type="file"
        multiple
        accept="audio/*,.mp3,.flac,.wav,.m4a,.ogg,.aac,.lrc"
        style={{ display: 'none' }}
        onChange={(e) => void handleFiles(e.target.files)}
      />

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: `1.5px dashed ${dragging ? 'var(--accent)' : 'var(--border-strong)'}`,
          background: dragging ? 'var(--accent-soft)' : 'var(--bg-surface)',
          borderRadius: 14,
          padding: '24px 20px',
          textAlign: 'center',
          marginBottom: 24,
          cursor: 'pointer',
          transition: 'all 0.16s ease',
        }}
      >
        <Upload size={22} style={{ color: 'var(--accent)', marginBottom: 8 }} />
        <div style={{ fontSize: 14.5, fontWeight: 600 }}>
          {importing ? '正在解析音频标签、内嵌封面与歌词...' : '将本地音频文件（及同名 .lrc 歌词）拖拽至此，或点击选择'}
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
          已收录 {localTracks.length} 首曲目 · 其中无损 / Hi-Res {losslessCount} 首
        </div>
      </div>

      <TrackList
        tracks={localTracks}
        emptyMessage="暂未导入本地音乐，拖拽音频文件或点击上方按钮即可开始。"
        onRemoveTrack={(t) => removeLocalTrack(t.id)}
      />
    </div>
  );
};

export const SelfHostedPage: React.FC<{ onNavigate: (route: NavRoute) => void }> = ({ onNavigate }) => {
  const sources = useSettingsStore((s) => s.sources);
  const [tracks, setTracks] = useState<UnifiedTrack[]>([]);
  const [loading, setLoading] = useState(false);

  const hasSubsonic = sources.subsonic.enabled && Boolean(sources.subsonic.serverUrl);
  const hasJellyfin = sources.jellyfin.enabled && Boolean(sources.jellyfin.serverUrl && sources.jellyfin.apiKey);

  const loadLibrary = async () => {
    if (!hasSubsonic && !hasJellyfin) return;
    setLoading(true);
    const merged: UnifiedTrack[] = [];
    if (hasSubsonic) {
      try {
        merged.push(...(await subsonicProvider.getRandomSongs(sources.subsonic, 30)));
      } catch {
        // handled gracefully
      }
    }
    if (hasJellyfin) {
      try {
        merged.push(...(await jellyfinProvider.search(sources.jellyfin, '', 20)));
      } catch {
        // handled gracefully
      }
    }
    setTracks(merged);
    setLoading(false);
  };

  useEffect(() => {
    void loadLibrary();
  }, [hasSubsonic, hasJellyfin]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">私人媒体服务器</h1>
          <p className="page-subtitle">直连你的 Navidrome / OpenSubsonic / Jellyfin 私有无损云曲库</p>
        </div>
        {(hasSubsonic || hasJellyfin) && (
          <button className="secondary-btn" onClick={() => void loadLibrary()} disabled={loading}>
            <RefreshCw size={14} />
            <span>刷新曲库</span>
          </button>
        )}
      </div>

      {!hasSubsonic && !hasJellyfin ? (
        <div className="settings-card" style={{ textAlign: 'center', padding: '44px 24px' }}>
          <Server size={32} style={{ color: 'var(--accent)', marginBottom: 10 }} />
          <h3 style={{ margin: 0, fontSize: 18 }}>尚未连接私有音乐服务器</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, maxWidth: 460, margin: '8px auto 20px' }}>
            支持开源的 Navidrome、Airsonic、OpenSubsonic 与 Jellyfin。连接后即可在 Sonora 中流式串流你的个人 FLAC / ALAC 曲库。
          </p>
          <button className="primary-btn" onClick={() => onNavigate({ view: 'sources' })}>
            前往音源设置连接服务器
          </button>
        </div>
      ) : (
        <TrackList tracks={tracks} emptyMessage={loading ? '正在拉取私有曲库...' : '未获取到曲目，请检查服务器连接状态。'} />
      )}
    </div>
  );
};
