import { create } from 'zustand';
import type { UnifiedPlaylist, UnifiedTrack } from '@/types/music';
import { dbGet, dbSet } from './storage';
import { generateArtworkPlaceholder } from '@/utils/format';

export interface LibraryState {
  hydrated: boolean;
  favorites: UnifiedTrack[];
  playlists: UnifiedPlaylist[];
  recentlyPlayed: UnifiedTrack[];
  localTracks: UnifiedTrack[];

  hydrate: () => Promise<void>;
  toggleFavorite: (track: UnifiedTrack) => boolean;
  isFavorite: (trackId: string) => boolean;
  recordPlay: (track: UnifiedTrack) => void;
  createPlaylist: (name: string, description?: string) => UnifiedPlaylist;
  renamePlaylist: (id: string, name: string, description?: string) => void;
  deletePlaylist: (id: string) => void;
  addTrackToPlaylist: (playlistId: string, track: UnifiedTrack) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  addLocalTracks: (tracks: UnifiedTrack[]) => void;
  removeLocalTrack: (trackId: string) => void;
  clearLocalTracks: () => void;
}

const STORAGE_KEY = 'sonora:library:v1';

function createDefaultPlaylists(): UnifiedPlaylist[] {
  const now = Date.now();
  return [
    {
      id: 'pl:late-night-focus',
      name: '深夜专注 · Late Night Focus',
      description: '适合阅读、写代码与深夜放松的精选旋律。你可以把任意音源的歌曲添加到这里。',
      coverUrl: generateArtworkPlaceholder('Focus', 'night'),
      tracks: [],
      createdAt: now,
      updatedAt: now,
      source: 'user',
    },
    {
      id: 'pl:morning-drive',
      name: '清晨漫游 · Morning Drive',
      description: '轻快通透的流行、独立电子与城市律动。',
      coverUrl: generateArtworkPlaceholder('Drive', 'morning'),
      tracks: [],
      createdAt: now,
      updatedAt: now,
      source: 'user',
    },
  ];
}

function persist(state: LibraryState) {
  // For web blob: URLs, avoid storing dead object URLs across full page reloads while preserving metadata
  const persistableLocal = state.localTracks.filter((t) => !t.streamUrl.startsWith('blob:'));
  void dbSet(STORAGE_KEY, {
    favorites: state.favorites,
    playlists: state.playlists,
    recentlyPlayed: state.recentlyPlayed.slice(0, 60),
    localTracks: persistableLocal,
  });
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  hydrated: false,
  favorites: [],
  playlists: createDefaultPlaylists(),
  recentlyPlayed: [],
  localTracks: [],

  hydrate: async () => {
    const saved = await dbGet<Partial<LibraryState> | null>(STORAGE_KEY, null);
    if (saved) {
      set({
        hydrated: true,
        favorites: saved.favorites || [],
        playlists: saved.playlists && saved.playlists.length > 0 ? saved.playlists : createDefaultPlaylists(),
        recentlyPlayed: saved.recentlyPlayed || [],
        localTracks: saved.localTracks || [],
      });
    } else {
      set({ hydrated: true });
    }
  },

  toggleFavorite: (track) => {
    const exists = get().favorites.some((t) => t.id === track.id);
    const next = exists
      ? get().favorites.filter((t) => t.id !== track.id)
      : [{ ...track, addedAt: Date.now() }, ...get().favorites];
    set({ favorites: next });
    persist(get());
    return !exists;
  },

  isFavorite: (trackId) => get().favorites.some((t) => t.id === trackId),

  recordPlay: (track) => {
    const filtered = get().recentlyPlayed.filter((t) => t.id !== track.id);
    set({
      recentlyPlayed: [{ ...track, addedAt: Date.now() }, ...filtered].slice(0, 60),
    });
    persist(get());
  },

  createPlaylist: (name, description = '') => {
    const clean = name.trim() || '新建歌单';
    const now = Date.now();
    const playlist: UnifiedPlaylist = {
      id: `pl:${now}:${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      description: description.trim(),
      coverUrl: generateArtworkPlaceholder(clean, String(now)),
      tracks: [],
      createdAt: now,
      updatedAt: now,
      source: 'user',
    };
    set((s) => ({ playlists: [playlist, ...s.playlists] }));
    persist(get());
    return playlist;
  },

  renamePlaylist: (id, name, description) => {
    set((s) => ({
      playlists: s.playlists.map((pl) =>
        pl.id === id
          ? {
              ...pl,
              name: name.trim() || pl.name,
              description: description !== undefined ? description : pl.description,
              updatedAt: Date.now(),
            }
          : pl,
      ),
    }));
    persist(get());
  },

  deletePlaylist: (id) => {
    set((s) => ({ playlists: s.playlists.filter((pl) => pl.id !== id) }));
    persist(get());
  },

  addTrackToPlaylist: (playlistId, track) => {
    set((s) => ({
      playlists: s.playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.tracks.some((t) => t.id === track.id)) return pl;
        const nextTracks = [...pl.tracks, { ...track, addedAt: Date.now() }];
        return {
          ...pl,
          tracks: nextTracks,
          coverUrl: pl.tracks.length === 0 && track.coverUrl ? track.coverUrl : pl.coverUrl,
          updatedAt: Date.now(),
        };
      }),
    }));
    persist(get());
  },

  removeTrackFromPlaylist: (playlistId, trackId) => {
    set((s) => ({
      playlists: s.playlists.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              tracks: pl.tracks.filter((t) => t.id !== trackId),
              updatedAt: Date.now(),
            }
          : pl,
      ),
    }));
    persist(get());
  },

  addLocalTracks: (tracks) => {
    set((s) => {
      const map = new Map(s.localTracks.map((t) => [t.id, t]));
      for (const t of tracks) {
        map.set(t.id, { ...t, addedAt: t.addedAt || Date.now() });
      }
      return { localTracks: Array.from(map.values()) };
    });
    persist(get());
  },

  removeLocalTrack: (trackId) => {
    set((s) => ({ localTracks: s.localTracks.filter((t) => t.id !== trackId) }));
    persist(get());
  },

  clearLocalTracks: () => {
    set({ localTracks: [] });
    persist(get());
  },
}));
