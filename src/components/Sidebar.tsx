import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Compass,
  FileMusic,
  Heart,
  Home,
  ListMusic,
  Music2,
  Plus,
  Radio,
  Search,
  Server,
  Sliders,
} from 'lucide-react';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';

export type NavRoute =
  | { view: 'listen-now' }
  | { view: 'browse' }
  | { view: 'radio' }
  | { view: 'search'; query: string }
  | { view: 'favorites' }
  | { view: 'recent' }
  | { view: 'local' }
  | { view: 'self-hosted' }
  | { view: 'playlist'; playlistId: string }
  | { view: 'sources' };

interface SidebarProps {
  route: NavRoute;
  onNavigate: (route: NavRoute) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ route, onNavigate }) => {
  const [searchInput, setSearchInput] = useState(route.view === 'search' ? route.query : '');
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const playlists = useLibraryStore((s) => s.playlists);
  const favoritesCount = useLibraryStore((s) => s.favorites.length);
  const localCount = useLibraryStore((s) => s.localTracks.length);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const sources = useSettingsStore((s) => s.sources);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate({ view: 'search', query: searchInput.trim() });
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const pl = createPlaylist(newPlaylistName.trim());
    setNewPlaylistName('');
    setCreatingPlaylist(false);
    onNavigate({ view: 'playlist', playlistId: pl.id });
  };

  const enabledOnlineCount =
    Number(sources.audiusEnabled) +
    Number(sources.radioEnabled) +
    Number(sources.itunesEnabled) +
    Number(sources.neteaseCustom.enabled && Boolean(sources.neteaseCustom.baseUrl)) +
    Number(sources.jamendo.enabled && Boolean(sources.jamendo.clientId)) +
    Number(sources.subsonic.enabled && Boolean(sources.subsonic.serverUrl)) +
    Number(sources.jellyfin.enabled && Boolean(sources.jellyfin.serverUrl));

  return (
    <aside className="sidebar" aria-label="主导航">
      <form className="sidebar-search" onSubmit={handleSearchSubmit}>
        <Search size={14} className="sidebar-search-icon" />
        <input
          ref={searchRef}
          id="global-search-input"
          type="text"
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.target.value);
            if (route.view === 'search') {
              onNavigate({ view: 'search', query: e.target.value });
            }
          }}
          placeholder="搜索全源歌曲、艺人、电台..."
          aria-label="全局搜索"
        />
        <span className="sidebar-kbd">⌘K</span>
      </form>

      {/* Discover */}
      <nav className="nav-section">
        <div className="nav-section-header">发现与流媒体</div>
        <button
          id="nav-listen-now"
          className={`nav-item ${route.view === 'listen-now' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'listen-now' })}
        >
          <Home size={16} />
          <span className="nav-item-label">立即收听</span>
        </button>
        <button
          id="nav-browse"
          className={`nav-item ${route.view === 'browse' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'browse' })}
        >
          <Compass size={16} />
          <span className="nav-item-label">浏览与榜单</span>
        </button>
        <button
          id="nav-radio"
          className={`nav-item ${route.view === 'radio' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'radio' })}
        >
          <Radio size={16} />
          <span className="nav-item-label">全球广播</span>
        </button>
      </nav>

      {/* Library */}
      <nav className="nav-section">
        <div className="nav-section-header">我的资料库</div>
        <button
          id="nav-favorites"
          className={`nav-item ${route.view === 'favorites' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'favorites' })}
        >
          <Heart size={16} />
          <span className="nav-item-label">我喜欢的歌曲</span>
          {favoritesCount > 0 && <span className="nav-badge">{favoritesCount}</span>}
        </button>
        <button
          id="nav-recent"
          className={`nav-item ${route.view === 'recent' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'recent' })}
        >
          <Clock size={16} />
          <span className="nav-item-label">最近播放</span>
        </button>
        <button
          id="nav-local"
          className={`nav-item ${route.view === 'local' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'local' })}
        >
          <FileMusic size={16} />
          <span className="nav-item-label">本地无损库</span>
          {localCount > 0 && <span className="nav-badge">{localCount}</span>}
        </button>
        <button
          id="nav-self-hosted"
          className={`nav-item ${route.view === 'self-hosted' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'self-hosted' })}
        >
          <Server size={16} />
          <span className="nav-item-label">私人媒体服务器</span>
        </button>
      </nav>

      {/* Playlists */}
      <nav className="nav-section">
        <div className="nav-section-header">
          <span>自建歌单</span>
          <button
            id="btn-new-playlist-sidebar"
            className="icon-btn"
            style={{ width: 22, height: 22 }}
            onClick={() => setCreatingPlaylist((v) => !v)}
            title="新建歌单"
            aria-label="新建歌单"
          >
            <Plus size={14} />
          </button>
        </div>

        {creatingPlaylist && (
          <form onSubmit={handleCreatePlaylist} style={{ padding: '4px 6px 8px', display: 'flex', gap: 6 }}>
            <input
              id="input-new-playlist-name"
              className="apple-input"
              style={{ height: 30, fontSize: 12.5, flex: 1, minWidth: 0 }}
              placeholder="输入歌单名称..."
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              autoFocus
            />
            <button type="submit" className="primary-btn" style={{ height: 30, padding: '0 10px', fontSize: 12 }}>
              创建
            </button>
          </form>
        )}

        {playlists.map((pl) => (
          <button
            key={pl.id}
            className={`nav-item ${route.view === 'playlist' && route.playlistId === pl.id ? 'active' : ''}`}
            onClick={() => onNavigate({ view: 'playlist', playlistId: pl.id })}
          >
            <ListMusic size={15} />
            <span className="nav-item-label">{pl.name}</span>
            {pl.tracks.length > 0 && <span className="nav-badge">{pl.tracks.length}</span>}
          </button>
        ))}
      </nav>

      {/* Sources & Settings */}
      <nav className="nav-section" style={{ marginTop: 'auto' }}>
        <div className="nav-section-header">数据源与偏好</div>
        <button
          id="nav-sources"
          className={`nav-item ${route.view === 'sources' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'sources' })}
        >
          <Sliders size={16} />
          <span className="nav-item-label">音源管理与设置</span>
          <span className="nav-badge">{enabledOnlineCount} 活跃</span>
        </button>
        <div
          style={{
            marginTop: 6,
            padding: '8px 10px',
            borderRadius: 9,
            background: 'var(--bg-surface)',
            fontSize: 11.5,
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Music2 size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span>{window.sonoraDesktop ? 'Electron 桌面客户端' : 'Web 预览模式 · 代理就绪'}</span>
        </div>
      </nav>
    </aside>
  );
};
