import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { SourceType, UnifiedTrack } from '@/types/music';
import { searchAllSources } from '@/providers/providerManager';
import { useSettingsStore } from '@/store/settingsStore';
import { useLibraryStore } from '@/store/libraryStore';
import { TrackList } from '@/components/TrackList';
import { getSourceLabel } from '@/utils/format';

interface SearchPageProps {
  initialQuery: string;
  onQueryChange: (q: string) => void;
}

const HOT_SUGGESTIONS = ['Lo-Fi Beats', '周杰伦', 'Synthwave', 'Piano Jazz', 'YOASOBI', 'Ambient', 'Electronic'];

export const SearchPage: React.FC<SearchPageProps> = ({ initialQuery, onQueryChange }) => {
  const [query, setQuery] = useState(initialQuery);
  const [filterSource, setFilterSource] = useState<SourceType | 'all'>('all');
  const [results, setResults] = useState<UnifiedTrack[]>([]);
  const [bySource, setBySource] = useState<Partial<Record<SourceType, UnifiedTrack[]>>>({});
  const [loading, setLoading] = useState(false);

  const sources = useSettingsStore((s) => s.sources);
  const localTracks = useLibraryStore((s) => s.localTracks);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setBySource({});
      return;
    }

    const timer = setTimeout(() => {
      setLoading(true);
      void searchAllSources(q, sources, localTracks).then((res) => {
        setResults(res.tracks);
        setBySource(res.bySource);
        setLoading(false);
      });
    }, 320);

    return () => clearTimeout(timer);
  }, [query, sources, localTracks]);

  const visibleTracks = filterSource === 'all' ? results : bySource[filterSource] || [];
  const availableSources = (Object.keys(bySource) as SourceType[]).filter((k) => (bySource[k]?.length || 0) > 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">全源聚合搜索</h1>
          <p className="page-subtitle">一键同时检索 Audius、Apple 目录、全球电台、自托管曲库与本地音乐</p>
        </div>
      </div>

      <div style={{ position: 'relative', maxWidth: 560, marginBottom: 20 }}>
        <Search
          size={17}
          style={{
            position: 'absolute',
            left: 14,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text-tertiary)',
          }}
        />
        <input
          id="page-search-input"
          className="apple-input"
          style={{ width: '100%', height: 42, paddingLeft: 40, fontSize: 15, borderRadius: 11 }}
          placeholder="输入歌名、歌手、专辑或流派..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            onQueryChange(e.target.value);
          }}
          autoFocus
        />
      </div>

      {!query.trim() ? (
        <div className="settings-card">
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 12 }}>热门搜索建议</div>
          <div className="pill-row" style={{ marginBottom: 0 }}>
            {HOT_SUGGESTIONS.map((term) => (
              <button
                key={term}
                className="pill-btn"
                onClick={() => {
                  setQuery(term);
                  onQueryChange(term);
                }}
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="pill-row">
            <button
              className={`pill-btn ${filterSource === 'all' ? 'active' : ''}`}
              onClick={() => setFilterSource('all')}
            >
              全部来源 ({results.length})
            </button>
            {availableSources.map((src) => (
              <button
                key={src}
                className={`pill-btn ${filterSource === src ? 'active' : ''}`}
                onClick={() => setFilterSource(src)}
              >
                {getSourceLabel(src)} ({bySource[src]?.length || 0})
              </button>
            ))}
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 52 }} />
              ))}
            </div>
          ) : (
            <TrackList
              tracks={visibleTracks}
              emptyMessage={`未找到与「${query}」匹配的歌曲，可尝试英文关键词或在设置中启用更多音源`}
            />
          )}
        </>
      )}
    </div>
  );
};
