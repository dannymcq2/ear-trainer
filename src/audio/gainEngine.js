import { getAudioContext } from './playback.js';
import { dbToGain } from '../utils/audio.js';

export function createLevelMatchEffect({ true_gain_db }) {
  const ctx = getAudioContext();
  const gainNode = ctx.createGain();
  gainNode.gain.value = dbToGain(true_gain_db);
  return { input: gainNode, output: gainNode, nodes: [gainNode], true_gain_db };
}

function createLoopingSource(ctx, buffer) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

export function createLevelMatchSession(buffer, trueGainDb) {
  const ctx = getAudioContext();

  const refGain = ctx.createGain();
  const modGain = ctx.createGain();
  modGain.gain.value = dbToGain(trueGainDb);

  const userGain = ctx.createGain();
  userGain.gain.value = 1;

  const output = ctx.createGain();
  refGain.connect(output);
  userGain.connect(output);
  output.connect(ctx.destination);

  let reference = null;
  let modified = null;
  let mode = 'reference';
  let playing = false;

  function wireSources() {
    reference = createLoopingSource(ctx, buffer);
    modified = createLoopingSource(ctx, buffer);
    reference.connect(refGain);
    modified.connect(modGain);
    modGain.connect(userGain);
  }

  return {
    play() {
      if (playing) return;
      wireSources();
      reference.start(0);
      modified.start(0);
      playing = true;
    },
    pause() {
      if (!playing) return;
      reference.stop();
      modified.stop();
      reference.disconnect();
      modified.disconnect();
      playing = false;
    },
    setMode(next) {
      mode = next;
      if (mode === 'reference') {
        refGain.gain.setValueAtTime(1, ctx.currentTime);
        userGain.gain.setValueAtTime(0, ctx.currentTime);
      } else {
        refGain.gain.setValueAtTime(0, ctx.currentTime);
        userGain.gain.setValueAtTime(1, ctx.currentTime);
      }
    },
    setUserGainDb(db) {
      userGain.gain.setValueAtTime(dbToGain(db), ctx.currentTime);
    },
    getMode() {
      return mode;
    },
    dispose() {
      try {
        reference?.stop();
        modified?.stop();
      } catch {
        // already stopped
      }
      reference?.disconnect();
      modified?.disconnect();
      [refGain, modGain, userGain, output].forEach((n) => n.disconnect());
    },
  };
}

export function scoreLevelMatch(userGainDb, trueGainDb, toleranceDb) {
  const error = Math.abs(userGainDb - trueGainDb);
  const score = Math.max(0, Math.round(100 * (1 - error / toleranceDb)));
  return { error, score };
}

export const GAIN_STAGES = ['track', 'bus', 'master'];

export function createGainStageEffect({ stage, gain_db }) {
  const ctx = getAudioContext();
  const trackGain = ctx.createGain();
  const busGain = ctx.createGain();
  const masterGain = ctx.createGain();

  const gains = { track: trackGain, bus: busGain, master: masterGain };
  gains[stage].gain.value = dbToGain(gain_db);

  trackGain.connect(busGain);
  busGain.connect(masterGain);

  return {
    input: trackGain,
    output: masterGain,
    nodes: [trackGain, busGain, masterGain],
    stage,
    gain_db,
  };
}

export function scoreGainStage(guessedStage, correctStage) {
  return guessedStage === correctStage ? 100 : 0;
}

export function createLevelRankSession(stems) {
  const ctx = getAudioContext();
  const stemNodes = stems.map((stem) => {
    const gain = ctx.createGain();
    gain.gain.value = dbToGain(stem.gain_db);
    return { id: stem.id, label: stem.label, buffer: stem.buffer, gain, true_gain_db: stem.gain_db, source: null };
  });

  const bus = ctx.createGain();
  stemNodes.forEach((s) => s.gain.connect(bus));
  bus.connect(ctx.destination);

  let playing = false;

  return {
    stems: stemNodes,
    setUserGain(stemId, db) {
      const stem = stemNodes.find((s) => s.id === stemId);
      if (stem) stem.gain.gain.setValueAtTime(dbToGain(db), ctx.currentTime);
    },
    play() {
      if (playing) return;
      stemNodes.forEach((s) => {
        s.source = createLoopingSource(ctx, s.buffer);
        s.source.connect(s.gain);
        s.source.start(0);
      });
      playing = true;
    },
    pause() {
      if (!playing) return;
      stemNodes.forEach((s) => {
        try {
          s.source?.stop();
        } catch {
          // already stopped
        }
        s.source?.disconnect();
        s.source = null;
      });
      playing = false;
    },
    dispose() {
      this.pause();
      stemNodes.forEach((s) => s.gain.disconnect());
      bus.disconnect();
    },
  };
}

export function scoreLevelRank(userOrder, correctOrder) {
  let correctPositions = 0;
  userOrder.forEach((id, i) => {
    if (id === correctOrder[i]) correctPositions++;
  });
  return Math.round((correctPositions / correctOrder.length) * 100);
}

export function createNullTestSession(buffer, trueGainDb) {
  const ctx = getAudioContext();

  const invertGain = ctx.createGain();
  invertGain.gain.value = -1;

  const userGain = ctx.createGain();
  userGain.gain.value = dbToGain(trueGainDb);

  const sum = ctx.createGain();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;

  sum.connect(analyser);
  analyser.connect(ctx.destination);

  let original = null;
  let inverted = null;
  const data = new Float32Array(analyser.fftSize);
  let playing = false;
  let rafId = null;
  let onRms = null;

  function measure() {
    analyser.getFloatTimeDomainData(data);
    let sumSq = 0;
    for (let i = 0; i < data.length; i++) sumSq += data[i] * data[i];
    const rms = Math.sqrt(sumSq / data.length);
    onRms?.(rms);
    rafId = requestAnimationFrame(measure);
  }

  return {
    setUserGainDb(db) {
      userGain.gain.setValueAtTime(dbToGain(db), ctx.currentTime);
    },
    setOnRms(cb) {
      onRms = cb;
    },
    play() {
      if (playing) return;
      original = createLoopingSource(ctx, buffer);
      inverted = createLoopingSource(ctx, buffer);
      original.connect(sum);
      inverted.connect(invertGain);
      invertGain.connect(userGain);
      userGain.connect(sum);
      original.start(0);
      inverted.start(0);
      playing = true;
      measure();
    },
    pause() {
      if (!playing) return;
      original.stop();
      inverted.stop();
      original.disconnect();
      inverted.disconnect();
      playing = false;
      if (rafId) cancelAnimationFrame(rafId);
    },
    dispose() {
      this.pause();
      [invertGain, userGain, sum, analyser].forEach((n) => n.disconnect());
    },
    true_gain_db: trueGainDb,
  };
}

export function scoreNullTest(userGainDb, trueGainDb, toleranceDb) {
  const error = Math.abs(userGainDb - trueGainDb);
  const score = Math.max(0, Math.round(100 * (1 - error / toleranceDb)));
  return { error, score };
}
