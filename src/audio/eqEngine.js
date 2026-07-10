import { getAudioContext } from './playback.js';

export const EQ_BANDS_EASY = [
  { id: 'low', label: 'Low', minHz: 20, maxHz: 250 },
  { id: 'low_mid', label: 'Low-Mid', minHz: 250, maxHz: 800 },
  { id: 'mid', label: 'Mid', minHz: 800, maxHz: 2500 },
  { id: 'high_mid', label: 'High-Mid', minHz: 2500, maxHz: 6000 },
  { id: 'high', label: 'High', minHz: 6000, maxHz: 16000 },
];

export const EQ_BANDS_MEDIUM = [
  { id: 'sub', label: 'Sub (60–120 Hz)', minHz: 60, maxHz: 120 },
  { id: 'low', label: 'Low (120–350 Hz)', minHz: 120, maxHz: 350 },
  { id: 'low_mid', label: 'Low-Mid (350–900 Hz)', minHz: 350, maxHz: 900 },
  { id: 'mid', label: 'Mid (900–2.5 kHz)', minHz: 900, maxHz: 2500 },
  { id: 'high_mid', label: 'High-Mid (2.5–6 kHz)', minHz: 2500, maxHz: 6000 },
  { id: 'high', label: 'High (6–12 kHz)', minHz: 6000, maxHz: 12000 },
];

export const EQ_BANDS_HARD = [
  { id: '80', label: '80 Hz', minHz: 70, maxHz: 90 },
  { id: '200', label: '200 Hz', minHz: 180, maxHz: 220 },
  { id: '500', label: '500 Hz', minHz: 450, maxHz: 550 },
  { id: '1k', label: '1 kHz', minHz: 900, maxHz: 1100 },
  { id: '2k5', label: '2.5 kHz', minHz: 2200, maxHz: 2800 },
  { id: '5k', label: '5 kHz', minHz: 4500, maxHz: 5500 },
  { id: '8k', label: '8 kHz', minHz: 7000, maxHz: 9000 },
];

export function getEqBandsForDifficulty(difficulty) {
  if (difficulty === 'hard') return EQ_BANDS_HARD;
  if (difficulty === 'medium') return EQ_BANDS_MEDIUM;
  return EQ_BANDS_EASY;
}

export function findBandForFrequency(bands, freq) {
  return bands.find((b) => freq >= b.minHz && freq <= b.maxHz) ?? bands[0];
}

export function createEqEffect({ freq, gain_db, q }) {
  const ctx = getAudioContext();
  const filter = ctx.createBiquadFilter();
  filter.type = 'peaking';
  filter.frequency.value = freq;
  filter.Q.value = q;
  filter.gain.value = gain_db;
  return { input: filter, output: filter, nodes: [filter] };
}

export function scoreEqGuess(guessedBandId, correctBandId) {
  return guessedBandId === correctBandId ? 100 : 0;
}
