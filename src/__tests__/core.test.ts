import { describe, expect, it } from 'vitest';
import { findActiveLyricIndex, parseLrc } from '@/engine/lyricsEngine';
import { md5 } from '@/utils/md5';
import { buildSubsonicAuthParams } from '@/providers/subsonicProvider';
import { normalizeAudiusTrack } from '@/providers/audiusProvider';
import { normalizeItunesTrack, upgradeItunesArtwork } from '@/providers/itunesProvider';
import { normalizeRadioStation } from '@/providers/radioBrowserProvider';
import { computeNextQueueIndex } from '@/store/playerStore';
import { EQ_FREQUENCIES, EQ_PRESETS } from '@/engine/audioEngine';
import { exportPlaylistAsM3U, formatTime } from '@/utils/format';

describe('Lyrics Engine (LRC & Enhanced LRC)', () => {
  it('parses standard LRC, multi-timestamp lines, and merges translations', () => {
    const lrc = `
[ar:Test Artist]
[00:12.50]Hello Apple Music world
[00:18.00][00:45.25]Chorus line repeated
[00:25.100]Final verse
`;
    const trans = `
[00:12.40]你好，苹果音乐世界
[00:18.20]副歌重复段落
`;
    const lines = parseLrc(lrc, trans);
    expect(lines).toHaveLength(4);
    expect(lines[0].time).toBeCloseTo(12.5, 2);
    expect(lines[0].text).toBe('Hello Apple Music world');
    expect(lines[0].translation).toBe('你好，苹果音乐世界');
    expect(lines[1].time).toBeCloseTo(18.0, 2);
    expect(lines[1].translation).toBe('副歌重复段落');
    expect(lines[3].time).toBeCloseTo(45.25, 2);
  });

  it('parses word-by-word enhanced LRC timestamps', () => {
    const enhanced = '[00:10.00]<00:10.00>Night <00:10.50>falls <00:11.20>softly';
    const lines = parseLrc(enhanced);
    expect(lines).toHaveLength(1);
    expect(lines[0].text).toBe('Night falls softly');
    expect(lines[0].words).toHaveLength(3);
    expect(lines[0].words?.[0].duration).toBeCloseTo(0.5, 2);
  });

  it('locates active lyric index accurately with binary search and offset', () => {
    const lines = parseLrc('[00:05.00]Line 1\n[00:10.00]Line 2\n[00:20.00]Line 3');
    expect(findActiveLyricIndex(lines, 2.0)).toBe(-1);
    expect(findActiveLyricIndex(lines, 5.0)).toBe(0);
    expect(findActiveLyricIndex(lines, 14.9)).toBe(1);
    expect(findActiveLyricIndex(lines, 19.6, 0.5)).toBe(2);
  });
});

describe('OpenSubsonic / Navidrome Authentication & RFC 1321 MD5', () => {
  it('computes standard RFC 1321 MD5 test vectors', () => {
    expect(md5('')).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(md5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(md5('sesamec19b2d')).toBe('26719a1196d2a940705a59634eb18eab');
  });

  it('builds valid Subsonic v1.16.1 salted token params', () => {
    const params = buildSubsonicAuthParams({ username: 'admin', password: 'sesame' }, 'c19b2d');
    expect(params.get('u')).toBe('admin');
    expect(params.get('s')).toBe('c19b2d');
    expect(params.get('t')).toBe('26719a1196d2a940705a59634eb18eab');
    expect(params.get('v')).toBe('1.16.1');
    expect(params.get('f')).toBe('json');
  });
});

describe('Multi-Source Track Normalization', () => {
  it('normalizes Audius 320k full-track stream payloads', () => {
    const track = normalizeAudiusTrack({
      id: 'abc123',
      title: 'Midnight Drift',
      duration: 215,
      genre: 'Electronic',
      play_count: 15200,
      artwork: { '480x480': 'https://cdn.example/art.jpg' },
      user: { name: 'Kairo' },
    });
    expect(track.id).toBe('audius:abc123');
    expect(track.source).toBe('audius');
    expect(track.qualityBadge).toBe('320k');
    expect(track.streamUrl).toContain('https://api.audius.co/v1/tracks/abc123/stream');
  });

  it('upgrades iTunes artwork resolution to 600x600 and tags preview tracks', () => {
    expect(upgradeItunesArtwork('https://is1-ssl.mzstatic.com/image/100x100bb.jpg', 600)).toBe(
      'https://is1-ssl.mzstatic.com/image/600x600bb.jpg',
    );
    const track = normalizeItunesTrack({
      trackId: 999,
      trackName: '晴天',
      artistName: '周杰伦',
      collectionName: '叶惠美',
      trackTimeMillis: 269000,
      artworkUrl100: 'https://is1-ssl.mzstatic.com/image/100x100bb.jpg',
      previewUrl: 'https://audio-ssl.itunes.apple.com/preview.m4a',
    });
    expect(track.coverUrl).toContain('600x600bb.jpg');
    expect(track.qualityBadge).toBe('Preview');
    expect(track.isPreview).toBe(true);
  });

  it('normalizes Radio Browser stations as Live streams', () => {
    const station = normalizeRadioStation({
      stationuuid: 'st-1',
      name: 'Tokyo Lo-Fi FM',
      url_resolved: 'https://stream.example.com/lofi',
      country: 'Japan',
      tags: 'lofi,chill,beats',
      bitrate: 192,
      codec: 'MP3',
    });
    expect(station.isLive).toBe(true);
    expect(station.qualityBadge).toBe('Live');
    expect(station.duration).toBe(0);
  });
});

describe('Queue Navigation, EQ Presets & Formatters', () => {
  it('handles repeat off, all, one, and shuffle transitions correctly', () => {
    expect(computeNextQueueIndex(3, 2, false, 'off', false)).toBe(-1);
    expect(computeNextQueueIndex(3, 2, false, 'all', false)).toBe(0);
    expect(computeNextQueueIndex(3, 1, false, 'one', false)).toBe(1);
    expect(computeNextQueueIndex(3, 1, false, 'one', true)).toBe(2);
    const shuffled = computeNextQueueIndex(5, 2, true, 'all', true);
    expect(shuffled).toBeGreaterThanOrEqual(0);
    expect(shuffled).toBeLessThan(5);
    expect(shuffled).not.toBe(2);
  });

  it('provides 10-band EQ presets aligned with EQ_FREQUENCIES', () => {
    expect(EQ_FREQUENCIES).toHaveLength(10);
    for (const preset of EQ_PRESETS) {
      expect(preset.gains).toHaveLength(10);
    }
  });

  it('formats durations and exports valid M3U playlists', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(195)).toBe('3:15');
    const m3u = exportPlaylistAsM3U('Focus', [
      { title: 'Rain', artist: 'Aria', duration: 180, streamUrl: 'https://example.com/rain.mp3' },
    ]);
    expect(m3u).toContain('#EXTM3U');
    expect(m3u).toContain('#EXTINF:180,Aria - Rain');
    expect(m3u).toContain('https://example.com/rain.mp3');
  });
});
