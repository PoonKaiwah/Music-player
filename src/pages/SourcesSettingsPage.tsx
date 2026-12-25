import React, { useState } from 'react';
import { Activity, CheckCircle2, Moon, Sun, XCircle } from 'lucide-react';
import { useSettingsStore } from '@/store/settingsStore';
import { audiusProvider } from '@/providers/audiusProvider';
import { radioBrowserProvider } from '@/providers/radioBrowserProvider';
import { itunesProvider } from '@/providers/itunesProvider';
import { customNeteaseProvider, jamendoProvider } from '@/providers/customApiProvider';
import { jellyfinProvider, subsonicProvider } from '@/providers/subsonicProvider';

interface CheckResult {
  ok: boolean;
  latencyMs: number;
  message: string;
}

export const SourcesSettingsPage: React.FC = () => {
  const {
    theme,
    setTheme,
    showVisualizer,
    setShowVisualizer,
    crossfadeSeconds,
    setCrossfadeSeconds,
    sources,
    updateSources,
  } = useSettingsStore();

  const [checks, setChecks] = useState<Record<string, CheckResult>>({});
  const [testingKey, setTestingKey] = useState<string | null>(null);

  const runCheck = async (key: string, fn: () => Promise<CheckResult>) => {
    setTestingKey(key);
    try {
      const res = await fn();
      setChecks((prev) => ({ ...prev, [key]: res }));
    } finally {
      setTestingKey(null);
    }
  };

  const renderStatus = (key: string) => {
    const res = checks[key];
    if (!res) return null;
    return (
      <div
        style={{
          marginTop: 10,
          fontSize: 12.5,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          color: res.ok ? 'var(--badge-online-fg)' : 'var(--accent)',
        }}
      >
        {res.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
        <span>
          {res.message} {res.latencyMs > 0 ? `(${res.latencyMs}ms)` : ''}
        </span>
      </div>
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">数据源与偏好设置</h1>
          <p className="page-subtitle">自由组合开箱即用在线源、私人无损服务器、自部署扩展 API 与视觉音效</p>
        </div>
        <button
          id="btn-test-all-sources"
          className="primary-btn"
          disabled={testingKey !== null}
          onClick={() => {
            void runCheck('audius', () => audiusProvider.checkHealth());
            void runCheck('radio', () => radioBrowserProvider.checkHealth());
            void runCheck('itunes', () => itunesProvider.checkHealth());
          }}
        >
          <Activity size={15} />
          <span>一键检测内置在线源</span>
        </button>
      </div>

      {/* Built-in Ready-to-Use Online Sources */}
      <section className="section-block">
        <h2 className="section-title" style={{ marginBottom: 14 }}>
          内置开箱即用在线音源（免密钥）
        </h2>

        <div className="settings-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Audius 开放流媒体（320kbps 完整音轨）</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                去中心化开源音乐网络，提供百万首电子、流行、Lo-Fi、独立音乐完整曲目与热门榜。
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                className="secondary-btn"
                style={{ height: 30, fontSize: 12 }}
                onClick={() => void runCheck('audius', () => audiusProvider.checkHealth())}
              >
                测试
              </button>
              <button
                className={`apple-switch ${sources.audiusEnabled ? 'checked' : ''}`}
                onClick={() => updateSources({ audiusEnabled: !sources.audiusEnabled })}
                role="switch"
                aria-checked={sources.audiusEnabled}
              />
            </div>
          </div>
          {renderStatus('audius')}
        </div>

        <div className="settings-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Radio Browser 全球在线广播</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                免费开源社区维护的全球数万个直播音乐电台，支持华语、日韩、欧美、古典与爵士。
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                className="secondary-btn"
                style={{ height: 30, fontSize: 12 }}
                onClick={() => void runCheck('radio', () => radioBrowserProvider.checkHealth())}
              >
                测试
              </button>
              <button
                className={`apple-switch ${sources.radioEnabled ? 'checked' : ''}`}
                onClick={() => updateSources({ radioEnabled: !sources.radioEnabled })}
                role="switch"
                aria-checked={sources.radioEnabled}
              />
            </div>
          </div>
          {renderStatus('radio')}
        </div>

        <div className="settings-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Apple / iTunes 全球目录 + LRCLIB 同步歌词</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                提供全球主流艺人高清封面、华语/欧美/日韩曲库搜索与 30 秒试听，并自动匹配 LRCLIB 滚动歌词。
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                className="secondary-btn"
                style={{ height: 30, fontSize: 12 }}
                onClick={() => void runCheck('itunes', () => itunesProvider.checkHealth())}
              >
                测试
              </button>
              <button
                className={`apple-switch ${sources.itunesEnabled ? 'checked' : ''}`}
                onClick={() => updateSources({ itunesEnabled: !sources.itunesEnabled })}
                role="switch"
                aria-checked={sources.itunesEnabled}
              />
            </div>
          </div>
          {renderStatus('itunes')}
        </div>
      </section>

      {/* Self-Hosted & Extensible Custom Sources */}
      <section className="section-block">
        <h2 className="section-title" style={{ marginBottom: 14 }}>
          可扩展音源与私有服务器连接
        </h2>

        {/* Navidrome / OpenSubsonic */}
        <div className="settings-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Navidrome / OpenSubsonic 私有音乐服务器</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                采用标准 MD5 加盐 Token 鉴权，直接流式播放你的私人无损 FLAC/ALAC 收藏。
              </div>
            </div>
            <button
              className={`apple-switch ${sources.subsonic.enabled ? 'checked' : ''}`}
              onClick={() =>
                updateSources({ subsonic: { ...sources.subsonic, enabled: !sources.subsonic.enabled } })
              }
              role="switch"
              aria-checked={sources.subsonic.enabled}
            />
          </div>

          <div className="settings-grid">
            <label className="field-label">
              服务器地址
              <input
                className="apple-input"
                placeholder="https://music.example.com"
                value={sources.subsonic.serverUrl}
                onChange={(e) =>
                  updateSources({ subsonic: { ...sources.subsonic, serverUrl: e.target.value } })
                }
              />
            </label>
            <label className="field-label">
              用户名
              <input
                className="apple-input"
                placeholder="username"
                value={sources.subsonic.username}
                onChange={(e) =>
                  updateSources({ subsonic: { ...sources.subsonic, username: e.target.value } })
                }
              />
            </label>
            <label className="field-label">
              密码
              <input
                type="password"
                className="apple-input"
                placeholder="••••••••"
                value={sources.subsonic.password}
                onChange={(e) =>
                  updateSources({ subsonic: { ...sources.subsonic, password: e.target.value } })
                }
              />
            </label>
          </div>
          <div style={{ marginTop: 12 }}>
            <button
              className="secondary-btn"
              onClick={() => void runCheck('subsonic', () => subsonicProvider.testConnection(sources.subsonic))}
            >
              测试 Navidrome 连接
            </button>
          </div>
          {renderStatus('subsonic')}
        </div>

        {/* Jellyfin */}
        <div className="settings-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Jellyfin 媒体服务器</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                填写 Jellyfin 地址、API Key 与 User ID 接入你的媒体库。
              </div>
            </div>
            <button
              className={`apple-switch ${sources.jellyfin.enabled ? 'checked' : ''}`}
              onClick={() =>
                updateSources({ jellyfin: { ...sources.jellyfin, enabled: !sources.jellyfin.enabled } })
              }
              role="switch"
              aria-checked={sources.jellyfin.enabled}
            />
          </div>

          <div className="settings-grid">
            <label className="field-label">
              服务器地址
              <input
                className="apple-input"
                placeholder="http://localhost:8096"
                value={sources.jellyfin.serverUrl}
                onChange={(e) =>
                  updateSources({ jellyfin: { ...sources.jellyfin, serverUrl: e.target.value } })
                }
              />
            </label>
            <label className="field-label">
              API Key
              <input
                type="password"
                className="apple-input"
                placeholder="Jellyfin API Key"
                value={sources.jellyfin.apiKey}
                onChange={(e) =>
                  updateSources({ jellyfin: { ...sources.jellyfin, apiKey: e.target.value } })
                }
              />
            </label>
            <label className="field-label">
              User ID
              <input
                className="apple-input"
                placeholder="User ID"
                value={sources.jellyfin.userId}
                onChange={(e) =>
                  updateSources({ jellyfin: { ...sources.jellyfin, userId: e.target.value } })
                }
              />
            </label>
          </div>
          <div style={{ marginTop: 12 }}>
            <button
              className="secondary-btn"
              onClick={() => void runCheck('jellyfin', () => jellyfinProvider.testConnection(sources.jellyfin))}
            >
              测试 Jellyfin 连接
            </button>
          </div>
          {renderStatus('jellyfin')}
        </div>

        {/* Self-hosted NeteaseCloudMusicApi */}
        <div className="settings-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>自部署网易云 API 扩展源（华语完整曲库 + 双语歌词）</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                兼容标准开源 <code>NeteaseCloudMusicApi</code> 接口。填入你自行部署的后端地址即可在全源搜索中检索与播放完整华语曲库。
              </div>
            </div>
            <button
              className={`apple-switch ${sources.neteaseCustom.enabled ? 'checked' : ''}`}
              onClick={() =>
                updateSources({
                  neteaseCustom: { ...sources.neteaseCustom, enabled: !sources.neteaseCustom.enabled },
                })
              }
              role="switch"
              aria-checked={sources.neteaseCustom.enabled}
            />
          </div>
          <div className="settings-grid">
            <label className="field-label">
              API Base URL
              <input
                className="apple-input"
                placeholder="http://localhost:3000"
                value={sources.neteaseCustom.baseUrl}
                onChange={(e) =>
                  updateSources({
                    neteaseCustom: { ...sources.neteaseCustom, baseUrl: e.target.value },
                  })
                }
              />
            </label>
          </div>
          <div style={{ marginTop: 12 }}>
            <button
              className="secondary-btn"
              onClick={() =>
                void runCheck('netease', () => customNeteaseProvider.testConnection(sources.neteaseCustom))
              }
            >
              测试网易云 API 连接
            </button>
          </div>
          {renderStatus('netease')}
        </div>

        {/* Jamendo */}
        <div className="settings-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Jamendo CC 开放音乐库（60 万首完整授权音轨）</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                在 devportal.jamendo.com 免费注册应用获取 Client ID，填入即可接入海量 CC 完整独立音乐。
              </div>
            </div>
            <button
              className={`apple-switch ${sources.jamendo.enabled ? 'checked' : ''}`}
              onClick={() =>
                updateSources({ jamendo: { ...sources.jamendo, enabled: !sources.jamendo.enabled } })
              }
              role="switch"
              aria-checked={sources.jamendo.enabled}
            />
          </div>
          <div className="settings-grid">
            <label className="field-label">
              Jamendo Client ID
              <input
                className="apple-input"
                placeholder="输入你的 Jamendo client_id"
                value={sources.jamendo.clientId}
                onChange={(e) =>
                  updateSources({ jamendo: { ...sources.jamendo, clientId: e.target.value } })
                }
              />
            </label>
          </div>
          <div style={{ marginTop: 12 }}>
            <button
              className="secondary-btn"
              onClick={() => void runCheck('jamendo', () => jamendoProvider.testConnection(sources.jamendo))}
            >
              测试 Jamendo 连接
            </button>
          </div>
          {renderStatus('jamendo')}
        </div>
      </section>

      {/* Appearance & Audio Engine Preferences */}
      <section className="section-block">
        <h2 className="section-title" style={{ marginBottom: 14 }}>
          外观与播放引擎
        </h2>
        <div className="settings-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14.5 }}>界面外观主题</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                默认采用 macOS 原生浅色通透毛玻璃质感，支持一键切换暗夜模式
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className={`pill-btn ${theme === 'light' ? 'active' : ''}`}
                onClick={() => setTheme('light')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Sun size={13} /> 浅色通透
              </button>
              <button
                className={`pill-btn ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => setTheme('dark')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Moon size={13} /> 深色沉浸
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14.5 }}>全屏歌词页实时音频频谱</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                通过 Web Audio AnalyserNode 驱动柔和微光律动条
              </div>
            </div>
            <button
              className={`apple-switch ${showVisualizer ? 'checked' : ''}`}
              onClick={() => setShowVisualizer(!showVisualizer)}
              role="switch"
              aria-checked={showVisualizer}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14.5 }}>切歌淡入淡出 Crossfade（{crossfadeSeconds} 秒）</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                双通道 Web Audio 平滑衔接，设为 0 秒则关闭
              </div>
            </div>
            <input
              type="range"
              className="apple-range"
              min={0}
              max={12}
              value={crossfadeSeconds}
              onChange={(e) => setCrossfadeSeconds(Number(e.target.value))}
              style={{ width: 160 }}
            />
          </div>
        </div>

        <div className="settings-card">
          <div style={{ fontWeight: 600, fontSize: 14.5, marginBottom: 10 }}>快捷键指南</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
            <div><code>Space</code> — 播放 / 暂停</div>
            <div><code>⌘K / Ctrl+K</code> — 聚焦全局搜索</div>
            <div><code>← / →</code> — 快退 / 快进 5 秒</div>
            <div><code>⌘/Ctrl + ←/→</code> — 上一首 / 下一首</div>
            <div><code>Esc</code> — 收起全屏流光歌词</div>
            <div><code>⌘/Ctrl + Shift + L</code> — 桌面悬浮歌词（Electron）</div>
          </div>
        </div>
      </section>
    </div>
  );
};
