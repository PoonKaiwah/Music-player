import { contextBridge, ipcRenderer } from 'electron';

export interface DesktopLyricsPayload {
  title: string;
  artist: string;
  currentLine: string;
  nextLine: string;
  translation?: string;
  isPlaying: boolean;
}

const api = {
  isDesktop: true,
  platform: process.platform,
  selectMusicFolder: () => ipcRenderer.invoke('sonora:select-music-folder'),
  scanFolder: (folderPath: string) => ipcRenderer.invoke('sonora:scan-folder', folderPath),
  proxyFetch: (url: string, headers?: Record<string, string>) =>
    ipcRenderer.invoke('sonora:proxy-fetch', url, headers),
  toggleDesktopLyrics: (show?: boolean) => ipcRenderer.invoke('sonora:toggle-desktop-lyrics', show),
  sendDesktopLyricsUpdate: (payload: DesktopLyricsPayload) =>
    ipcRenderer.send('sonora:desktop-lyrics-update', payload),
  onDesktopLyricsUpdate: (cb: (payload: DesktopLyricsPayload) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: DesktopLyricsPayload) => cb(payload);
    ipcRenderer.on('sonora:lyrics-payload', handler);
    return () => ipcRenderer.removeListener('sonora:lyrics-payload', handler);
  },
  setLyricsIgnoreMouse: (ignore: boolean) =>
    ipcRenderer.invoke('sonora:set-lyrics-ignore-mouse', ignore),
  setMiniMode: (mini: boolean) => ipcRenderer.invoke('sonora:set-mini-mode', mini),
  windowControl: (action: 'minimize' | 'maximize' | 'close') =>
    ipcRenderer.send('sonora:window-control', action),
  onMediaCommand: (cb: (command: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, command: string) => cb(command);
    ipcRenderer.on('sonora:media-command', handler);
    return () => ipcRenderer.removeListener('sonora:media-command', handler);
  },
};

contextBridge.exposeInMainWorld('sonoraDesktop', api);
