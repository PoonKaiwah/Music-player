import { create } from 'zustand';
import type { LyricsResult, UnifiedTrack } from '@/types/music';
import { audioEngine } from '@/engine/audioEngine';
import { fetchLyricsForTrack, findActiveLyricIndex } from '@/engine/lyricsEngine';
import { resolveTrackStreamUrl } from '@/providers/providerManager';
import { useLibraryStore } from './libraryStore';
import { useSettingsStore } from './settingsStore';

export type RepeatMode = 'off' | 'all' | 'one';

export interface PlayerState {
  currentTrack: UnifiedTrack | null;
  queue: UnifiedTrack[];
  queueIndex: number;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  errorMessage: string | null;

  // Lyrics state
  lyrics: LyricsResult;
  lyricsLoading: boolean;
  lyricOffsetSeconds: number;
  showTranslation: boolean;

  // UI overlays & modes
  immersiveOpen: boolean;
  queueDrawerOpen: boolean;
  eqOpen: boolean;
  miniMode: boolean;
  desktopLyricsOpen: boolean;
  sleepTimerEndAt: number | null;
  sleepAfterTrack: boolean;

  // Actions
  initAudioBindings: () => void;
  playTrack: (track: UnifiedTrack, newQueue?: UnifiedTrack[]) => Promise<void>;
  playQueueAt: (index: number) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: (userTriggered?: boolean) => Promise<void>;
  prevTrack: () => Promise<void>;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  addNextInQueue: (track: UnifiedTrack) => void;
  appendToQueue: (track: UnifiedTrack) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;

  setImmersiveOpen: (open: boolean) => void;
  setQueueDrawerOpen: (open: boolean) => void;
  setEqOpen: (open: boolean) => void;
  toggleMiniMode: () => Promise<void>;
  toggleDesktopLyrics: () => Promise<void>;
  adjustLyricOffset: (delta: number) => void;
  setShowTranslation: (show: boolean) => void;
  setSleepTimer: (minutes: number | 'track' | null) => void;
  clearError: () => void;
}

export function computeNextQueueIndex(
  queueLength: number,
  currentIndex: number,
  shuffle: boolean,
  repeatMode: RepeatMode,
  userTriggered = false,
): number {
  if (queueLength <= 0) return -1;
  if (!userTriggered && repeatMode === 'one') return currentIndex;
  if (shuffle && queueLength > 1) {
    let next = currentIndex;
    let guard = 0;
    while (next === currentIndex && guard < 10) {
      next = Math.floor(Math.random() * queueLength);
      guard++;
    }
    return next;
  }
  const next = currentIndex + 1;
  if (next < queueLength) return next;
  return repeatMode === 'all' ? 0 : -1;
}

let sleepTimerHandle: ReturnType<typeof setTimeout> | null = null;
let bindingsInitialized = false;

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrack: null,
  queue: [],
  queueIndex: -1,
  isPlaying: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
  volume: 0.82,
  muted: false,
  shuffle: false,
  repeatMode: 'all',
  errorMessage: null,

  lyrics: { synced: false, lines: [], source: 'none' },
  lyricsLoading: false,
  lyricOffsetSeconds: 0,
  showTranslation: true,

  immersiveOpen: false,
  queueDrawerOpen: false,
  eqOpen: false,
  miniMode: false,
  desktopLyricsOpen: false,
  sleepTimerEndAt: null,
  sleepAfterTrack: false,

  initAudioBindings: () => {
    if (bindingsInitialized) return;
    bindingsInitialized = true;

    audioEngine.bindEvents({
      onTimeUpdate: (currentTime, duration) => {
        const state = get();
        set({
          currentTime,
          duration: duration > 0 ? duration : state.currentTrack?.duration || 0,
        });

        // Push active lyric line to Electron floating desktop lyrics window
        if (state.desktopLyricsOpen && window.sonoraDesktop && state.currentTrack) {
          const idx = findActiveLyricIndex(state.lyrics.lines, currentTime, state.lyricOffsetSeconds);
          const cur = idx >= 0 ? state.lyrics.lines[idx] : null;
          const nxt = idx >= 0 && idx + 1 < state.lyrics.lines.length ? state.lyrics.lines[idx + 1] : null;
          window.sonoraDesktop.sendDesktopLyricsUpdate({
            title: state.currentTrack.title,
            artist: state.currentTrack.artist,
            currentLine: cur?.text || state.currentTrack.title,
            nextLine: nxt?.text || state.currentTrack.artist,
            translation: cur?.translation,
            isPlaying: state.isPlaying,
          });
        }
      },
      onPlayStateChange: (isPlaying) => {
        set({ isPlaying });
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
        }
      },
      onLoadingChange: (isLoading) => set({ isLoading }),
      onError: (message) => set({ errorMessage: message, isPlaying: false, isLoading: false }),
      onEnded: () => {
        const s = get();
        if (s.sleepAfterTrack) {
          set({ sleepAfterTrack: false, isPlaying: false });
          return;
        }
        void s.nextTrack(false);
      },
    });

    // OS Media Session controls (macOS Control Center / Windows SMTC / Keyboard Media Keys)
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => void get().togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => void get().togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => void get().prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => void get().nextTrack(true));
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') get().seekTo(details.seekTime);
      });
    }

    // Electron global shortcuts
    if (typeof window !== 'undefined' && window.sonoraDesktop) {
      window.sonoraDesktop.onMediaCommand((cmd) => {
        if (cmd === 'togglePlay') void get().togglePlay();
        else if (cmd === 'next') void get().nextTrack(true);
        else if (cmd === 'prev') void get().prevTrack();
        else if (cmd === 'toggleDesktopLyrics') void get().toggleDesktopLyrics();
      });
    }
  },

  playTrack: async (track, newQueue) => {
    get().initAudioBindings();
    let queue = get().queue;
    let queueIndex = get().queueIndex;

    if (newQueue && newQueue.length > 0) {
      queue = [...newQueue];
      queueIndex = queue.findIndex((t) => t.id === track.id);
      if (queueIndex < 0) {
        queue = [track, ...queue];
        queueIndex = 0;
      }
    } else {
      const existingIdx = queue.findIndex((t) => t.id === track.id);
      if (existingIdx >= 0) {
        queueIndex = existingIdx;
      } else {
        queue = [...queue, track];
        queueIndex = queue.length - 1;
      }
    }

    set({
      currentTrack: track,
      queue,
      queueIndex,
      currentTime: 0,
      duration: track.duration || 0,
      isLoading: true,
      errorMessage: null,
      lyrics: { synced: false, lines: [], source: 'none' },
      lyricsLoading: !track.isLive,
      lyricOffsetSeconds: 0,
    });

    useLibraryStore.getState().recordPlay(track);

    // Update OS MediaSession metadata
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork: track.coverUrl ? [{ src: track.coverUrl, sizes: '512x512', type: 'image/jpeg' }] : [],
      });
    }

    const configs = useSettingsStore.getState().sources;

    // Fetch synced lyrics concurrently without blocking audio playback
    if (!track.isLive) {
      void fetchLyricsForTrack(track, configs).then((lyrics) => {
        if (get().currentTrack?.id === track.id) {
          set({ lyrics, lyricsLoading: false });
        }
      });
    }

    try {
      const resolvedUrl = await resolveTrackStreamUrl(track, configs);
      if (!resolvedUrl) {
        set({
          isLoading: false,
          isPlaying: false,
          errorMessage: '未获取到可播放的音频流地址，请检查数据源配置或切换其他曲目。',
        });
        return;
      }
      await audioEngine.playUrl(resolvedUrl, { isLive: track.isLive });
    } catch (err) {
      set({
        isLoading: false,
        isPlaying: false,
        errorMessage: err instanceof Error ? err.message : '音频播放出错',
      });
    }
  },

  playQueueAt: async (index) => {
    const queue = get().queue;
    if (index < 0 || index >= queue.length) return;
    await get().playTrack(queue[index]);
  },

  togglePlay: async () => {
    const s = get();
    if (!s.currentTrack) {
      if (s.queue.length > 0) {
        await s.playQueueAt(Math.max(0, s.queueIndex));
      }
      return;
    }
    if (s.isPlaying) {
      audioEngine.pause();
    } else {
      await audioEngine.resume();
    }
  },

  nextTrack: async (userTriggered = true) => {
    const s = get();
    if (s.queue.length === 0) return;
    const nextIdx = computeNextQueueIndex(
      s.queue.length,
      s.queueIndex,
      s.shuffle,
      s.repeatMode,
      userTriggered,
    );
    if (nextIdx < 0) {
      audioEngine.pause();
      set({ isPlaying: false });
      return;
    }
    if (nextIdx === s.queueIndex && s.repeatMode === 'one' && !userTriggered) {
      audioEngine.seek(0);
      await audioEngine.resume();
      return;
    }
    await s.playQueueAt(nextIdx);
  },

  prevTrack: async () => {
    const s = get();
    if (s.queue.length === 0) return;
    if (s.currentTime > 3 && !s.currentTrack?.isLive) {
      audioEngine.seek(0);
      return;
    }
    const prevIdx = s.queueIndex > 0 ? s.queueIndex - 1 : s.queue.length - 1;
    await s.playQueueAt(prevIdx);
  },

  seekTo: (seconds) => {
    audioEngine.seek(seconds);
    set({ currentTime: seconds });
  },

  setVolume: (vol) => {
    const clamped = Math.max(0, Math.min(1, vol));
    audioEngine.setVolume(clamped);
    if (clamped > 0 && get().muted) {
      audioEngine.setMuted(false);
      set({ volume: clamped, muted: false });
    } else {
      set({ volume: clamped });
    }
  },

  toggleMute: () => {
    const next = !get().muted;
    audioEngine.setMuted(next);
    set({ muted: next });
  },

  toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),

  cycleRepeatMode: () =>
    set((s) => ({
      repeatMode: s.repeatMode === 'off' ? 'all' : s.repeatMode === 'all' ? 'one' : 'off',
    })),

  addNextInQueue: (track) =>
    set((s) => {
      const insertAt = s.queueIndex >= 0 ? s.queueIndex + 1 : 0;
      const filtered = s.queue.filter((t) => t.id !== track.id);
      const safeIndex = Math.min(insertAt, filtered.length);
      filtered.splice(safeIndex, 0, track);
      const nextQueueIndex = s.currentTrack
        ? filtered.findIndex((t) => t.id === s.currentTrack?.id)
        : -1;
      return { queue: filtered, queueIndex: nextQueueIndex };
    }),

  appendToQueue: (track) =>
    set((s) => {
      if (s.queue.some((t) => t.id === track.id)) return s;
      return { queue: [...s.queue, track] };
    }),

  removeFromQueue: (index) =>
    set((s) => {
      if (index < 0 || index >= s.queue.length) return s;
      const next = [...s.queue];
      next.splice(index, 1);
      const nextIndex = s.currentTrack
        ? next.findIndex((t) => t.id === s.currentTrack?.id)
        : -1;
      return { queue: next, queueIndex: nextIndex };
    }),

  reorderQueue: (fromIndex, toIndex) =>
    set((s) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= s.queue.length ||
        toIndex >= s.queue.length ||
        fromIndex === toIndex
      ) {
        return s;
      }
      const next = [...s.queue];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      const nextIndex = s.currentTrack
        ? next.findIndex((t) => t.id === s.currentTrack?.id)
        : -1;
      return { queue: next, queueIndex: nextIndex };
    }),

  clearQueue: () =>
    set((s) => ({
      queue: s.currentTrack ? [s.currentTrack] : [],
      queueIndex: s.currentTrack ? 0 : -1,
    })),

  setImmersiveOpen: (open) => set({ immersiveOpen: open }),
  setQueueDrawerOpen: (open) => set({ queueDrawerOpen: open }),
  setEqOpen: (open) => set({ eqOpen: open }),

  toggleMiniMode: async () => {
    const next = !get().miniMode;
    if (window.sonoraDesktop?.setMiniMode) {
      await window.sonoraDesktop.setMiniMode(next);
    }
    set({ miniMode: next, immersiveOpen: false, queueDrawerOpen: false });
  },

  toggleDesktopLyrics: async () => {
    if (window.sonoraDesktop?.toggleDesktopLyrics) {
      const open = await window.sonoraDesktop.toggleDesktopLyrics();
      set({ desktopLyricsOpen: open });
    } else {
      set((s) => ({ desktopLyricsOpen: !s.desktopLyricsOpen }));
    }
  },

  adjustLyricOffset: (delta) =>
    set((s) => ({ lyricOffsetSeconds: Math.round((s.lyricOffsetSeconds + delta) * 10) / 10 })),

  setShowTranslation: (show) => set({ showTranslation: show }),

  setSleepTimer: (minutes) => {
    if (sleepTimerHandle) {
      clearTimeout(sleepTimerHandle);
      sleepTimerHandle = null;
    }
    if (minutes === null) {
      set({ sleepTimerEndAt: null, sleepAfterTrack: false });
      return;
    }
    if (minutes === 'track') {
      set({ sleepTimerEndAt: null, sleepAfterTrack: true });
      return;
    }
    const endAt = Date.now() + minutes * 60_000;
    set({ sleepTimerEndAt: endAt, sleepAfterTrack: false });
    sleepTimerHandle = setTimeout(() => {
      audioEngine.pause();
      set({ sleepTimerEndAt: null, isPlaying: false });
    }, minutes * 60_000);
  },

  clearError: () => set({ errorMessage: null }),
}));
