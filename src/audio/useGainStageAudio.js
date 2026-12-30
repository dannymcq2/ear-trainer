import { useCallback, useEffect, useRef, useState } from 'react';
import { dbToGain } from '../utils/audio.js';

export const STAGE_DEFS = [
  { id: 'trim', label: 'Stage 1 — input trim', min: -24, max: 24, def: 0 },
  { id: 'plugin', label: 'Stage 2 — plugin output', min: -24, max: 24, def: 0 },
  { id: 'fader', label: 'Stage 3 — fader', min: -24, max: 12, def: 0 },
];

const STEP_DUR = 60 / 140 / 4; // 140bpm, 16th notes
const LOOP_LEVEL = 0.4; // headroom so the chain is clean with every slider at 0
const KNEE = 0.7; // the "plugin" is transparent below this, saturates above it

// WaveShaper clamps its input to -1..1, so anything hotter flattens at the ends.
function makeShaperCurve() {
  const n = 2049;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    const y = a <= KNEE ? a : KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE));
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

/**
 * Builds a 3-stage gain chain (input trim -> saturating "plugin" -> fader)
 * with a synthesized 808 + hat + clap loop feeding it, and exposes per-stage
 * peak/clip readings for metering.
 */
export function useGainStageAudio() {
  const ctxRef = useRef(null);
  const nodesRef = useRef(null); // { preMix, gains, analysers, noiseBuffer }
  const schedTimerRef = useRef(null);
  const stepRef = useRef(0);
  const nextStepTimeRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const stageGainsRef = useRef(
    Object.fromEntries(STAGE_DEFS.map((s) => [s.id, s.def])),
  );

  const ensureGraph = useCallback(() => {
    if (nodesRef.current) return nodesRef.current;

    const ctx = new AudioContext();
    ctxRef.current = ctx;

    const preMix = ctx.createGain();
    preMix.gain.value = LOOP_LEVEL;

    const gains = {};
    const analysers = {};
    STAGE_DEFS.forEach((s) => {
      gains[s.id] = ctx.createGain();
      gains[s.id].gain.value = dbToGain(stageGainsRef.current[s.id]);
      analysers[s.id] = ctx.createAnalyser();
      analysers[s.id].fftSize = 2048;
    });

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeShaperCurve();
    shaper.oversample = '4x';

    preMix.connect(gains.trim);
    gains.trim.connect(analysers.trim);
    analysers.trim.connect(shaper);
    shaper.connect(gains.plugin);
    gains.plugin.connect(analysers.plugin);
    analysers.plugin.connect(gains.fader);
    gains.fader.connect(analysers.fader);
    analysers.fader.connect(ctx.destination);

    const len = Math.floor(ctx.sampleRate * 0.2);
    const noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    nodesRef.current = { preMix, gains, analysers, noiseBuffer };
    return nodesRef.current;
  }, []);

  const triggerSub = useCallback((ctx, preMix, t) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(1, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(env);
    env.connect(preMix);
    osc.start(t);
    osc.stop(t + 0.6);
  }, []);

  const triggerHat = useCallback((ctx, preMix, noiseBuffer, t, open) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    const env = ctx.createGain();
    const dur = open ? 0.16 : 0.045;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.55, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(hp);
    hp.connect(env);
    env.connect(preMix);
    src.start(t);
    src.stop(t + dur + 0.02);
  }, []);

  const triggerClap = useCallback((ctx, preMix, noiseBuffer, t) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 0.8;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.5, t + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(bp);
    bp.connect(env);
    env.connect(preMix);
    src.start(t);
    src.stop(t + 0.2);
  }, []);

  const scheduler = useCallback(function tick() {
    const ctx = ctxRef.current;
    const { preMix, noiseBuffer } = nodesRef.current;
    while (nextStepTimeRef.current < ctx.currentTime + 0.15) {
      const step = stepRef.current % 16;
      const t = nextStepTimeRef.current;
      if (step === 0 || step === 10) triggerSub(ctx, preMix, t);
      if (step % 2 === 0) triggerHat(ctx, preMix, noiseBuffer, t, false);
      if (step === 14) triggerHat(ctx, preMix, noiseBuffer, t, true);
      if (step === 4 || step === 12) triggerClap(ctx, preMix, noiseBuffer, t);
      nextStepTimeRef.current += STEP_DUR;
      stepRef.current += 1;
    }
    schedTimerRef.current = setTimeout(tick, 50);
  }, [triggerSub, triggerHat, triggerClap]);

  const play = useCallback(() => {
    ensureGraph();
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') ctx.resume();
    clearTimeout(schedTimerRef.current);
    stepRef.current = 0;
    nextStepTimeRef.current = ctx.currentTime + 0.05;
    scheduler();
    setIsPlaying(true);
  }, [ensureGraph, scheduler]);

  const stop = useCallback(() => {
    clearTimeout(schedTimerRef.current);
    ctxRef.current?.suspend();
    setIsPlaying(false);
  }, []);

  const setStageGainDb = useCallback((stageId, db) => {
    stageGainsRef.current[stageId] = db;
    const nodes = nodesRef.current;
    if (nodes) nodes.gains[stageId].gain.value = dbToGain(db);
  }, []);

  const resetToUnity = useCallback(() => {
    STAGE_DEFS.forEach((s) => setStageGainDb(s.id, s.def));
  }, [setStageGainDb]);

  // Returns { peakDb, clipping } for a stage; call from a rAF loop.
  const readStageLevel = useCallback((stageId) => {
    const nodes = nodesRef.current;
    if (!nodes) return { peakDb: -60, clipping: false };
    const analyser = nodes.analysers[stageId];
    const data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
    const peakDb = peak > 0 ? 20 * Math.log10(peak) : -60;
    return { peakDb, clipping: peak >= 0.985 };
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(schedTimerRef.current);
      ctxRef.current?.close();
      ctxRef.current = null;
      nodesRef.current = null;
    };
  }, []);

  return {
    isPlaying,
    play,
    stop,
    setStageGainDb,
    resetToUnity,
    readStageLevel,
  };
}
