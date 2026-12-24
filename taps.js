// Shared protocol for the server, the student controller and the preview.
export const TAP_LIMIT = 10;
export const BATCH_MS = 250;
export const MAX_BATCH = Math.ceil((TAP_LIMIT * BATCH_MS) / 1000);
export const GRACE_MS = 800;
export const RUSH_MS = 500;
export const MAX_AGE = 1300;

// Convert a batch from one calibrated monotonic clock to race time.
// Discard invalid samples individually so a late tap cannot erase valid ones.
export function tapTimes(packet, cutoff, limit, arrival) {
  if (
    !Number.isFinite(cutoff) ||
    !Number.isFinite(arrival) ||
    !validCount(packet.n) ||
    !Array.isArray(packet.times) ||
    packet.times.length !== packet.n ||
    arrival >= limit + GRACE_MS
  )
    return [];
  const result = [];
  for (const stamp of packet.times) {
    if (!Number.isFinite(stamp) || stamp < 0 || stamp >= cutoff) continue;
    const time = limit + (stamp - cutoff);
    if (time < 0 || time > arrival + 25 || arrival - time > MAX_AGE) continue;
    result.push(Math.floor(Math.min(time, arrival)));
  }
  return result;
}

export function creditTimes(recent, times, earliest) {
  let count = 0;
  for (const time of times) {
    if (time >= earliest && time >= (recent.at(-1) ?? 0))
      count += credit(recent, 1, time);
  }
  return count;
}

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
