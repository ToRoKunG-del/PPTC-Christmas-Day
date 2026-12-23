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

// If network jitter makes a batch arrive slightly early, wait for room.
// Never move the clock forward or grant taps against a future second.
export function batchWait(recent, n, now) {
  if (!recent || !validCount(n)) return 0;
  const index = recent.length + n - TAP_LIMIT - 1;
  if (index < 0) return 0;
  const remaining = recent[index] + 1000 - now;
  return remaining > 0 && remaining <= 150 ? Math.ceil(remaining) + 1 : 0;
}
