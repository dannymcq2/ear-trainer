const STORAGE_KEY = 'ear-trainer-history';
const MAX_ENTRIES = 200;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function save(history) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, MAX_ENTRIES)));
}

export function getHistory() {
  return load();
}

export function addToHistory(attempt) {
  const history = load();
  history.unshift(attempt);
  save(history);
  return history;
}

export function getRecentAttempts(limit = 10) {
  return load().slice(0, limit);
}

export function getScoreTrend(limit = 20) {
  const recent = load().slice(0, limit).reverse();
  return recent.map((a, i) => ({
    index: i + 1,
    score: a.score,
    type: a.challenge_type,
    timestamp: a.timestamp,
  }));
}

export function clearHistory() {
  save([]);
}
