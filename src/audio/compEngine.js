import { getAudioContext } from './playback.js';

export const COMP_PRESETS = {
  light: { ratio: 2, threshold_db: -24, attack_ms: 20, release_ms: 200, label: 'Light (2:1)' },
  medium: { ratio: 4, threshold_db: -18, attack_ms: 10, release_ms: 120, label: 'Medium (4:1)' },
  heavy: { ratio: 8, threshold_db: -12, attack_ms: 5, release_ms: 80, label: 'Heavy (8:1)' },
  limiter: { ratio: 20, threshold_db: -6, attack_ms: 1, release_ms: 50, label: 'Limiter' },
};

export function createCompressorEffect({ ratio, threshold_db, attack_ms, release_ms }) {
  const ctx = getAudioContext();
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = threshold_db;
  compressor.ratio.value = ratio;
  compressor.attack.value = attack_ms / 1000;
  compressor.release.value = release_ms / 1000;
  compressor.knee.value = 6;
  return { input: compressor, output: compressor, nodes: [compressor] };
}

export function getCompChoicesForDifficulty(difficulty) {
  if (difficulty === 'hard') {
    return [
      { id: 'light', ...COMP_PRESETS.light },
      { id: 'medium', ...COMP_PRESETS.medium },
      { id: 'heavy', ...COMP_PRESETS.heavy },
      { id: 'limiter', ...COMP_PRESETS.limiter },
    ];
  }
  if (difficulty === 'medium') {
    return [
      { id: 'light', ...COMP_PRESETS.light },
      { id: 'medium', ...COMP_PRESETS.medium },
      { id: 'heavy', ...COMP_PRESETS.heavy },
    ];
  }
  return [
    { id: 'none', label: 'No Compression', ratio: 1, threshold_db: 0, attack_ms: 0, release_ms: 0 },
    { id: 'light', ...COMP_PRESETS.light },
    { id: 'heavy', ...COMP_PRESETS.heavy },
  ];
}

export function scoreCompGuess(guessedId, correctId) {
  return guessedId === correctId ? 100 : 0;
}
