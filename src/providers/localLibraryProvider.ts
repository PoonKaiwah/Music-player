import { parseBlob } from 'music-metadata';
import type { UnifiedTrack } from '@/types/music';
import { generateArtworkPlaceholder } from '@/utils/format';

const AUDIO_EXT_RE = /\.(mp3|flac|wav|m4a|aac|ogg|opus|webm|alac)$/i;

function bytesToDataUrl(data: Uint8Array, mime: string): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < data.length; i += chunk) {
    binary += String.fromCharCode(...data.subarray(i, i + chunk));
  }
  return `data:${mime || 'image/jpeg'};base64,${btoa(binary)}`;
}

/**
 * Parses uploaded or dropped browser File objects (MP3, FLAC, WAV, M4A, OGG + sidecar .lrc)
 * into UnifiedTracks with embedded artwork and audio quality badges.
 */
export async function importBrowserAudioFiles(fileList: FileList | File[]): Promise<UnifiedTrack[]> {
  const files = Array.from(fileList);
  const lrcMap = new Map<string, string>();

  for (const file of files) {
    if (file.name.toLowerCase().endsWith('.lrc')) {
      const stem = file.name.replace(/\.lrc$/i, '').toLowerCase();
      try {
        lrcMap.set(stem, await file.text());
      } catch {
        // ignore unreadable lrc
      }
    }
  }

  const audioFiles = files.filter((f) => AUDIO_EXT_RE.test(f.name) || f.type.startsWith('audio/'));
  const tracks: UnifiedTrack[] = [];

  for (const file of audioFiles) {
    const ext = (file.name.split('.').pop() || 'AUDIO').toUpperCase();
    const stem = file.name.replace(/\.[^/.]+$/, '');
    const objectUrl = URL.createObjectURL(file);
    const localLrc = lrcMap.get(stem.toLowerCase());

    try {
      const metadata = await parseBlob(file, { duration: true });
      const { common, format } = metadata;
      const title = common.title || stem;
      const artist = common.artist || common.albumartist || '本地艺人';
      const album = common.album || '本地音乐';

      let coverUrl = generateArtworkPlaceholder(title, artist);
      if (common.picture && common.picture.length > 0) {
        const pic = common.picture[0];
        coverUrl = bytesToDataUrl(pic.data, pic.format);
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
        id: `local:web:${file.name}:${file.size}:${file.lastModified}`,
        title,
        artist,
        album,
        duration: Math.round(format.duration || 0),
        coverUrl,
        streamUrl: objectUrl,
        source: 'local',
        qualityBadge,
        format: ext,
        bitrate: format.bitrate ? Math.round(format.bitrate / 1000) : undefined,
        sampleRate,
        localLrc,
        addedAt: Date.now(),
      });
    } catch {
      const isLossless = ext === 'FLAC' || ext === 'WAV' || ext === 'ALAC';
      tracks.push({
        id: `local:web:${file.name}:${file.size}:${file.lastModified}`,
        title: stem,
        artist: '本地艺人',
        album: '本地音乐',
        duration: 0,
        coverUrl: generateArtworkPlaceholder(stem, 'local'),
        streamUrl: objectUrl,
        source: 'local',
        qualityBadge: isLossless ? 'Lossless' : 'AAC',
        format: ext,
        localLrc,
        addedAt: Date.now(),
      });
    }
  }

  return tracks;
}
