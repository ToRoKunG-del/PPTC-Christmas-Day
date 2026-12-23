import { randomUUID, randomInt } from "node:crypto";
export const names = [
  "Red Rocket",
  "Blue Blizzard",
  "Green Elf",
  "Golden Star",
  "Purple Magic",
  "Orange Flame",
  "Pink Candy",
  "Snow Knight",
];
export const points = [100, 80, 60, 50, 40, 30, 20, 10];
function ensure(ok, msg) {
  if (!ok) throw Error(msg);
}
function checkMode(mode) {
  ensure(mode === "normal" || mode === "realistic", "กรุณาเลือกโหมดการแข่งขัน");
}
export function defaultRounds() {
  return [800, 1000, 1200].map((meters) => ({ meters, seconds: 120 }));
}
function validateRounds(rounds) {
  ensure(
    Array.isArray(rounds) && rounds.length >= 1 && rounds.length <= 99,
    "กำหนดจำนวนรอบได้ 1–99 รอบ",
  );
  return rounds.map((row, i) => {
    const { meters, seconds } = row ?? {};
    ensure(
      Number.isInteger(meters) && meters >= 1 && meters <= 99999,
      `รอบ ${i + 1} ระบุระยะทาง 1–99,999 เมตร`,
    );
    ensure(
      Number.isInteger(seconds) && seconds >= 1 && seconds <= 5999,
      `รอบ ${i + 1} ระบุเวลา 1 วินาที ถึง 99 นาที 59 วินาที`,
    );
    return { meters, seconds };
  });
}
function canConfigure(g) {
  return (
    g.phase === "lobby" || (g.phase === "results" && g.round < g.rounds.length)
  );
}
export function setRounds(g, rounds) {
  ensure(canConfigure(g), "แก้ไขได้ก่อนเริ่มรอบเท่านั้น");
  const next = validateRounds(rounds);
  ensure(next.length > g.round, "ต้องมีรอบที่ยังไม่เริ่มอย่างน้อย 1 รอบ");
  for (let i = 0; i < g.round; i++) {
    ensure(
      next[i].meters === g.rounds[i].meters &&
        next[i].seconds === g.rounds[i].seconds,
      "เปลี่ยนรอบที่แข่งจบแล้วไม่ได้",
    );
  }
  g.rounds = next;
}
export function setMode(g, mode) {
  checkMode(mode);
  ensure(canConfigure(g), "เปลี่ยนโหมดได้ก่อนเริ่มรอบเท่านั้น");
  g.mode = mode;
}
// Clients and saved rooms from before mode selection used the full event schedule.
export function create(
  capacity,
  teamCount,
  mode = "realistic",
  rounds = defaultRounds(),
) {
  checkMode(mode);
  ensure(
    Number.isInteger(capacity) && capacity >= 1 && capacity <= 80,
    "ระบุจำนวนผู้เล่น 1–80 คน",
  );
  ensure(
    Number.isInteger(teamCount) &&
      teamCount >= Math.min(capacity, 2) &&
      teamCount <= Math.min(capacity, 8) &&
      teamCount * 10 >= capacity,
    "เลือกจำนวนทีมให้พอดี สูงสุด 10 คนต่อทีม",
  );
  return {
    id: randomUUID(),
    code: String(randomInt(100000, 1000000)),
    capacity,
    phase: "lobby",
    mode,
    rounds: validateRounds(rounds),
    round: 0,
    players: [],
    results: [],
    teams: names
      .slice(0, teamCount)
      .map((name, i) => ({ i, name, score: 0, d: 0, count: 0 })),
  };
}
export function join(g, key, name) {
  const existing = g.players.find((p) => p.key === key);
  if (existing) return existing;
  ensure(g.phase === "lobby", "ห้องนี้เริ่มแข่งขันแล้ว");
  ensure(g.players.length < g.capacity, "ห้องเต็มแล้ว");
  const min = Math.min(...g.teams.map((t) => t.count));
  const options = g.teams.filter((t) => t.count === min);
  const t = options[randomInt(options.length)];
  const label = String(name || "")
    .replace(/[^\p{L}\p{N}\p{M} ._-]/gu, "")
    .trim()
    .slice(0, 18);
  ensure(label, "กรอกชื่อเล่นก่อนเข้าห้อง");
  t.count++;
  const p = {
    key,
    name: label,
    id: randomUUID(),
    team: t.i,
    total: 0,
    penalties: 0,
  };
  g.players.push(p);
  return p;
}
export function remove(g, id) {
  ensure(g.phase === "lobby", "ปรับผู้เล่นได้ก่อนแข่งเท่านั้น");
  const p = g.players.find((x) => x.id === id);
  ensure(p, "ไม่พบผู้เล่น");
  g.teams[p.team].count--;
  g.players = g.players.filter((x) => x !== p);
}
export function start(g, practice = false) {
  ensure(
    canConfigure(g) && (!practice || g.phase === "lobby"),
    "ยังเริ่มรอบใหม่ไม่ได้",
  );
  ensure(
    g.players.length > 0 && (practice || g.players.length === g.capacity),
    "รอผู้เล่นให้ครบ หรือปรับจำนวนก่อนเริ่ม",
  );
  if (!practice) g.round++;
  const course = practice
    ? { meters: 200, seconds: 15 }
    : g.rounds[g.round - 1];
  Object.assign(g, {
    phase: "race",
    run: randomUUID(),
    elapsed: -3000,
    signal: "ready",
    from: -3000,
    until: 0,
    target: course.meters,
    limit: course.seconds * 1000,
    manual: null,
    sequence: 0,
  });
  for (const t of g.teams)
    Object.assign(t, {
      d: 0,
      finish: null,
      gift: 0,
      won: false,
      bonusAt: null,
      rank: 0,
      earned: 0,
    });
  for (const p of g.players)
    Object.assign(p, {
      seq: 0,
      taps: 0,
      recent: [],
      frozen: 0,
      penalty: false,
    });
}
export function pause(g) {
  ensure(["race", "paused"].includes(g.phase), "ยังไม่มีการแข่งขัน");
  g.phase = g.phase === "race" ? "paused" : "race";
}
function schedule(g) {
  const x = g.elapsed;
  if (x < 0) return ["ready", 0];
  if (g.mode === "normal") return ["go", g.limit];
  if (g.round === 0)
    return x < 5000
      ? ["go", 5000]
      : x < 6000
        ? ["warn", 6000]
        : x < 9000
          ? ["red", 9000]
          : ["turbo", 15000];
  // Keep the final sprint proportional on short courses.
  const sprint =
    g.round === g.rounds.length
      ? g.limit - Math.min(15000, g.limit / 8)
      : g.limit;
  if (x >= sprint) return ["turbo", g.limit];
  const cycle = Math.floor(x / 30000) * 30000;
  const events = [
    [8000, "go"],
    [9000, "warn"],
    [12500, "red"],
    [16000, "go"],
    [21000, g.round > 1 ? "turbo" : "go"],
    [26000, g.round > 1 ? "gift" : "go"],
    [30000, g.round >= 3 ? "storm" : "go"],
  ];
  const [end, sig] = events.find(([end]) => x < end + cycle);
  return [sig, Math.min(cycle + end, sprint)];
}
function signal(g) {
  if (g.manual && g.elapsed >= g.manual.end) g.manual = null;
  let [s, until] = schedule(g);
  if (g.mode !== "normal" && g.manual) {
    const { name, end } = g.manual;
    const warn = name === "red" && end - g.elapsed > 3500;
    s = warn ? "warn" : name;
    until = warn ? end - 3500 : end;
  }
  if (s !== g.signal) {
    if (g.signal === "red") {
      for (const p of g.players)
        if (p.penalty) {
          p.frozen = g.elapsed + 2000;
          p.penalty = false;
        }
    }
    if (s === "gift")
      for (const t of g.teams) {
        t.gift = 0;
        t.won = false;
      }
    g.signal = s;
    g.from = g.elapsed;
    g.sequence++;
  }
  g.until = Math.min(until, g.limit);
}
export function effect(g, name) {
  ensure(g.mode !== "normal", "โหมดปกติไม่มีเหตุการณ์พิเศษ");
  ensure(
    g.phase === "race" &&
      g.elapsed >= 0 &&
      ["red", "turbo", "gift", "go", "storm"].includes(name),
    "รอให้เริ่มวิ่งก่อน",
  );
  g.manual = { name, end: g.elapsed + (name === "red" ? 4500 : 5000) };
  signal(g);
}
export function tap(g, p, b, clock = g.elapsed) {
  if (
    !p ||
    g.phase !== "race" ||
    g.run !== b.run ||
    !Number.isSafeInteger(b.seq) ||
    b.seq <= p.seq ||
    !Number.isInteger(b.n) ||
    b.n < 1 ||
    b.n > 2
  )
    return 0;
  p.seq = b.seq;
  const t = g.teams[p.team],
    x = g.elapsed;
  if (t.finish != null || x < 0 || p.frozen > x || b.segment !== g.sequence)
    return 0;
  if (g.signal === "red") {
    if (x - g.from >= 400 && !p.penalty) {
      p.penalty = true;
      if (g.round) p.penalties++;
    }
    return 0;
  }
  if (g.signal === "warn") return 0;
  // Four slots per second. A batch arriving slightly early can borrow up to
  // 150ms, but each slot retains its scheduled time so the grace cannot stack.
  let n = 0;
  while (n < b.n) {
    const due = p.recent.length < 4 ? clock : p.recent[0] + 1000;
    if (due > clock + 150) break;
    if (p.recent.length === 4) p.recent.shift();
    p.recent.push(Math.max(clock, due));
    n++;
  }
  if (n <= 0) return 0;
  p.taps += n;
  if (g.round) p.total += n;
  // Normalize to ten active seats so even small groups race the same course.
  t.d +=
    ((n * 5) / t.count) *
    (g.signal === "turbo" ? 2 : g.signal === "storm" ? 0.5 : 1);
  if (g.signal === "gift" && !t.won) {
    t.gift += n;
    if (t.gift >= 10 * t.count) {
      t.d += 30;
      t.won = true;
      t.bonusAt = x;
    }
  }
  if (t.d >= g.target) {
    t.d = g.target;
    t.finish = x;
  }
  return n;
}
// Share only counts with spectators. Ice can affect just part of a team.
export function raceTeams(g) {
  if (!["race", "paused"].includes(g.phase)) return g.teams;
  const teams = g.teams.map((t) => ({ ...t, ice: 0 }));
  for (const p of g.players) {
    if (p.penalty || (g.elapsed >= 0 && p.frozen > g.elapsed))
      teams[p.team].ice++;
  }
  return teams;
}
export const order = (a, b) =>
  b.d - a.d || (a.finish ?? Infinity) - (b.finish ?? Infinity) || 0;
export function ranks(teams) {
  const sorted = teams.slice().sort(order);
  sorted.forEach(
    (t, i) =>
      (t.rank =
        i && order(t, sorted[i - 1]) === 0 ? sorted[i - 1].rank : i + 1),
  );
}
export function end(g) {
  ensure(["race", "paused"].includes(g.phase), "ไม่มีรอบที่กำลังแข่ง");
  ranks(g.teams);
  if (!g.round) {
    g.phase = "lobby";
    g.signal = "";
    return;
  }
  for (const t of g.teams) {
    t.earned =
      points[t.rank - 1] *
      (g.rounds.length > 1 && g.round === g.rounds.length ? 2 : 1);
    t.score += t.earned;
  }
  g.results.push({
    round: g.round,
    mode: g.mode,
    teams: structuredClone(g.teams),
  });
  g.phase = "results";
  g.signal = "";
}
export function advance(g, dt) {
  if (g.phase !== "race") return;
  g.elapsed += dt;
  if (
    g.elapsed >= g.limit ||
    g.teams.every((t) => t.finish != null || !t.count)
  )
    return end(g);
  signal(g);
  ranks(g.teams);
}
