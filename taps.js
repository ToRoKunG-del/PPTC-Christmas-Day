// Shared protocol for the server, the student controller and the preview.
export const TAP_LIMIT = 10;
export const BATCH_MS = 250;
export const MAX_BATCH = Math.ceil((TAP_LIMIT * BATCH_MS) / 1000);

export function validCount(n) {
  return Number.isInteger(n) && n > 0 && n <= MAX_BATCH;
}

// Count only taps actually credited in the trailing second. The caller owns
// the history for one player and resets it when the race changes.
export function credit(recent, n, now) {
  if (!validCount(n)) return 0;
  while (recent.length && recent[0] + 1000 <= now) recent.shift();
  const accepted = Math.min(n, TAP_LIMIT - recent.length);
  for (let i = 0; i < accepted; i++) recent.push(now);
  return accepted;
}

// Wait at most one batch interval plus 50 ms for network jitter. When
// overloaded, take a partial batch without waiting for the next whole batch.
export const MAX_WAIT = BATCH_MS + 50;
export function batchWait(recent, n, now) {
  if (!recent || !validCount(n)) return 0;
  const first = recent.length - TAP_LIMIT;
  const due = (i) => (i < 0 ? 0 : Math.max(0, recent[i] + 1000 - now));
  const cutoff = Math.min(MAX_WAIT, due(first) + 100);
  for (let i = first + n - 1; i >= first; i--) {
    const wait = due(i);
    if (wait <= cutoff) return Math.ceil(wait);
  }
  return 0;
}
