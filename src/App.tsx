import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { TopPlayerBar } from '@/components/TopPlayerBar';
import { Sidebar, type NavRoute } from '@/components/Sidebar';
import { ImmersiveLyricsView } from '@/components/ImmersiveLyricsView';
import { QueueDrawer } from '@/components/QueueDrawer';
import { EqualizerPopover } from '@/components/EqualizerPopover';
import { DesktopLyricsOverlay, MiniPlayer } from '@/components/MiniPlayer';
import { ListenNowPage } from '@/pages/ListenNowPage';
import { BrowsePage } from '@/pages/BrowsePage';
import { RadioPage } from '@/pages/RadioPage';
import { SearchPage } from '@/pages/SearchPage';
import {
  FavoritesPage,
  LocalMusicPage,
  PlaylistPage,
  RecentPage,
  SelfHostedPage,
} from '@/pages/LibraryPages';
import { SourcesSettingsPage } from '@/pages/SourcesSettingsPage';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';

export const App: React.FC = () => {
  const [route, setRoute] = useState<NavRoute>({ view: 'listen-now' });

  const hydrateLibrary = useLibraryStore((s) => s.hydrate);
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const theme = useSettingsStore((s) => s.theme);

  const initAudioBindings = usePlayerStore((s) => s.initAudioBindings);
  const miniMode = usePlayerStore((s) => s.miniMode);
  const errorMessage = usePlayerStore((s) => s.errorMessage);
  const clearError = usePlayerStore((s) => s.clearError);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const prevTrack = usePlayerStore((s) => s.prevTrack);
  const seekTo = usePlayerStore((s) => s.seekTo);

  // Separate transparent window route for Electron floating desktop lyrics
  if (typeof window !== 'undefined' && window.location.hash === '#/desktop-lyrics') {
    return <DesktopLyricsOverlay />;
  }

  useEffect(() => {
    void hydrateSettings();
    void hydrateLibrary();
    initAudioBindings();
  }, [hydrateSettings, hydrateLibrary, initAudioBindings]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'ArrowRight') {
        e.preventDefault();
        void nextTrack(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'ArrowLeft') {
        e.preventDefault();
        void prevTrack();
      } else if (e.key === 'ArrowRight') {
        const cur = usePlayerStore.getState().currentTime;
        seekTo(cur + 5);
      } else if (e.key === 'ArrowLeft') {
        const cur = usePlayerStore.getState().currentTime;
        seekTo(Math.max(0, cur - 5));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, nextTrack, prevTrack, seekTo]);

  if (miniMode) {
    return <MiniPlayer />;
  }

  return (
    <div className="app-shell">
      <TopPlayerBar />
      <Sidebar route={route} onNavigate={setRoute} />

      <main className="main-viewport">
        {route.view === 'listen-now' && <ListenNowPage onNavigate={setRoute} />}
        {route.view === 'browse' && <BrowsePage />}
        {route.view === 'radio' && <RadioPage />}
        {route.view === 'search' && (
          <SearchPage
            initialQuery={route.query}
            onQueryChange={(q) => setRoute({ view: 'search', query: q })}
          />
        )}
        {route.view === 'favorites' && <FavoritesPage />}
        {route.view === 'recent' && <RecentPage />}
        {route.view === 'local' && <LocalMusicPage />}
        {route.view === 'self-hosted' && <SelfHostedPage onNavigate={setRoute} />}
        {route.view === 'playlist' && (
          <PlaylistPage
            playlistId={route.playlistId}
            onDeleted={() => setRoute({ view: 'listen-now' })}
          />
        )}
        {route.view === 'sources' && <SourcesSettingsPage />}
      </main>

      <QueueDrawer />
      <EqualizerPopover />
      <ImmersiveLyricsView />

      {errorMessage && (
        <div className="toast-banner" role="alert">
          <AlertCircle size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{errorMessage}</span>
          <button className="icon-btn" style={{ width: 24, height: 24 }} onClick={clearError} aria-label="关闭提示">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
};
