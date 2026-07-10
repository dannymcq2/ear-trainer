import { randomChoice, randomInRange, uid } from '../utils/audio.js';
import { TRACKS } from '../data/tracks.js';
import { getEqBandsForDifficulty } from '../audio/eqEngine.js';
import { getCompChoicesForDifficulty } from '../audio/compEngine.js';
import { GAIN_STAGES } from '../audio/gainEngine.js';

const CHALLENGE_TYPES = [
  'eq',
  'level_match',
  'gain_stage',
  'level_rank',
  'null_test',
  'comp',
];

export function generateChallenge({
  type = randomChoice(CHALLENGE_TYPES),
  trackId,
  difficulty = randomChoice(['easy', 'medium', 'hard']),
} = {}) {
  const track = trackId
    ? TRACKS.find((t) => t.id === trackId) ?? TRACKS[0]
    : randomChoice(TRACKS);

  const base = {
    id: uid('challenge'),
    type,
    track_id: track.id,
    difficulty,
  };

  switch (type) {
    case 'eq':
      return generateEqChallenge(base);
    case 'level_match':
      return generateLevelMatchChallenge(base);
    case 'gain_stage':
      return generateGainStageChallenge(base);
    case 'level_rank':
      return generateLevelRankChallenge(base);
    case 'null_test':
      return generateNullTestChallenge(base);
    case 'comp':
      return generateCompChallenge(base);
    default:
      return generateEqChallenge(base);
  }
}

function generateEqChallenge(base) {
  const bands = getEqBandsForDifficulty(base.difficulty);
  const band = randomChoice(bands);
  const freq = randomInRange(band.minHz, band.maxHz);
  const gain_db =
    base.difficulty === 'easy'
      ? randomChoice([6, -6])
      : base.difficulty === 'medium'
        ? randomChoice([4, -4, 8, -8])
        : randomChoice([3, -3, 6, -6, 9, -9]);
  const q = base.difficulty === 'easy' ? 0.7 : base.difficulty === 'medium' ? 1.2 : 2.5;

  return {
    ...base,
    params: { freq, gain_db, q, correct_band_id: band.id },
    correctAnswer: band.id,
  };
}

function generateLevelMatchChallenge(base) {
  const range =
    base.difficulty === 'easy' ? [1, 3] : base.difficulty === 'medium' ? [2, 5] : [3, 6];
  const true_gain_db =
    Math.random() > 0.5
      ? randomInRange(range[0], range[1])
      : -randomInRange(range[0], range[1]);
  const tolerance_db = base.difficulty === 'easy' ? 2 : base.difficulty === 'medium' ? 1.5 : 1;

  return {
    ...base,
    params: { true_gain_db, tolerance_db },
    correctAnswer: true_gain_db,
  };
}

function generateGainStageChallenge(base) {
  const stage = randomChoice(GAIN_STAGES);
  const gain_db =
    base.difficulty === 'easy'
      ? randomChoice([3, -3, 6, -6])
      : randomChoice([2, -2, 4, -4, 6, -6]);

  return {
    ...base,
    params: { stage, gain_db },
    correctAnswer: stage,
  };
}

function generateLevelRankChallenge(base) {
  const stemDefs = [
    { id: 'kick', label: 'Kick' },
    { id: 'bass', label: 'Bass' },
    { id: 'vocal', label: 'Vocal' },
    { id: 'keys', label: 'Keys' },
  ];
  const count = base.difficulty === 'easy' ? 3 : 4;
  const selected = stemDefs.slice(0, count);

  const stems = selected.map((s) => ({
    ...s,
    gain_db: randomInRange(-6, 6),
  }));

  const correctOrder = [...stems]
    .sort((a, b) => b.gain_db - a.gain_db)
    .map((s) => s.id);

  return {
    ...base,
    params: { stems },
    correctAnswer: correctOrder,
  };
}

function generateNullTestChallenge(base) {
  const range =
    base.difficulty === 'easy' ? [0.5, 2] : base.difficulty === 'medium' ? [0.3, 3] : [0.1, 4];
  const true_gain_db = randomInRange(range[0], range[1]);
  const tolerance_db = base.difficulty === 'easy' ? 1 : base.difficulty === 'medium' ? 0.5 : 0.25;

  return {
    ...base,
    params: { true_gain_db, tolerance_db },
    correctAnswer: true_gain_db,
  };
}

function generateCompChallenge(base) {
  const choices = getCompChoicesForDifficulty(base.difficulty).filter((c) => c.id !== 'none');
  const preset = randomChoice(choices);

  return {
    ...base,
    params: {
      ratio: preset.ratio,
      threshold_db: preset.threshold_db,
      attack_ms: preset.attack_ms,
      release_ms: preset.release_ms,
      correct_preset_id: preset.id,
    },
    correctAnswer: preset.id,
  };
}

export function scoreChallenge(challenge, userGuess) {
  const { type, params, correctAnswer } = challenge;

  switch (type) {
    case 'eq':
      return {
        error_amount: userGuess === correctAnswer ? 0 : 1,
        score: userGuess === correctAnswer ? 100 : 0,
        correct_answer: correctAnswer,
      };
    case 'level_match':
    case 'null_test': {
      const error = Math.abs(userGuess - correctAnswer);
      const tolerance = params.tolerance_db;
      const score = Math.max(0, Math.round(100 * (1 - error / tolerance)));
      return { error_amount: error, score, correct_answer: correctAnswer };
    }
    case 'gain_stage':
      return {
        error_amount: userGuess === correctAnswer ? 0 : 1,
        score: userGuess === correctAnswer ? 100 : 0,
        correct_answer: correctAnswer,
      };
    case 'level_rank': {
      let correct = 0;
      userGuess.forEach((id, i) => {
        if (id === correctAnswer[i]) correct++;
      });
      const score = Math.round((correct / correctAnswer.length) * 100);
      return {
        error_amount: correctAnswer.length - correct,
        score,
        correct_answer: correctAnswer,
      };
    }
    case 'comp':
      return {
        error_amount: userGuess === correctAnswer ? 0 : 1,
        score: userGuess === correctAnswer ? 100 : 0,
        correct_answer: correctAnswer,
      };
    default:
      return { error_amount: 0, score: 0, correct_answer: correctAnswer };
  }
}

export function createAttempt(challenge, userGuess) {
  const result = scoreChallenge(challenge, userGuess);
  return {
    id: uid('attempt'),
    challenge_id: challenge.id,
    challenge_type: challenge.type,
    difficulty: challenge.difficulty,
    user_guess: userGuess,
    correct_answer: result.correct_answer,
    error_amount: result.error_amount,
    score: result.score,
    timestamp: Date.now(),
  };
}

export { CHALLENGE_TYPES };
