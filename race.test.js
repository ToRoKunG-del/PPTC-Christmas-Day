import test from "node:test";
import assert from "node:assert/strict";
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
} from "./race.js";
test("normal mode has uninterrupted, unmodified taps in practice and all three rounds", () => {
  const g = create(1, 1, "normal");
  const p = join(g, "solo", "Solo");
  for (let round = 0; round <= 3; round++) {
    start(g, round === 0);
    assert.equal(g.signal, "ready");
    advance(g, 3000);
    const sequence = g.sequence;
    assert.throws(() => setMode(g, "realistic"));
    for (const name of ["red", "go", "storm", "gift", "turbo"])
      assert.throws(() => effect(g, name));
    pause(g);
    assert.throws(() => setMode(g, "realistic"));
    pause(g);
    let n = 0;
    for (let ms = 0; ms < g.limit; ms += 100) {
      assert.equal(g.signal, "go");
      assert.equal(g.sequence, sequence);
      if (ms % 1000 === 0) {
        assert.equal(tap(g, p, { run: g.run, segment: sequence, seq: ++n, n: 1 }), 1);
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
  assert.deepEqual(g.results.map(r => r.mode), ["normal", "realistic"]);
  assert.equal(g.players[0], p);
  assert.equal(g.teams[0].score, 200);
});
test("show partial and full ice only on the affected team until thaw", () => {
  const g = create(4, 2);
  for (let i = 0; i < 4; i++) join(g, i, "racer" + i);
  start(g);
  const ice = () => raceTeams(g).map(t => t.ice);
  assert.deepEqual(ice(), [0, 0]);
  advance(g, 3100);
  effect(g, "red");
  advance(g, 1100);
  advance(g, 500);
  const teammates = g.players.filter(p => p.team === 0);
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
    const g = create(n, Math.min(n, 8));
    for (let i = 0; i < n; i++) join(g, i, "p" + i);
    const sizes = g.teams.map((t) => t.count);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    assert.throws(() => join(g, n, "extra"));
    assert.equal(join(g, 0, "test"), g.players[0]);
    remove(g, g.players[0].id);
    join(g, n, "extra");
  }
  assert.throws(() => create(81, 8));
  assert.throws(() => create(80, 7));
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
  assert.equal(send(), 2);
  assert.equal(send(), 0);
  assert.equal(g.teams[0].d, 20);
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
  assert.equal(g.teams[0].d, 40);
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

test("allow packet jitter but do not compound early-arrival credit", () => {
  const g = create(1, 1), p = join(g, "tester", "PPTC");
  start(g);
  advance(g, 3100);
  let seq = 0;
  const send = (time, n = 1) =>
    tap(g, p, { run: g.run, seq: ++seq, segment: g.sequence, n }, time);
  for (let i = 0; i < 24; i++) {
    assert.equal(send(i * 250 + (i % 5 === 0 ? 120 : 0)), 1);
  }
  assert.equal(send(5800), 0);
  startNewRace();
  function startNewRace() {
    end(g);
    start(g);
    advance(g, 3100);
  }
  for (let ms = 0; ms < 10000; ms += 10) send(ms, 2);
  assert.ok(p.taps <= 44);
  assert.equal(send(9999), 0);
});
