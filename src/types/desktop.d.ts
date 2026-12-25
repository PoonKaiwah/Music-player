import type { UnifiedTrack } from './music';

export interface DesktopLyricsPayload {
  title: string;
  artist: string;
  currentLine: string;
  nextLine: string;
  translation?: string;
  isPlaying: boolean;
}

export interface SonoraDesktopBridge {
  isDesktop: boolean;
  platform: string;
  selectMusicFolder: () => Promise<{
    canceled: boolean;
    folderPath: string | null;
    tracks: UnifiedTrack[];
  }>;
  scanFolder: (folderPath: string) => Promise<UnifiedTrack[]>;
  proxyFetch: (
    url: string,
    headers?: Record<string, string>,
  ) => Promise<{
    ok: boolean;
    status: number;
    contentType: string;
    body: string;
  }>;
  toggleDesktopLyrics: (show?: boolean) => Promise<boolean>;
  sendDesktopLyricsUpdate: (payload: DesktopLyricsPayload) => void;
  onDesktopLyricsUpdate: (cb: (payload: DesktopLyricsPayload) => void) => () => void;
  setLyricsIgnoreMouse: (ignore: boolean) => Promise<boolean>;
  setMiniMode: (mini: boolean) => Promise<boolean>;
  windowControl: (action: 'minimize' | 'maximize' | 'close') => void;
  onMediaCommand: (cb: (command: string) => void) => () => void;
}

declare global {
  interface Window {
    sonoraDesktop?: SonoraDesktopBridge;
  }
}

export {};
