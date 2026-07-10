const STORAGE_KEY = 'ear-trainer-scores';

const defaultStats = () => ({
  totalAttempts: 0,
  totalScore: 0,
  byType: {},
  byDifficulty: {},
  eqBands: {},
});

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : defaultStats();
  } catch {
    return defaultStats();
  }
}

function save(stats) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
}

export function getStats() {
  return load();
}

export function recordAttempt(attempt) {
  const stats = load();
  stats.totalAttempts += 1;
  stats.totalScore += attempt.score;

  const type = attempt.challenge_type;
  if (!stats.byType[type]) {
    stats.byType[type] = { attempts: 0, totalScore: 0 };
  }
  stats.byType[type].attempts += 1;
  stats.byType[type].totalScore += attempt.score;

  const diff = attempt.difficulty;
  if (!stats.byDifficulty[diff]) {
    stats.byDifficulty[diff] = { attempts: 0, totalScore: 0 };
  }
  stats.byDifficulty[diff].attempts += 1;
  stats.byDifficulty[diff].totalScore += attempt.score;

  if (type === 'eq' && attempt.correct_answer) {
    const band = attempt.user_guess;
    if (!stats.eqBands[band]) {
      stats.eqBands[band] = { attempts: 0, correct: 0 };
    }
    stats.eqBands[band].attempts += 1;
    if (attempt.score === 100) stats.eqBands[band].correct += 1;
  }

  save(stats);
  return stats;
}

export function getAverageScore(stats = load()) {
  if (stats.totalAttempts === 0) return 0;
  return Math.round(stats.totalScore / stats.totalAttempts);
}

export function getTypeAverage(stats, type) {
  const entry = stats.byType[type];
  if (!entry || entry.attempts === 0) return null;
  return Math.round(entry.totalScore / entry.attempts);
}

export function clearStats() {
  save(defaultStats());
}
