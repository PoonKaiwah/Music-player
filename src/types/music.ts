export type SourceType =
  | 'audius'
  | 'radio'
  | 'itunes'
  | 'netease-custom'
  | 'jamendo'
  | 'subsonic'
  | 'jellyfin'
  | 'local';

export type AudioQualityBadge =
  | 'Hi-Res'
  | 'Lossless'
  | '320k'
  | 'AAC'
  | 'Preview'
  | 'Live';

export interface UnifiedTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // seconds, 0 for live streams
  coverUrl: string;
  streamUrl: string;
  source: SourceType;
  qualityBadge: AudioQualityBadge;
  isLive?: boolean;
  isPreview?: boolean;
  genre?: string;
  year?: number;
  playCount?: number;
  bitrate?: number;
  sampleRate?: number;
  format?: string;
  filePath?: string;
  localLrc?: string;
  externalUrl?: string;
  providerTrackId?: string;
  addedAt?: number;
}

export interface UnifiedPlaylist {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  tracks: UnifiedTrack[];
  createdAt: number;
  updatedAt: number;
  source?: SourceType | 'user';
}

export interface LyricLine {
  time: number; // seconds
  text: string;
  translation?: string;
  words?: Array<{
    time: number;
    duration: number;
    text: string;
  }>;
}

export interface LyricsResult {
  synced: boolean;
  lines: LyricLine[];
  plainText?: string;
  source: 'local' | 'lrclib' | 'netease' | 'subsonic' | 'none';
}

export interface SubsonicConfig {
  enabled: boolean;
  serverUrl: string;
  username: string;
  password: string;
  label: string;
}

export interface JellyfinConfig {
  enabled: boolean;
  serverUrl: string;
  apiKey: string;
  userId: string;
}

export interface CustomNeteaseConfig {
  enabled: boolean;
  baseUrl: string; // e.g. http://localhost:3000 (self-hosted NeteaseCloudMusicApi)
}

export interface JamendoConfig {
  enabled: boolean;
  clientId: string;
}

export interface SourceConfigs {
  audiusEnabled: boolean;
  radioEnabled: boolean;
  itunesEnabled: boolean;
  subsonic: SubsonicConfig;
  jellyfin: JellyfinConfig;
  neteaseCustom: CustomNeteaseConfig;
  jamendo: JamendoConfig;
  localFolders: string[];
}

export interface SourceHealth {
  source: SourceType;
  status: 'online' | 'configured' | 'unconfigured' | 'error';
  latencyMs?: number;
  message: string;
}

export interface MusicSourceProvider {
  readonly id: SourceType;
  readonly name: string;
  search(query: string, limit?: number): Promise<UnifiedTrack[]>;
  getFeatured?(genre?: string, limit?: number): Promise<UnifiedTrack[]>;
  resolveStreamUrl?(track: UnifiedTrack): Promise<string>;
}
