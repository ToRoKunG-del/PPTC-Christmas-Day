import {
  TAP_LIMIT,
  MAX_BATCH,
  BATCH_MS,
  batchWait,
  credit,
  tapTimes,
  creditTimes,
  GRACE_MS,
} from "./taps.js";
import test from "node:test";
import assert from "node:assert/strict";
import { colors, names, ranks, points } from "./teams.js";
import {
  create,
  join,
  start,
  advance,
  tap,
  end,
  effect,
  pause,
  remove,
  raceTeams,
  setMode,
  setRounds,
} from "./race.js";
test("partly filled rooms start with the players online at the time of the command", () => {
  for (const mode of ["normal", "realistic"]) {
    const g = create(59, 12, mode);
    assert.throws(() => start(g, false, new Set()), /ออนไลน์/);
    for (let i = 0; i < 56; i++) join(g, String(i), "P" + i);
    const roster = structuredClone(g);
    const online = new Set(g.players.slice(0, 7).map(p => p.key));
    start(g, false, online);
    assert.equal(g.round, 1);
    assert.equal(g.capacity, 7);
    assert.deepEqual(g.players.map(p => p.key), [...online]);
    assert.deepEqual(g.teams.map(t => t.baseCount), roster.teams.map(t => t.count));
    assert.equal(g.teams.reduce((sum, t) => sum + t.count, 0), 7);
    end(g);
    start(g, false, new Set(["0"]));
    assert.equal(g.capacity, 1);
    assert.equal(g.round, 2);
    assert.equal(g.players[0].key, "0");
  }
});
test("one online player can start an 80-seat room and finish despite empty teams", () => {
  const g = create(80, 16, "normal", [{ meters: 5, seconds: 30 }]);
  const p = join(g, "one", "One");
  start(g, false, new Set([p.key]));
  advance(g, 3001);
  tap(g, p, { seq: 1, n: 1, run: g.run, segment: g.sequence });
  advance(g, 100);
  assert.equal(g.phase, "results");
  assert.equal(g.teams[p.team].rank, 1);
  assert.equal(g.teams.filter(t => t.earned > 0).length, 1);
});
test("scored starts drop only offline seats and lock original rates across rounds", () => {
  const g = create(9, 2, "normal");
  for (let i = 0; i < 9; i++) join(g, String(i), "P" + i);
  const before = structuredClone(g);
  assert.throws(() => start(g, false, new Set()), /ออนไลน์/);
  assert.deepEqual(g, before);
  const online = new Set();
  for (const t of g.teams)
    for (const p of g.players.filter(p => p.team === t.i).slice(1)) online.add(p.key);
  start(g, true, online);
  assert.equal(g.players.length, 9);
  end(g);
  start(g, false, online);
  assert.equal(g.players.length, 7);
  assert.equal(g.capacity, 7);
  advance(g, 3001);
  for (const t of g.teams) {
    const p = g.players.find(p => p.team === t.i);
    assert.equal(t.baseCount, before.teams[t.i].count);
    assert.equal(t.count, t.baseCount - 1);
    tap(g, p, { seq: 1, n: 1, run: g.run, segment: g.sequence });
    assert.equal(t.d, 5 / t.baseCount);
  }
  end(g);
  const saved = JSON.parse(JSON.stringify(g));
  const solo = saved.players.find(p => saved.teams[p.team].baseCount === 5);
  const empty = saved.teams[1 - solo.team];
  const score = empty.score;
  start(saved, false, new Set([solo.key]));
  assert.equal(saved.teams[solo.team].baseCount, 5);
  assert.equal(empty.count, 0);
  end(saved);
  assert.equal(empty.score, score);
  assert.equal(empty.earned, 0);
  assert.equal(saved.teams[solo.team].rank, 1);
  assert.deepEqual(saved.results[0], g.results[0]);
});
test("single custom round, practice isolation, exact finish and no double score", () => {
  const g = create(1, 1, "normal", [{ meters: 7, seconds: 35 }]);
  const p = join(g, 0, "A");
  start(g, true);
  assert.deepEqual([g.target, g.limit], [200, 15000]);
  advance(g, 18000);
  start(g);
  assert.deepEqual([g.target, g.limit], [7, 35000]);
  advance(g, 3001);
  tap(g, p, { n: 2, run: g.run, segment: g.sequence, seq: 1 });
  advance(g, 100);
  assert.equal(g.teams[0].d, 7);
  assert.equal(g.teams[0].score, 100);
  assert.equal(g.phase, "results");
  assert.throws(() => start(g));
  assert.throws(() => setRounds(g, [...g.rounds, g.rounds[0]]));
});
test("reconfigure future rounds, restore state and finish on the new final round", () => {
  const g = create(1, 1, "realistic");
  join(g, 0, "A");
  const plan = [8, 45, 62, 24].map((seconds, i) => ({
    meters: 200 + i * 100,
    seconds,
  }));
  setRounds(g, plan.slice(0, 2));
  start(g);
  assert.throws(() => setRounds(g, plan));
  advance(g, 10999);
  assert.equal(g.phase, "race");
  advance(g, 1);
  assert.equal(g.phase, "results");
  assert.throws(() => setRounds(g, plan.slice(0, 1)));
  assert.throws(() => setRounds(g, [plan[1], plan[1]]));
  setRounds(g, plan);
  const saved = JSON.parse(JSON.stringify(g));
  for (let i = 1; i < 4; i++) {
    start(saved);
    assert.equal(saved.target, plan[i].meters);
    assert.equal(saved.limit, plan[i].seconds * 1000);
    advance(saved, 3000 + saved.limit - 10);
    if (i === 3) assert.equal(saved.signal, "turbo");
    advance(saved, 10);
    assert.equal(saved.phase, "results");
  }
  assert.deepEqual(
    saved.results.map((r) => r.teams[0].earned),
    [100, 100, 100, 200],
  );
  assert.throws(() => start(saved));
});
test("reject invalid plans without mutating existing settings", () => {
  const g = create(1, 1);
  const before = structuredClone(g.rounds);
  for (const invalid of [
    null,
    [],
    [null],
    Array(100).fill(before[0]),
    [{ meters: 0, seconds: 1 }],
    { length: 1 },
    [{ meters: 1.1, seconds: 4 }],
    [{ meters: 40, seconds: 0 }],
    [{ meters: 1, seconds: 6000 }],
    [{ meters: 100000, seconds: 1 }],
    [{ meters: 1, seconds: 1.5 }],
  ]) {
    assert.throws(() => setRounds(g, invalid));
    assert.throws(() => create(1, 1, "normal", invalid));
    assert.deepEqual(g.rounds, before);
  }
  setRounds(g, Array(99).fill({ meters: 99999, seconds: 5999 }));
  assert.equal(g.rounds.length, 99);
});
test("unequal teams gain five metres per person-wide tap and finish together", () => {
  const rates = [0, 5, 2.5, 5 / 3, 1.25, 1];
  for (const capacity of [3, 5, 7, 9]) {
    const g = create(capacity, 2, "normal", [{ meters: 15, seconds: 30 }]);
    for (let i = 0; i < capacity; i++) join(g, String(i), "P" + i);
    start(g);
    advance(g, 3000);
    for (let seq = 1; seq <= 3; seq++) {
      for (const t of g.teams) {
        const members = g.players.filter((p) => p.team === t.i);
        for (const p of members) {
          const packet = { run: g.run, segment: g.sequence, seq, n: 1 };
          assert.equal(tap(g, p, packet), 1);
          if (seq === 1 && p === members[0]) assert.equal(t.d, rates[t.count]);
        }
        assert.equal(t.d, seq * 5);
        assert.equal(t.finish, seq === 3 ? 2000 : null);
      }
      advance(g, 1000);
    }
    assert.equal(g.phase, "results");
    assert.deepEqual(
      g.teams.map((t) => t.rank),
      [1, 1],
    );
  }
});

test("turbo and storm scale equal effort equally across team sizes", () => {
  const g = create(7, 2);
  for (let i = 0; i < 7; i++) join(g, String(i), "P" + i);
  start(g);
  advance(g, 3000);
  for (const [seq, signal, distance] of [
    [1, "storm", 7.5],
    [2, "turbo", 37.5],
  ]) {
    effect(g, signal);
    for (const p of g.players)
      assert.equal(
        tap(g, p, { run: g.run, segment: g.sequence, seq, n: 3 }),
        3,
      );
    for (const t of g.teams) assert.equal(t.d, distance);
  }
});

test("normal mode has uninterrupted, unmodified taps in practice and all three rounds", () => {
  const g = create(1, 1, "normal");
  const p = join(g, "solo", "Solo");
  for (let round = 0; round <= 3; round++) {
    start(g, round === 0);
    assert.equal(g.signal, "ready");
    advance(g, 3000);
    const beforePause = g.sequence;
    assert.throws(() => setMode(g, "realistic"));
    for (const name of ["red", "go", "storm", "gift", "turbo"])
      assert.throws(() => effect(g, name));
    pause(g);
    assert.throws(() => setMode(g, "realistic"));
    pause(g);
    const sequence = g.sequence;
    assert.equal(sequence, beforePause + 1);
    let n = 0;
    for (let ms = 0; ms < g.limit; ms += 100) {
      assert.equal(g.signal, "go");
      assert.equal(g.sequence, sequence);
      if (ms % 1000 === 0) {
        assert.equal(
          tap(g, p, { run: g.run, segment: sequence, seq: ++n, n: 1 }),
          1,
        );
        assert.equal(g.teams[0].d, n * 5);
      }
      advance(g, 100);
    }
    assert.equal(g.phase, round ? "results" : "lobby");
    assert.equal(p.penalties, 0);
    assert.equal(g.teams[0].bonusAt, null);
  }
  assert.throws(() => setMode(g, "realistic"));
});

test("change modes between rounds without replacing players or overwriting history", () => {
  assert.throws(() => create(1, 1, "other"));
  const g = create(1, 1);
  assert.equal(g.mode, "realistic");
  assert.throws(() => setMode(g, "other"));
  const p = join(g, "one", "One");
  setMode(g, "normal");
  start(g);
  advance(g, 12200);
  assert.equal(g.signal, "go");
  end(g);
  setMode(g, "realistic");
  start(g);
  advance(g, 11200);
  assert.equal(g.signal, "warn");
  advance(g, 900);
  assert.equal(g.signal, "red");
  effect(g, "turbo");
  assert.equal(g.signal, "turbo");
  end(g);
  assert.deepEqual(
    g.results.map((r) => r.mode),
    ["normal", "realistic"],
  );
  assert.equal(g.players[0], p);
  assert.equal(g.teams[0].score, 200);
});
test("show partial and full ice only on the affected team until thaw", () => {
  const g = create(4, 2);
  for (let i = 0; i < 4; i++) join(g, i, "racer" + i);
  start(g);
  const ice = () => raceTeams(g).map((t) => t.ice);
  assert.deepEqual(ice(), [0, 0]);
  advance(g, 3100);
  effect(g, "red");
  advance(g, 1100);
  advance(g, 500);
  const teammates = g.players.filter((p) => p.team === 0);
  for (const [index, p] of teammates.entries()) {
    tap(g, p, { run: g.run, segment: g.sequence, seq: 1, n: 1 });
    assert.deepEqual(ice(), [index + 1, 0]);
  }
  advance(g, 3000);
  pause(g);
  assert.deepEqual(ice(), [2, 0]);
  pause(g);
  advance(g, 2001);
  assert.deepEqual(ice(), [0, 0]);
});
test("all capacities 1 to 80, even distribution, duplicate joins and hard cap", () => {
  for (let n = 1; n <= 80; n++) {
    const g = create(n, Math.min(n, 16));
    for (let i = 0; i < n; i++) join(g, i, "p" + i);
    const sizes = g.teams.map((t) => t.count);
    assert.ok(Math.max(...sizes) <= 5);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    assert.throws(() => join(g, n, "extra"));
    assert.equal(join(g, 0, "test"), g.players[0]);
    remove(g, g.players[0].id);
    join(g, n, "extra");
  }
  assert.throws(() => create(81, 16));
  assert.throws(() => create(80, 15));
  assert.throws(() => create(80, 17));
  assert.throws(() => create(41, 8));
  assert.equal(create(40, 8).teams.length, 8);
});
test("sixteen distinct teams, stable ties at the cut and finish-time tiebreaks", () => {
  const g = create(80, 16);
  for (const list of [names, colors, points])
    assert.equal(new Set(list).size, 16);
  for (let i = 0; i < 80; i++) join(g, i, "racer" + i);
  assert.ok(g.teams.every((t) => t.count === 5));
  start(g);
  const members = g.players.map((p) => p.team);
  const visible = () =>
    g.teams
      .filter((t) => t.slot < 8)
      .sort((a, b) => a.slot - b.slot)
      .map((t) => t.i);
  g.teams.forEach((t, i) => (t.d = 100 - i));
  ranks(g.teams);
  assert.deepEqual(visible(), [0, 1, 2, 3, 4, 5, 6, 7]);
  g.teams[8].d = 93.5;
  pause(g);
  assert.deepEqual(visible(), [0, 1, 2, 3, 4, 5, 6, 8]);
  pause(g);
  g.teams[7].d = 93.5;
  ranks(g.teams);
  assert.equal(g.teams[8].rank, 8);
  assert.equal(g.teams[7].rank, 8);
  assert.equal(visible()[7], 8);
  g.teams[0].d = g.teams[15].d = g.target;
  g.teams[15].finish = 1000;
  g.teams[0].finish = 1050;
  ranks(g.teams);
  assert.equal(visible()[0], 15);
  assert.equal(g.teams[15].rank, 1);
  assert.deepEqual(
    g.players.map((p) => p.team),
    members,
  );
  assert.ok(g.teams.every((t, i) => t.i === i));
  g.teams[7].d = 93;
  end(g);
  assert.deepEqual(
    g.teams.map((t) => t.score).sort((a, b) => b - a),
    points,
  );
});
test("tap limits, red, grace, freeze, turbo, pause and restore", () => {
  const g = create(1, 1),
    p = join(g, "a", "ก");
  start(g);
  advance(g, 3100);
  let i = 0;
  const send = () =>
    tap(g, p, { n: 2, seq: ++i, segment: g.sequence, run: g.run });
  assert.equal(send(), 2);
  i--;
  assert.equal(send(), 0);
  for (let j = 0; j < 4; j++) assert.equal(send(), 2);
  assert.equal(send(), 0);
  assert.equal(g.teams[0].d, 50);
  effect(g, "red");
  advance(g, 1100);
  send();
  assert.ok(!p.penalty);
  advance(g, 500);
  send();
  assert.ok(p.penalty);
  advance(g, 3000);
  assert.equal(send(), 0);
  advance(g, 2100);
  effect(g, "turbo");
  send();
  assert.equal(g.teams[0].d, 70);
  pause(g);
  assert.equal(send(), 0);
  pause(g);
  end(g);
  assert.equal(g.teams[0].score, 100);
  assert.throws(() => end(g));
  start(g);
  end(g);
  start(g);
  end(g);
  assert.equal(g.teams[0].score, 400);
  assert.throws(() => start(g));
});
test("practice has no points, normalize uneven teams and finish", () => {
  const g = create(3, 2);
  for (let i = 0; i < 3; i++) join(g, i, "a");
  start(g, true);
  advance(g, 19000);
  assert.equal(g.phase, "lobby");
  start(g);
  advance(g, 3001);
  for (const p of g.players)
    tap(g, p, { n: 2, seq: 1, segment: g.sequence, run: g.run });
  assert.deepEqual(
    g.teams.map((t) => t.d),
    [10, 10],
  );
  g.teams[0].d = 799;
  const p = g.players.find((p) => p.team === 0);
  tap(g, p, { n: 1, seq: 2, segment: g.sequence, run: g.run });
  advance(g, 120000);
  assert.equal(g.teams[0].score, 100);
  assert.equal(g.teams[1].score, 80);
});
test("gift only once per segment, reject stale batches and stop after finish", () => {
  const g = create(1, 1),
    p = join(g, 1, "Tester");
  start(g);
  advance(g, 3500);
  effect(g, "gift");
  const shot = (i) =>
    tap(g, p, { run: g.run, segment: g.sequence, seq: i, n: 2 });
  for (let i = 1; i <= 6; i++) {
    shot(i);
    advance(g, 520);
  }
  assert.equal(g.teams[0].d, 90);
  assert.equal(g.teams[0].won, true);
  assert.equal(raceTeams(g)[0].bonusAt, 500 + 4 * 520);
  const old = g.sequence;
  effect(g, "red");
  assert.equal(tap(g, p, { run: g.run, segment: old, seq: 7, n: 2 }), 0);
  assert.equal(p.penalty, false);
  end(g);
  assert.equal(shot(8), 0);
  start(g);
  assert.equal(raceTeams(g)[0].bonusAt, null);
});

test("10 per rolling second, including partial batches, retries and independent seats", () => {
  assert.deepEqual([TAP_LIMIT, MAX_BATCH, BATCH_MS], [10, 3, 250]);
  const g = create(2, 2, "normal");
  const a = join(g, "a", "A"),
    b = join(g, "b", "B");
  start(g);
  advance(g, 3000);
  const send = (p, seq, n, ms) =>
    tap(g, p, { run: g.run, segment: g.sequence, seq, n }, ms);
  assert.equal(send(a, 1, 4, 0), 0);
  assert.equal(send(a, 1, 3, 0), 3);
  assert.equal(send(a, 1, 3, 0), 0);
  assert.equal(send(a, 2, 3, 0), 3);
  assert.equal(send(a, 3, 3, 0), 3);
  assert.equal(send(a, 4, 3, 0), 1);
  assert.equal(send(a, 5, 1, 999), 0);
  assert.equal(send(b, 1, 3, 999), 3);
  assert.equal(send(a, 6, 3, 1000), 3);
  assert.equal(a.taps, 13);
  end(g);
  start(g);
  advance(g, 3000);
  assert.equal(send(a, 1, 3, 0), 3);
  assert.equal(a.taps, 3);
});

test("alternating batches sustain 10 per second with jitter and no early scores", () => {
  const recent = [];
  let accepted = 0;
  for (let i = 0; i < 120; i++) {
    const n = i % 2 ? 2 : 3;
    const time = i * 250 + (i % 5 === 0 ? 120 : 0);
    const wait = batchWait(recent, n, time);
    if (wait) assert.equal(credit([...recent], n, time), 0);
    accepted += credit(recent, n, time + wait);
    assert.ok(recent.length <= 10);
  }
  assert.equal(accepted, 300);
});

test("late packets and partial batches keep their available slots", () => {
  const recent = [];
  let accepted = 0;
  for (let i = 0; i < 40; i++) {
    const at = i * 250 + (i === 1 ? 215 : 0);
    const n = i % 2 ? 2 : 3;
    const wait = batchWait(recent, n, at);
    accepted += credit(recent, n, at + wait);
  }
  assert.equal(accepted, 100);
  const overloaded = [];
  let total = 0;
  for (let i = 0; i < 40; i++) {
    const at = i * 250 + (i % 8 === 3 ? 15 : 0);
    const wait = batchWait(overloaded, 3, at);
    total += credit(overloaded, 3, at + wait);
    assert.ok(overloaded.length <= 10);
  }
  assert.equal(total, 100);
});

test("overload never exceeds ten in a rolling second", () => {
  const recent = [],
    times = [];
  for (let ms = 0; ms < 10000; ms += 10) {
    const n = credit(recent, 3, ms);
    for (let i = 0; i < n; i++) times.push(ms);
  }
  assert.equal(times.length, 100);
  for (let i = 10; i < times.length; i++)
    assert.ok(times[i] - times[i - 10] >= 1000);
  for (const n of [0, -1, 4, 1.5, "2", Infinity])
    assert.equal(credit([], n, 0), 0);
});

import { changes, soundFrame } from "./sound.js";
test("the field resumes on green even when a team is still frozen", () => {
  const g = create(2, 2);
  join(g, 1, "A");
  join(g, 2, "B");
  start(g);
  advance(g, 12500);
  g.teams[0].ice = 1;
  const red = soundFrame(g);
  advance(g, 3100);
  assert.equal(changes(red, soundFrame(g)).call, "go");
  g.teams[0].bonusAt = g.elapsed - 1750;
  g.teams[1].bonusAt = g.elapsed;
  const both = soundFrame(g);
  advance(g, 300);
  assert.deepEqual(changes(both, soundFrame(g)).fx, []);
});

test("audio follows the countdown, signals, last ten seconds and finish without duplicates", () => {
  const g = create(1, 1, "normal", [{ meters: 500, seconds: 25 }]);
  join(g, 0, "One");
  let old = null;
  function events() {
    const frame = soundFrame(g);
    const output = changes(old, frame);
    old = frame;
    return output;
  }
  events();
  assert.equal(old.music, "lobby");
  start(g);
  assert.deepEqual(events(), { fx: ["tick"], call: "ready", extra: "three" });
  for (const call of ["two", "one", "go"]) {
    advance(g, 1000);
    assert.equal(events().call, call);
    assert.deepEqual(events().fx, []);
  }
  assert.equal(old.music, "race");
  pause(g);
  assert.equal(events().call, "pause");
  assert.equal(old.music, null);
  pause(g);
  assert.equal(events().call, "resume");
  advance(g, 15000);
  assert.equal(events().call, "last");
  assert.equal(old.music, "sprint");
  assert.deepEqual(events().fx, []);
  advance(g, 10000);
  assert.deepEqual(events(), { fx: ["victory"], call: "time", extra: "win" });
  assert.equal(old.music, "victory");
  assert.deepEqual(events().fx, []);
});

test("team audio isolates ice, thaw, gifts and finish and prioritizes stop", () => {
  const g = create(2, 2, "realistic");
  join(g, 0, "A");
  join(g, 1, "B");
  start(g);
  advance(g, 3100);
  const person = { team: 1, frozen: 0 };
  const me = () => soundFrame({ ...g, me: person });
  let before = me(),
    all = soundFrame(g);
  g.teams[0].bonusAt = g.elapsed;
  assert.equal(changes(before, me()).call, undefined);
  assert.equal(changes(all, soundFrame(g)).call, "bonus");
  g.teams[1].bonusAt = g.elapsed;
  assert.equal(changes(before, me()).call, "bonus");
  effect(g, "red");
  assert.equal(changes(before, me()).call, "warn");
  advance(g, 1100);
  assert.equal(changes(before, me()).call, "stop");
  before = me();
  person.penalty = true;
  assert.equal(changes(before, me()).call, "freeze");
  before = me();
  person.penalty = false;
  person.frozen = g.elapsed + 2000;
  effect(g, "go");
  assert.equal(changes(before, me()).call, undefined);
  before = me();
  advance(g, 2100);
  assert.ok(changes(before, me()).fx.includes("thaw"));
  for (const name of ["turbo", "storm", "gift"]) {
    before = me();
    effect(g, name);
    assert.equal(changes(before, me()).call, name);
  }
  before = me();
  g.teams[1].finish = g.elapsed;
  assert.equal(changes(before, me()).call, "finish");
  assert.deepEqual(changes(me(), me()).fx, []);
});

import { laneState, slide, position } from "./field.js";
test("canvas lane crosses the cut, can reverse mid-slide and settles after dropped frames", () => {
  const team = { i: 12, slot: 10, d: 14 };
  const r = laneState(null, team, 0, true);
  assert.equal(r.slot, 8);
  laneState(r, { ...team, d: 22, slot: 0 }, 10, true);
  assert.equal(r.from, 8);
  assert.equal(position(r, 75), 18);
  const y = slide(8, 0, 100);
  laneState(r, { ...team, d: 25, slot: 4 }, 110, true);
  assert.equal(r.from, y);
  assert.equal(slide(r.from, r.slot, 1000), 4);
  assert.equal(position(r, 1200), 25);
  assert.equal(team.slot, 10);
});
test("canvas pauses, crosses the finish and resets without stale progress", () => {
  const r = laneState(null, { slot: 6, d: 55 }, 5, true);
  laneState(r, { slot: 1, d: 65 }, 40, false);
  assert.equal(r.from, 1);
  assert.equal(position(r, 40), 65);
  laneState(r, { slot: 0, d: 100, finish: 10 }, 60, true);
  assert.equal(position(r, 60), 100);
  laneState(r, { slot: 0, d: 0 }, 70, true);
  assert.equal(position(r, 70), 0);
});

test("clock calibration accepts only pre-cutoff taps within the review window", () => {
  const convert = (times, arrival, cutoff = 32000) =>
    tapTimes({ n: times.length, times }, cutoff, 5000, arrival);
  assert.deepEqual(convert([31900, 31999, 32000], 5500), [4900, 4999]);
  assert.deepEqual(convert([31999], 5799), [4999]);
  assert.deepEqual(convert([31999], 5800), []);
  assert.deepEqual(convert([30200, 32001, NaN], 5500), []);
  assert.deepEqual(convert([31700], 4400), []);
  assert.deepEqual(convert([31200], 4500, null), []);
  assert.deepEqual(
    tapTimes({ n: 1, times: [31800, 31900] }, 32000, 5000, 5010),
    [],
  );
});

test("delayed ordered taps preserve the rolling cap even when several batches arrive together", () => {
  const recent = [];
  let total = 0;
  for (let i = 0; i < 40; i++) {
    const stamps = Array.from(
      { length: i % 2 ? 2 : 3 },
      (_, j) => Math.floor(i / 2) * 500 + (i % 2 ? 300 : 0) + 100 * j,
    );
    const times = tapTimes(
      { n: stamps.length, times: stamps },
      10000,
      10000,
      stamps.at(-1) + 400,
    );
    total += creditTimes(recent, times, 0);
  }
  assert.equal(total, 100);
  assert.equal(creditTimes(recent, [9900, 9901, 9999], 0), 0);
  assert.equal(creditTimes(recent, [9500], 0), 0);
});
test("score review keeps the last signal, rejects duplicates and closes exactly once", () => {
  const g = create(1, 1, "normal", [{ meters: 100, seconds: 2 }]);
  const p = join(g, "a", "A");
  start(g);
  advance(g, 3000, GRACE_MS);
  const b = { seq: 1, run: g.run, segment: g.sequence, n: 2 };
  advance(g, 2100, GRACE_MS);
  assert.equal(g.checking, true);
  assert.equal(g.results.length, 0);
  assert.equal(tap(g, p, b, 2100, [1900, 1999]), 2);
  assert.equal(tap(g, p, b, 2100, [1900, 1999]), 0);
  assert.equal(tap(g, p, { ...b, seq: 2 }, 2100), 0);
  assert.equal(tap(g, p, { ...b, seq: 3 }, 2100, [2000, 2001]), 0);
  advance(g, 700, GRACE_MS);
  assert.equal(g.phase, "results");
  assert.equal(g.results[0].teams[0].d, 10);
  assert.equal(tap(g, p, { ...b, seq: 4 }, 2800, [1999]), 0);
  advance(g, 500, GRACE_MS);
  assert.equal(g.results.length, 1);
});
test("pause and signal changes invalidate delayed input", () => {
  const g = create(1, 1, "realistic"),
    p = join(g, "a", "A");
  start(g);
  advance(g, 3000);
  advance(g, 800);
  const b = { seq: 1, run: g.run, segment: g.sequence, n: 1 };
  pause(g);
  pause(g);
  assert.equal(tap(g, p, b, 900, [750]), 0);
  assert.equal(tap(g, p, { ...b, seq: 2, segment: g.sequence }, 900, [750]), 0);
  effect(g, "turbo");
  assert.equal(tap(g, p, { ...b, seq: 3, segment: g.sequence }, 920, [900]), 1);
  assert.equal(g.teams[0].d, 10);
});
