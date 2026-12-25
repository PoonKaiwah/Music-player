import { create } from 'zustand';
import type { SourceConfigs } from '@/types/music';
import { EQ_PRESETS, audioEngine } from '@/engine/audioEngine';
import { dbGet, dbSet } from './storage';

export type ThemeMode = 'light' | 'dark';

export interface SettingsState {
  hydrated: boolean;
  theme: ThemeMode;
  crossfadeSeconds: number;
  playbackRate: number;
  eqEnabled: boolean;
  eqPresetId: string;
  eqGains: number[];
  showVisualizer: boolean;
  sources: SourceConfigs;

  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
  setCrossfadeSeconds: (sec: number) => void;
  setPlaybackRate: (rate: number) => void;
  setEqEnabled: (enabled: boolean) => void;
  setEqPreset: (presetId: string) => void;
  setEqBandGain: (bandIndex: number, gain: number) => void;
  setShowVisualizer: (show: boolean) => void;
  updateSources: (patch: Partial<SourceConfigs>) => void;
}

export const DEFAULT_SOURCES: SourceConfigs = {
  audiusEnabled: true,
  radioEnabled: true,
  itunesEnabled: true,
  subsonic: {
    enabled: false,
    serverUrl: '',
    username: '',
    password: '',
    label: 'Navidrome 私人曲库',
  },
  jellyfin: {
    enabled: false,
    serverUrl: '',
    apiKey: '',
    userId: '',
  },
  neteaseCustom: {
    enabled: false,
    baseUrl: '',
  },
  jamendo: {
    enabled: false,
    clientId: '',
  },
  localFolders: [],
};

const STORAGE_KEY = 'sonora:settings:v1';

function persist(state: SettingsState) {
  const payload = {
    theme: state.theme,
    crossfadeSeconds: state.crossfadeSeconds,
    playbackRate: state.playbackRate,
    eqEnabled: state.eqEnabled,
    eqPresetId: state.eqPresetId,
    eqGains: state.eqGains,
    showVisualizer: state.showVisualizer,
    sources: state.sources,
  };
  void dbSet(STORAGE_KEY, payload);
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  hydrated: false,
  theme: 'light',
  crossfadeSeconds: 3,
  playbackRate: 1,
  eqEnabled: true,
  eqPresetId: 'flat',
  eqGains: [...EQ_PRESETS[0].gains],
  showVisualizer: true,
  sources: DEFAULT_SOURCES,

  hydrate: async () => {
    const saved = await dbGet<Partial<SettingsState> | null>(STORAGE_KEY, null);
    if (saved) {
      const mergedSources: SourceConfigs = {
        ...DEFAULT_SOURCES,
        ...(saved.sources || {}),
        subsonic: { ...DEFAULT_SOURCES.subsonic, ...(saved.sources?.subsonic || {}) },
        jellyfin: { ...DEFAULT_SOURCES.jellyfin, ...(saved.sources?.jellyfin || {}) },
        neteaseCustom: { ...DEFAULT_SOURCES.neteaseCustom, ...(saved.sources?.neteaseCustom || {}) },
        jamendo: { ...DEFAULT_SOURCES.jamendo, ...(saved.sources?.jamendo || {}) },
      };
      set({
        hydrated: true,
        theme: saved.theme || 'light',
        crossfadeSeconds: saved.crossfadeSeconds ?? 3,
        playbackRate: saved.playbackRate ?? 1,
        eqEnabled: saved.eqEnabled ?? true,
        eqPresetId: saved.eqPresetId || 'flat',
        eqGains: Array.isArray(saved.eqGains) && saved.eqGains.length === 10 ? saved.eqGains : [...EQ_PRESETS[0].gains],
        showVisualizer: saved.showVisualizer ?? true,
        sources: mergedSources,
      });
      const s = get();
      audioEngine.setCrossfade(s.crossfadeSeconds);
      audioEngine.setPlaybackRate(s.playbackRate);
      audioEngine.setEqEnabled(s.eqEnabled);
      audioEngine.setEqGains(s.eqGains);
    } else {
      set({ hydrated: true });
    }
  },

  setTheme: (theme) => {
    set({ theme });
    persist(get());
  },

  setCrossfadeSeconds: (sec) => {
    const clamped = Math.max(0, Math.min(12, Math.round(sec)));
    audioEngine.setCrossfade(clamped);
    set({ crossfadeSeconds: clamped });
    persist(get());
  },

  setPlaybackRate: (rate) => {
    audioEngine.setPlaybackRate(rate);
    set({ playbackRate: rate });
    persist(get());
  },

  setEqEnabled: (enabled) => {
    audioEngine.setEqEnabled(enabled);
    set({ eqEnabled: enabled });
    persist(get());
  },

  setEqPreset: (presetId) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    audioEngine.setEqGains(preset.gains);
    set({ eqPresetId: presetId, eqGains: [...preset.gains] });
    persist(get());
  },

  setEqBandGain: (bandIndex, gain) => {
    const next = [...get().eqGains];
    next[bandIndex] = Math.max(-12, Math.min(12, gain));
    audioEngine.setEqGains(next);
    set({ eqPresetId: 'custom', eqGains: next });
    persist(get());
  },

  setShowVisualizer: (show) => {
    set({ showVisualizer: show });
    persist(get());
  },

  updateSources: (patch) => {
    set((state) => ({
      sources: {
        ...state.sources,
        ...patch,
      },
    }));
    persist(get());
  },
}));
