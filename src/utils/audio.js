/** Convert linear gain to decibels */
export function gainToDb(gain) {
  if (gain <= 0) return -Infinity;
  return 20 * Math.log10(gain);
}

/** Convert decibels to linear gain */
export function dbToGain(db) {
  return Math.pow(10, db / 20);
}

/** Clamp a value between min and max */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Random float in [min, max) */
export function randomInRange(min, max) {
  return min + Math.random() * (max - min);
}

/** Pick random item from array */
export function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Generate a unique id */
export function uid(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Score from error amount — 100 at zero error, decays with tolerance */
export function scoreFromError(error, tolerance, maxScore = 100) {
  const normalized = clamp(1 - error / tolerance, 0, 1);
  return Math.round(normalized * maxScore);
}

/** Shuffle array in place */
export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
