import React, { useEffect, useState } from 'react';
import { Radio, Search } from 'lucide-react';
import type { UnifiedTrack } from '@/types/music';
import { radioBrowserProvider } from '@/providers/radioBrowserProvider';
import { MediaCard } from '@/components/MediaCard';

const RADIO_TAGS = [
  { id: 'All', label: '全球热门' },
  { id: 'chinese', label: '华语电台' },
  { id: 'lofi', label: 'Lo-Fi 专注' },
  { id: 'jazz', label: '爵士 Jazz' },
  { id: 'classical', label: '古典音乐' },
  { id: 'pop', label: '流行 Pop' },
  { id: 'chillout', label: 'Chill 放松' },
  { id: 'electronic', label: '电子舞曲' },
  { id: 'jpop', label: '日本 J-Pop' },
];

export const RadioPage: React.FC = () => {
  const [tag, setTag] = useState('All');
  const [query, setQuery] = useState('');
  const [stations, setStations] = useState<UnifiedTrack[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStations = async (selectedTag: string, searchQ: string) => {
    setLoading(true);
    try {
      const list = searchQ.trim()
        ? await radioBrowserProvider.search(searchQ.trim(), 24)
        : await radioBrowserProvider.getFeatured(selectedTag, 24);
      setStations(list);
    } catch {
      setStations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStations(tag, '');
  }, [tag]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void loadStations(tag, query);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">全球广播</h1>
          <p className="page-subtitle">接入 Radio Browser 开源电台目录 · 24 小时免费在线直播流</p>
        </div>

        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8 }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-tertiary)',
              }}
            />
            <input
              className="apple-input"
              style={{ paddingLeft: 32, width: 230 }}
              placeholder="搜索电台名称或城市..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="primary-btn">
            搜索电台
          </button>
        </form>
      </div>

      <div className="pill-row">
        {RADIO_TAGS.map((t) => (
          <button
            key={t.id}
            className={`pill-btn ${tag === t.id && !query ? 'active' : ''}`}
            onClick={() => {
              setQuery('');
              setTag(t.id);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="media-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ aspectRatio: '1 / 1' }} />
          ))}
        </div>
      ) : stations.length === 0 ? (
        <div className="settings-card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-secondary)' }}>
          <Radio size={28} style={{ color: 'var(--accent)', marginBottom: 8 }} />
          <div>未找到可用的 HTTPS 直播电台，请尝试切换分类或关键词。</div>
        </div>
      ) : (
        <div className="media-grid">
          {stations.map((station) => (
            <MediaCard key={station.id} track={station} contextQueue={stations} />
          ))}
        </div>
      )}
    </div>
  );
};
