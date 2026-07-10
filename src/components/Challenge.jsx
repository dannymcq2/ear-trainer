import { useState, useEffect } from 'react';
import { getEqBandsForDifficulty } from '../audio/eqEngine.js';
import { getCompChoicesForDifficulty } from '../audio/compEngine.js';
import { GAIN_STAGES } from '../audio/gainEngine.js';
import { getTrackById } from '../data/tracks.js';

const TYPE_LABELS = {
  eq: 'EQ Identification',
  level_match: 'Level Matching',
  gain_stage: 'Gain Staging',
  level_rank: 'Level Ranking',
  null_test: 'Null Test',
  comp: 'Compression',
};

const STAGE_LABELS = { track: 'Track', bus: 'Bus', master: 'Master' };

export default function Challenge({
  challenge,
  playback,
  specialSession,
  onSubmit,
  submitted,
  lastResult,
}) {
  const [guess, setGuess] = useState(null);
  const [levelDb, setLevelDb] = useState(0);
  const [nullDb, setNullDb] = useState(0);
  const [rms, setRms] = useState(0);
  const [rankOrder, setRankOrder] = useState([]);
  const [listenMode, setListenMode] = useState('reference');

  useEffect(() => {
    setGuess(null);
    setLevelDb(0);
    setNullDb(0);
    setRms(0);
    setListenMode('reference');
    if (challenge?.type === 'level_rank') {
      setRankOrder(challenge.params.stems.map((s) => s.id));
    }
  }, [challenge?.id]);

  useEffect(() => {
    if (challenge?.type === 'level_match' && specialSession) {
      specialSession.setMode(listenMode);
    }
  }, [listenMode, challenge?.type, specialSession]);

  useEffect(() => {
    if (challenge?.type === 'level_match' && specialSession) {
      specialSession.setUserGainDb(levelDb);
    }
  }, [levelDb, challenge?.type, specialSession]);

  useEffect(() => {
    if (challenge?.type === 'null_test' && specialSession) {
      specialSession.setUserGainDb(nullDb);
      specialSession.setOnRms(setRms);
    }
  }, [nullDb, challenge?.type, specialSession]);

  const handleSubmit = () => {
    if (!challenge || submitted) return;
    let answer;
    switch (challenge.type) {
      case 'eq':
      case 'gain_stage':
      case 'comp':
        answer = guess;
        break;
      case 'level_match':
      case 'null_test':
        answer = challenge.type === 'level_match' ? levelDb : nullDb;
        break;
      case 'level_rank':
        answer = rankOrder;
        break;
      default:
        return;
    }
    if (answer === null || answer === undefined) return;
    onSubmit(answer);
  };

  const canSubmit = () => {
    if (submitted) return false;
    switch (challenge.type) {
      case 'eq':
      case 'gain_stage':
      case 'comp':
        return guess !== null;
      case 'level_match':
      case 'null_test':
        return true;
      case 'level_rank':
        return rankOrder.length === challenge.params.stems.length;
      default:
        return false;
    }
  };

  const moveRank = (index, direction) => {
    const next = [...rankOrder];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setRankOrder(next);
  };

  if (!challenge) return null;

  const track = getTrackById(challenge.track_id);
  const usesAB = ['eq', 'gain_stage', 'comp'].includes(challenge.type);

  return (
    <section className="challenge">
      <header className="challenge-header">
        <div>
          <span className="challenge-type">{TYPE_LABELS[challenge.type]}</span>
          <h2>{track.name}</h2>
        </div>
        <span className={`difficulty-badge ${challenge.difficulty}`}>
          {challenge.difficulty}
        </span>
      </header>

      <div className="transport">
        <button type="button" className="btn-primary" onClick={() => playback.togglePlay()}>
          {playback.getState().playing ? 'Pause' : 'Play'}
        </button>
        {usesAB && (
          <button
            type="button"
            className={`btn-secondary ${playback.getState().showingModified ? 'active' : ''}`}
            onClick={() => playback.toggleAB()}
          >
            {playback.getState().showingModified ? 'Modified (B)' : 'Original (A)'}
          </button>
        )}
      </div>

      <div className="challenge-controls">
        {challenge.type === 'eq' && (
          <EqControls
            difficulty={challenge.difficulty}
            guess={guess}
            onGuess={setGuess}
            disabled={submitted}
          />
        )}

        {challenge.type === 'level_match' && (
          <LevelMatchControls
            levelDb={levelDb}
            onChange={setLevelDb}
            listenMode={listenMode}
            onListenMode={setListenMode}
            disabled={submitted}
          />
        )}

        {challenge.type === 'gain_stage' && (
          <GainStageControls guess={guess} onGuess={setGuess} disabled={submitted} />
        )}

        {challenge.type === 'level_rank' && (
          <LevelRankControls
            stems={challenge.params.stems}
            order={rankOrder}
            onMove={moveRank}
            disabled={submitted}
          />
        )}

        {challenge.type === 'null_test' && (
          <NullTestControls nullDb={nullDb} onChange={setNullDb} rms={rms} disabled={submitted} />
        )}

        {challenge.type === 'comp' && (
          <CompControls
            difficulty={challenge.difficulty}
            guess={guess}
            onGuess={setGuess}
            disabled={submitted}
          />
        )}
      </div>

      <div className="challenge-actions">
        <button
          type="button"
          className="btn-primary"
          onClick={handleSubmit}
          disabled={!canSubmit()}
        >
          Submit
        </button>
      </div>

      {submitted && lastResult && (
        <div className={`result-panel ${lastResult.score >= 70 ? 'good' : 'poor'}`}>
          <p className="result-score">Score: {lastResult.score}</p>
          {challenge.type === 'eq' && (
            <p>
              Correct band: <strong>{String(lastResult.correct_answer)}</strong>
            </p>
          )}
          {(challenge.type === 'level_match' || challenge.type === 'null_test') && (
            <p>
              Target: <strong>{lastResult.correct_answer.toFixed(2)} dB</strong> — Error:{' '}
              {lastResult.error_amount.toFixed(2)} dB
            </p>
          )}
          {challenge.type === 'gain_stage' && (
            <p>
              Mis-gained stage: <strong>{STAGE_LABELS[lastResult.correct_answer]}</strong>
            </p>
          )}
          {challenge.type === 'comp' && (
            <p>
              Correct: <strong>{lastResult.correct_answer}</strong>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function EqControls({ difficulty, guess, onGuess, disabled }) {
  const bands = getEqBandsForDifficulty(difficulty);
  return (
    <div className="option-grid">
      <p className="control-hint">Which frequency band was boosted or cut?</p>
      {bands.map((band) => (
        <button
          key={band.id}
          type="button"
          className={guess === band.id ? 'active' : ''}
          onClick={() => onGuess(band.id)}
          disabled={disabled}
        >
          {band.label}
        </button>
      ))}
    </div>
  );
}

function LevelMatchControls({ levelDb, onChange, listenMode, onListenMode, disabled }) {
  return (
    <div className="slider-control">
      <p className="control-hint">Match the modified clip to the reference level.</p>
      <div className="listen-toggle">
        <button
          type="button"
          className={listenMode === 'reference' ? 'active' : ''}
          onClick={() => onListenMode('reference')}
        >
          Reference
        </button>
        <button
          type="button"
          className={listenMode === 'modified' ? 'active' : ''}
          onClick={() => onListenMode('modified')}
        >
          Your Level
        </button>
      </div>
      <label>
        Gain: {levelDb.toFixed(1)} dB
        <input
          type="range"
          min={-12}
          max={12}
          step={0.1}
          value={levelDb}
          onChange={(e) => onChange(Number(e.target.value))}
          disabled={disabled}
        />
      </label>
    </div>
  );
}

function GainStageControls({ guess, onGuess, disabled }) {
  return (
    <div className="option-grid">
      <p className="control-hint">Which stage in the chain is mis-gained?</p>
      {GAIN_STAGES.map((stage) => (
        <button
          key={stage}
          type="button"
          className={guess === stage ? 'active' : ''}
          onClick={() => onGuess(stage)}
          disabled={disabled}
        >
          {STAGE_LABELS[stage]}
        </button>
      ))}
    </div>
  );
}

function LevelRankControls({ stems, order, onMove, disabled }) {
  const stemMap = Object.fromEntries(stems.map((s) => [s.id, s]));
  return (
    <div className="rank-control">
      <p className="control-hint">Rank loudest to quietest (top = loudest).</p>
      <ol>
        {order.map((id, i) => (
          <li key={id}>
            <span>{stemMap[id]?.label ?? id}</span>
            <span className="rank-actions">
              <button type="button" onClick={() => onMove(i, -1)} disabled={disabled || i === 0}>
                ↑
              </button>
              <button
                type="button"
                onClick={() => onMove(i, 1)}
                disabled={disabled || i === order.length - 1}
              >
                ↓
              </button>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function NullTestControls({ nullDb, onChange, rms, disabled }) {
  const rmsDb = rms > 0 ? 20 * Math.log10(rms) : -60;
  const meterPercent = Math.max(0, Math.min(100, ((rmsDb + 60) / 60) * 100));

  return (
    <div className="null-test-control">
      <p className="control-hint">
        Adjust gain until the original and inverted signals cancel (meter goes quiet).
      </p>
      <div className="rms-meter">
        <div className="rms-fill" style={{ width: `${100 - meterPercent}%` }} />
        <span className="rms-label">{rmsDb.toFixed(1)} dBFS</span>
      </div>
      <label>
        Gain: {nullDb.toFixed(2)} dB
        <input
          type="range"
          min={-6}
          max={6}
          step={0.05}
          value={nullDb}
          onChange={(e) => onChange(Number(e.target.value))}
          disabled={disabled}
        />
      </label>
    </div>
  );
}

function CompControls({ difficulty, guess, onGuess, disabled }) {
  const choices = getCompChoicesForDifficulty(difficulty);
  return (
    <div className="option-grid">
      <p className="control-hint">Identify the compression setting (A/B toggle above).</p>
      {choices.map((c) => (
        <button
          key={c.id}
          type="button"
          className={guess === c.id ? 'active' : ''}
          onClick={() => onGuess(c.id)}
          disabled={disabled}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
