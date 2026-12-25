import React from 'react';
import { Moon, SlidersHorizontal, X } from 'lucide-react';
import { EQ_FREQUENCIES, EQ_PRESETS } from '@/engine/audioEngine';
import { useSettingsStore } from '@/store/settingsStore';
import { usePlayerStore } from '@/store/playerStore';

function formatFreq(hz: number): string {
  return hz >= 1000 ? `${hz / 1000}k` : String(hz);
}

export const EqualizerPopover: React.FC = () => {
  const eqOpen = usePlayerStore((s) => s.eqOpen);
  const setEqOpen = usePlayerStore((s) => s.setEqOpen);
  const sleepTimerEndAt = usePlayerStore((s) => s.sleepTimerEndAt);
  const sleepAfterTrack = usePlayerStore((s) => s.sleepAfterTrack);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);

  const {
    eqEnabled,
    eqPresetId,
    eqGains,
    crossfadeSeconds,
    playbackRate,
    setEqEnabled,
    setEqPreset,
    setEqBandGain,
    setCrossfadeSeconds,
    setPlaybackRate,
  } = useSettingsStore();

  if (!eqOpen) return null;

  const remainingMin = sleepTimerEndAt ? Math.max(1, Math.ceil((sleepTimerEndAt - Date.now()) / 60_000)) : null;

  return (
    <div className="eq-popover" role="dialog" aria-label="音频均衡器与音效">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
          <SlidersHorizontal size={16} style={{ color: 'var(--accent)' }} />
          <span>10 段均衡器与音效</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            className={`apple-switch ${eqEnabled ? 'checked' : ''}`}
            onClick={() => setEqEnabled(!eqEnabled)}
            role="switch"
            aria-checked={eqEnabled}
            aria-label="启用均衡器"
          />
          <button className="icon-btn" onClick={() => setEqOpen(false)} aria-label="关闭均衡器">
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Presets */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {EQ_PRESETS.map((preset) => (
          <button
            key={preset.id}
            className={`pill-btn ${eqPresetId === preset.id ? 'active' : ''}`}
            onClick={() => setEqPreset(preset.id)}
            style={{ padding: '4px 10px', fontSize: 11.5 }}
          >
            {preset.name}
          </button>
        ))}
      </div>

      {/* 10 Vertical Bands */}
      <div className="eq-sliders-grid" style={{ opacity: eqEnabled ? 1 : 0.45 }}>
        {EQ_FREQUENCIES.map((freq, idx) => (
          <div key={freq} className="eq-band">
            <span className="eq-freq-label">
              {eqGains[idx] > 0 ? `+${eqGains[idx].toFixed(0)}` : eqGains[idx].toFixed(0)}
            </span>
            <input
              type="range"
              className="eq-vertical-range"
              min={-12}
              max={12}
              step={0.5}
              value={eqGains[idx]}
              disabled={!eqEnabled}
              onChange={(e) => setEqBandGain(idx, Number(e.target.value))}
              aria-label={`${formatFreq(freq)} Hz`}
            />
            <span className="eq-freq-label">{formatFreq(freq)}</span>
          </div>
        ))}
      </div>

      {/* Crossfade & Playback Speed */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 14,
          paddingTop: 12,
          borderTop: '1px solid var(--border-hairline)',
        }}
      >
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
            <span style={{ color: 'var(--text-secondary)' }}>淡入淡出 Crossfade</span>
            <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
              {crossfadeSeconds === 0 ? '关闭' : `${crossfadeSeconds} 秒`}
            </span>
          </div>
          <input
            type="range"
            className="apple-range"
            style={{ width: '100%' }}
            min={0}
            max={12}
            step={1}
            value={crossfadeSeconds}
            onChange={(e) => setCrossfadeSeconds(Number(e.target.value))}
          />
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
            <span style={{ color: 'var(--text-secondary)' }}>播放倍速</span>
            <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{playbackRate.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            className="apple-range"
            style={{ width: '100%' }}
            min={0.5}
            max={2.0}
            step={0.05}
            value={playbackRate}
            onChange={(e) => setPlaybackRate(Number(e.target.value))}
          />
        </div>
      </div>

      {/* Sleep Timer */}
      <div
        style={{
          marginTop: 14,
          paddingTop: 12,
          borderTop: '1px solid var(--border-hairline)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)' }}>
          <Moon size={14} style={{ color: 'var(--accent)' }} />
          <span>
            睡眠定时
            {sleepAfterTrack ? '（播完本曲停止）' : remainingMin ? `（剩 ${remainingMin} 分钟）` : ''}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          {[
            { label: '关', value: null },
            { label: '15分', value: 15 },
            { label: '30分', value: 30 },
            { label: '60分', value: 60 },
            { label: '本曲完', value: 'track' as const },
          ].map((opt) => {
            const active =
              (opt.value === null && !sleepTimerEndAt && !sleepAfterTrack) ||
              (opt.value === 'track' && sleepAfterTrack);
            return (
              <button
                key={opt.label}
                className={`pill-btn ${active ? 'active' : ''}`}
                style={{ padding: '4px 9px', fontSize: 11.5 }}
                onClick={() => setSleepTimer(opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
