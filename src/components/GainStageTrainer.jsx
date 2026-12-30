import { useEffect, useRef, useState } from 'react';
import { STAGE_DEFS, useGainStageAudio } from '../audio/useGainStageAudio.js';
import './GainStageTrainer.css';

const DEFAULTS = Object.fromEntries(STAGE_DEFS.map((s) => [s.id, s.def]));
const SILENT = Object.fromEntries(
  STAGE_DEFS.map((s) => [s.id, { peakDb: -60, clipping: false }]),
);

function clampPercent(db) {
  return Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
}

export default function GainStageTrainer() {
  const { isPlaying, play, stop, setStageGainDb, resetToUnity, readStageLevel } =
    useGainStageAudio();

  const [sliderValues, setSliderValues] = useState(DEFAULTS);
  const [levels, setLevels] = useState(SILENT);
  const clipUntilRef = useRef({});

  useEffect(() => {
    if (!isPlaying) return undefined;
    let raf;
    const tick = () => {
      const next = {};
      STAGE_DEFS.forEach((s) => {
        const { peakDb, clipping } = readStageLevel(s.id);
        if (clipping) clipUntilRef.current[s.id] = performance.now() + 400;
        next[s.id] = {
          peakDb,
          clipping: performance.now() < (clipUntilRef.current[s.id] ?? 0),
        };
      });
      setLevels(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, readStageLevel]);

  const handleSlider = (stageId, value) => {
    const db = Number(value);
    setSliderValues((prev) => ({ ...prev, [stageId]: db }));
    setStageGainDb(stageId, db);
  };

  const handleReset = () => {
    resetToUnity();
    setSliderValues(DEFAULTS);
  };

  const shown = isPlaying ? levels : SILENT;

  return (
    <div className="gst-root">
      <div className="gst-transport">
        <button type="button" className="gst-play-btn" onClick={isPlaying ? stop : play}>
          {isPlaying ? 'Stop' : 'Play'}
        </button>
        <button type="button" className="gst-reset-btn" onClick={handleReset}>
          Reset to unity
        </button>
        <span className="gst-status">{isPlaying ? 'Playing' : 'Stopped'}</span>
      </div>

      <div className="gst-stages">
        {STAGE_DEFS.map((s) => {
          const level = shown[s.id];
          return (
            <div className="gst-stage" key={s.id}>
              <div className="gst-stage-header">
                <span className="gst-stage-label">{s.label}</span>
                <span className="gst-stage-readout">
                  <span className="gst-db">{sliderValues[s.id]} dB</span>
                  <span
                    className={`gst-clip-dot${level.clipping ? ' gst-clip-dot--active' : ''}`}
                  />
                </span>
              </div>
              <input
                type="range"
                aria-label={s.label}
                min={s.min}
                max={s.max}
                step={1}
                value={sliderValues[s.id]}
                onChange={(e) => handleSlider(s.id, e.target.value)}
                className="gst-slider"
              />
              <div className="gst-meter-track">
                <div
                  className={`gst-meter-fill${level.clipping ? ' gst-meter-fill--clip' : ''}`}
                  style={{ width: `${clampPercent(level.peakDb)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
