import { useState, useEffect, useCallback, useRef } from 'react';
import Challenge from './components/Challenge.jsx';
import ScoreBoard from './components/ScoreBoard.jsx';
import TrackPicker from './components/TrackPicker.jsx';
import DifficultySelector from './components/DifficultySelector.jsx';
import GainStageTrainer from './components/GainStageTrainer.jsx';
import { playback, resumeContext, loadAudioBuffer } from './audio/playback.js';
import { createEqEffect } from './audio/eqEngine.js';
import { createCompressorEffect } from './audio/compEngine.js';
import {
  createGainStageEffect,
  createLevelMatchSession,
  createLevelRankSession,
  createNullTestSession,
} from './audio/gainEngine.js';
import { generateChallenge, createAttempt, CHALLENGE_TYPES } from './state/challengeGenerator.js';
import { getStats, recordAttempt, clearStats } from './state/scoreStore.js';
import { addToHistory } from './state/sessionHistory.js';
import { getTrackById } from './data/tracks.js';

const TYPE_OPTIONS = [
  { id: '', label: 'Random' },
  ...CHALLENGE_TYPES.map((t) => ({
    id: t,
    label: {
      eq: 'EQ',
      level_match: 'Level Match',
      gain_stage: 'Gain Stage',
      level_rank: 'Level Rank',
      null_test: 'Null Test',
      comp: 'Compression',
    }[t],
  })),
];

const STEM_TRACKS = {
  kick: '/tracks/drums.wav',
  bass: '/tracks/bass.wav',
  vocal: '/tracks/vocals.wav',
  keys: '/tracks/full-mix.wav',
};

export default function App() {
  const [mode, setMode] = useState('quiz');
  const [challenge, setChallenge] = useState(null);
  const [stats, setStats] = useState(getStats);
  const [submitted, setSubmitted] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [selectedType, setSelectedType] = useState('');
  const [selectedTrack, setSelectedTrack] = useState('');
  const [difficulty, setDifficulty] = useState('easy');

  const specialSessionRef = useRef(null);

  const cleanupSpecialSession = useCallback(() => {
    specialSessionRef.current?.dispose();
    specialSessionRef.current = null;
    setIsPlaying(false);
  }, []);

  const setupAudioForChallenge = useCallback(
    async (ch) => {
      cleanupSpecialSession();
      playback.dispose();

      const track = getTrackById(ch.track_id);
      const buffer = await loadAudioBuffer(track.file_url);

      switch (ch.type) {
        case 'eq': {
          const effect = createEqEffect(ch.params);
          await playback.load(track.file_url);
          playback.connectEffect(effect.input);
          playback.setModified(true);
          break;
        }
        case 'gain_stage': {
          const effect = createGainStageEffect(ch.params);
          await playback.load(track.file_url);
          playback.connectEffect(effect.input);
          playback.setModified(true);
          break;
        }
        case 'comp': {
          const effect = createCompressorEffect(ch.params);
          await playback.load(track.file_url);
          playback.connectEffect(effect.input);
          playback.setModified(false);
          break;
        }
        case 'level_match': {
          specialSessionRef.current = createLevelMatchSession(buffer, ch.params.true_gain_db);
          specialSessionRef.current.setMode('reference');
          break;
        }
        case 'null_test': {
          specialSessionRef.current = createNullTestSession(buffer, ch.params.true_gain_db);
          break;
        }
        case 'level_rank': {
          const stems = await Promise.all(
            ch.params.stems.map(async (s) => ({
              ...s,
              buffer: await loadAudioBuffer(STEM_TRACKS[s.id] ?? track.file_url),
            })),
          );
          specialSessionRef.current = createLevelRankSession(stems);
          break;
        }
        default:
          await playback.load(track.file_url);
      }
    },
    [cleanupSpecialSession],
  );

  const startChallenge = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSubmitted(false);
    setLastResult(null);
    setIsPlaying(false);

    try {
      await resumeContext();
      const ch = generateChallenge({
        type: selectedType || undefined,
        trackId: selectedTrack || undefined,
        difficulty,
      });
      await setupAudioForChallenge(ch);
      setChallenge(ch);
    } catch (err) {
      setError(err.message ?? 'Failed to start challenge');
    } finally {
      setLoading(false);
    }
  }, [selectedType, selectedTrack, difficulty, setupAudioForChallenge]);

  const stopAll = useCallback(() => {
    playback.pause();
    specialSessionRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (specialSessionRef.current) {
      if (isPlaying) {
        specialSessionRef.current.pause();
        setIsPlaying(false);
      } else {
        specialSessionRef.current.play();
        setIsPlaying(true);
      }
      return;
    }
    playback.togglePlay();
    setIsPlaying(playback.getState().playing);
  }, [isPlaying]);

  const handleSubmit = useCallback(
    (guess) => {
      if (!challenge) return;
      stopAll();

      const attempt = createAttempt(challenge, guess);
      setLastResult(attempt);
      setSubmitted(true);
      setStats(recordAttempt(attempt));
      addToHistory(attempt);
    },
    [challenge, stopAll],
  );

  const handleNext = () => {
    stopAll();
    startChallenge();
  };

  useEffect(() => {
    return () => {
      cleanupSpecialSession();
      playback.dispose();
    };
  }, [cleanupSpecialSession]);

  const playbackAdapter = {
    getState: () => ({
      ...playback.getState(),
      playing: specialSessionRef.current ? isPlaying : playback.getState().playing,
    }),
    togglePlay,
    toggleAB: () => playback.toggleAB(),
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>Null State</h1>
        <p className="tagline">EQ · level · stage · cancel</p>
        <nav className="mode-tabs">
          {[
            ['quiz', 'Quiz'],
            ['lab', 'Gain Lab'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`btn-secondary${mode === id ? ' active' : ''}`}
              aria-pressed={mode === id}
              onClick={() => {
                if (id === 'lab') stopAll();
                setMode(id);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {mode === 'lab' && (
        <div className="gain-lab">
          <GainStageTrainer />
        </div>
      )}

      <main className="app-main" style={mode === 'quiz' ? undefined : { display: 'none' }}>
        <aside className="sidebar">
          <section className="setup-panel">
            <h2>Session</h2>
            <div className="type-picker">
              <label htmlFor="type-select">Drill</label>
              <select
                id="type-select"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                disabled={loading}
              >
                {TYPE_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <TrackPicker value={selectedTrack} onChange={setSelectedTrack} disabled={loading} />
            <DifficultySelector value={difficulty} onChange={setDifficulty} disabled={loading} />
            <button
              type="button"
              className="btn-primary btn-start"
              onClick={startChallenge}
              disabled={loading}
            >
              {challenge ? 'Re-arm' : 'Arm'}
            </button>
            {error && <p className="error">{error}</p>}
          </section>
          <ScoreBoard
            stats={stats}
            onClear={() => {
              clearStats();
              setStats(getStats());
            }}
          />
        </aside>

        <div className="challenge-area">
          {loading && <p className="loading">Loading audio…</p>}
          {!loading && !challenge && (
            <div className="empty-state">
              <p>Choose a drill and arm the session.</p>
            </div>
          )}
          {challenge && !loading && (
            <>
              <Challenge
                challenge={challenge}
                playback={playbackAdapter}
                specialSession={specialSessionRef.current}
                onSubmit={handleSubmit}
                submitted={submitted}
                lastResult={lastResult}
              />
              {submitted && (
                <button type="button" className="btn-primary btn-next" onClick={handleNext}>
                  Next Round
                </button>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
