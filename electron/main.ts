import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  net,
  protocol,
  screen,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { parseBuffer } from 'music-metadata';

const SUPPORTED_AUDIO_EXTS = new Set([
  '.mp3',
  '.flac',
  '.wav',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus',
  '.webm',
  '.alac',
]);

let mainWindow: BrowserWindow | null = null;
let lyricsWindow: BrowserWindow | null = null;
let normalBounds = { width: 1280, height: 820 };
let isMiniMode = false;

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'sonora-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.mp3': 'audio/mpeg',
    '.flac': 'audio/flac',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
    '.ogg': 'audio/ogg',
    '.opus': 'audio/opus',
    '.webm': 'audio/webm',
    '.alac': 'audio/mp4',
  };
  return map[ext] || 'application/octet-stream';
}

function registerLocalMediaProtocol(): void {
  protocol.handle('sonora-media', async (request) => {
    try {
      const url = new URL(request.url);
      const rawPath = url.searchParams.get('path');
      if (!rawPath || !fs.existsSync(rawPath)) {
        return new Response('File not found', { status: 404 });
      }

      const stat = fs.statSync(rawPath);
      const fileSize = stat.size;
      const mimeType = getMimeType(rawPath);
      const rangeHeader = request.headers.get('range');

      if (rangeHeader) {
        const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
        const start = match && match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match && match[2] ? Number.parseInt(match[2], 10) : fileSize - 1;
        const clampedEnd = Math.min(end, fileSize - 1);
        const chunkSize = clampedEnd - start + 1;
        const nodeStream = fs.createReadStream(rawPath, { start, end: clampedEnd });
        const webStream = Readable.toWeb(nodeStream) as ReadableStream;

        return new Response(webStream, {
          status: 206,
          headers: {
            'Content-Type': mimeType,
            'Content-Length': String(chunkSize),
            'Content-Range': `bytes ${start}-${clampedEnd}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Access-Control-Allow-Origin': '*',
          },
        });
      }

      const nodeStream = fs.createReadStream(rawPath);
      const webStream = Readable.toWeb(nodeStream) as ReadableStream;
      return new Response(webStream, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Content-Length': String(fileSize),
          'Accept-Ranges': 'bytes',
          'Access-Control-Allow-Origin': '*',
        },
      });
    } catch (err) {
      return new Response(`Media protocol error: ${String(err)}`, { status: 500 });
    }
  });
}

function getRendererEntryUrl(hashRoute = ''): string {
  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  if (!app.isPackaged) {
    return hashRoute ? `${devUrl}/#${hashRoute}` : devUrl;
  }
  const indexHtml = path.join(__dirname, '../dist/index.html');
  return hashRoute ? `file://${indexHtml}#${hashRoute}` : `file://${indexHtml}`;
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: normalBounds.width,
    height: normalBounds.height,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#ffffff',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 16, y: 18 },
    vibrancy: process.platform === 'darwin' ? 'sidebar' : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  mainWindow.loadURL(getRendererEntryUrl());
  mainWindow.on('closed', () => {
    mainWindow = null;
    if (lyricsWindow && !lyricsWindow.isDestroyed()) {
      lyricsWindow.close();
    }
  });
}

function toggleDesktopLyricsWindow(show?: boolean): boolean {
  if (lyricsWindow && !lyricsWindow.isDestroyed()) {
    if (show === false || (show === undefined && lyricsWindow.isVisible())) {
      lyricsWindow.hide();
      return false;
    }
    lyricsWindow.showInactive();
    return true;
  }

  if (show === false) return false;

  const { workArea } = screen.getPrimaryDisplay();
  const width = 760;
  const height = 112;
  lyricsWindow = new BrowserWindow({
    width,
    height,
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: Math.round(workArea.y + workArea.height - height - 28),
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  lyricsWindow.setAlwaysOnTop(true, 'floating');
  lyricsWindow.loadURL(getRendererEntryUrl('/desktop-lyrics'));
  lyricsWindow.on('closed', () => {
    lyricsWindow = null;
  });
  return true;
}

async function scanAudioDirectory(rootDir: string) {
  const foundPaths: string[] = [];

  const walk = (dir: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (SUPPORTED_AUDIO_EXTS.has(ext)) {
          foundPaths.push(fullPath);
        }
      }
    }
  };

  walk(rootDir);

  const tracks = [];
  for (const filePath of foundPaths) {
    try {
      const fileBuf = fs.readFileSync(filePath);
      const metadata = await parseBuffer(fileBuf, { mimeType: getMimeType(filePath) }, { duration: true });
      const { common, format } = metadata;
      const baseName = path.basename(filePath, path.extname(filePath));
      const ext = path.extname(filePath).toLowerCase().replace('.', '').toUpperCase();

      let coverUrl = '';
      if (common.picture && common.picture.length > 0) {
        const pic = common.picture[0];
        const b64 = Buffer.from(pic.data).toString('base64');
        coverUrl = `data:${pic.format || 'image/jpeg'};base64,${b64}`;
      }

      // Check sibling .lrc file
      const lrcPath = filePath.replace(/\.[^/.]+$/, '.lrc');
      let lrcContent: string | undefined;
      if (fs.existsSync(lrcPath)) {
        try {
          lrcContent = fs.readFileSync(lrcPath, 'utf-8');
        } catch {
          // Ignore unreadable sidecar lrc
        }
      }

      const sampleRate = format.sampleRate || 44100;
      const bitsPerSample = format.bitsPerSample || 16;
      const isLossless = Boolean(format.lossless) || ext === 'FLAC' || ext === 'WAV' || ext === 'ALAC';
      const qualityBadge =
        isLossless && (sampleRate > 48000 || bitsPerSample > 16)
          ? 'Hi-Res'
          : isLossless
            ? 'Lossless'
            : '320k';

      tracks.push({
        id: `local:${Buffer.from(filePath).toString('base64url')}`,
        title: common.title || baseName,
        artist: common.artist || common.albumartist || '未知艺人',
        album: common.album || '本地音乐',
        duration: Math.round(format.duration || 0),
        coverUrl,
        streamUrl: `sonora-media://local?path=${encodeURIComponent(filePath)}`,
        source: 'local',
        qualityBadge,
        filePath,
        format: ext,
        bitrate: format.bitrate ? Math.round(format.bitrate / 1000) : undefined,
        sampleRate,
        localLrc: lrcContent,
      });
    } catch {
      const baseName = path.basename(filePath, path.extname(filePath));
      tracks.push({
        id: `local:${Buffer.from(filePath).toString('base64url')}`,
        title: baseName,
        artist: '未知艺人',
        album: '本地音乐',
        duration: 0,
        coverUrl: '',
        streamUrl: `sonora-media://local?path=${encodeURIComponent(filePath)}`,
        source: 'local',
        qualityBadge: 'AAC',
        filePath,
      });
    }
  }

  return tracks;
}

function registerIpcHandlers(): void {
  ipcMain.handle('sonora:select-music-folder', async () => {
    if (!mainWindow) return { canceled: true, folderPath: null, tracks: [] };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择本地音乐文件夹',
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, folderPath: null, tracks: [] };
    }
    const folderPath = result.filePaths[0];
    const tracks = await scanAudioDirectory(folderPath);
    return { canceled: false, folderPath, tracks };
  });

  ipcMain.handle('sonora:scan-folder', async (_event, folderPath: string) => {
    if (!folderPath || !fs.existsSync(folderPath)) return [];
    return scanAudioDirectory(folderPath);
  });

  ipcMain.handle(
    'sonora:proxy-fetch',
    async (_event, url: string, headers?: Record<string, string>) => {
      const response = await net.fetch(url, {
        headers: {
          'User-Agent': 'SonoraMusicPlayer/1.0',
          ...(headers || {}),
        },
      });
      const text = await response.text();
      return {
        ok: response.ok,
        status: response.status,
        contentType: response.headers.get('content-type') || '',
        body: text,
      };
    },
  );

  ipcMain.handle('sonora:toggle-desktop-lyrics', (_event, show?: boolean) => {
    return toggleDesktopLyricsWindow(show);
  });

  ipcMain.on('sonora:desktop-lyrics-update', (_event, payload: unknown) => {
    if (lyricsWindow && !lyricsWindow.isDestroyed()) {
      lyricsWindow.webContents.send('sonora:lyrics-payload', payload);
    }
  });

  ipcMain.handle('sonora:set-lyrics-ignore-mouse', (_event, ignore: boolean) => {
    if (lyricsWindow && !lyricsWindow.isDestroyed()) {
      lyricsWindow.setIgnoreMouseEvents(ignore, { forward: true });
    }
    return ignore;
  });

  ipcMain.handle('sonora:set-mini-mode', (_event, mini: boolean) => {
    if (!mainWindow) return false;
    isMiniMode = mini;
    if (mini) {
      const bounds = mainWindow.getBounds();
      normalBounds = { width: bounds.width, height: bounds.height };
      mainWindow.setMinimumSize(340, 124);
      mainWindow.setSize(380, 148, true);
      mainWindow.setAlwaysOnTop(true, 'floating');
    } else {
      mainWindow.setAlwaysOnTop(false);
      mainWindow.setMinimumSize(960, 640);
      mainWindow.setSize(normalBounds.width, normalBounds.height, true);
    }
    return isMiniMode;
  });

  ipcMain.on('sonora:window-control', (_event, action: 'minimize' | 'maximize' | 'close') => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    else if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    } else if (action === 'close') mainWindow.close();
  });
}

function registerMediaShortcuts(): void {
  const bind = (accelerator: string, command: string) => {
    try {
      globalShortcut.register(accelerator, () => {
        mainWindow?.webContents.send('sonora:media-command', command);
      });
    } catch {
      // Shortcut may already be occupied by OS
    }
  };
  bind('MediaPlayPause', 'togglePlay');
  bind('MediaNextTrack', 'next');
  bind('MediaPreviousTrack', 'prev');
  bind('CommandOrControl+Shift+L', 'toggleDesktopLyrics');
}

app.whenReady().then(() => {
  registerLocalMediaProtocol();
  registerIpcHandlers();
  createMainWindow();
  registerMediaShortcuts();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
