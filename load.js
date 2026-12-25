import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { io } from "socket.io-client";
import { once } from "node:events";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const pin = randomBytes(10).toString("hex"),
  port = 31376;
const child = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    HOST_PIN: pin,
    PORT: String(port),
    RENDER: "",
    SUPABASE_URL: "",
    SUPABASE_PUBLISHABLE_KEY: "",
    RACE_SECRET: "",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
const sockets = [];
function socket() {
  const s = io("http://127.0.0.1:" + port, {
    transports: ["websocket"],
    forceNew: true,
    reconnection: false,
    ackTimeout: 3000,
  });
  sockets.push(s);
  s.on("latency", (reply) => reply(performance.now()));
  s.on("state", (state) => (s.state = state));
  return s;
}
const check = async (f) => {
  for (let i = 0; i < 300; i++) {
    if (f()) return;
    await delay(20);
  }
  throw Error("timeout");
};
try {
  await once(child.stdout, "data", { signal: AbortSignal.timeout(8000) });
  const a = socket(),
    screen = socket();
  screen.emit("display");
  assert.equal(await a.emitWithAck("admin", pin), null);
  const cmd = (action, extra = {}) =>
    a.emitWithAck("command", { action, id: a.state?.id, ...extra });
  assert.equal(
    await cmd("create", { capacity: 80, teams: 16, mode: "realistic" }),
    null,
  );
  await check(() => a.state?.code);
  const players = Array.from({ length: 80 }, socket);
  const details = players.map((s, i) => ({
    name: "Racer" + i,
    code: a.state.code,
    token: randomBytes(32).toString("hex"),
  }));
  await Promise.all(
    players.map(async (s, i) =>
      assert.equal(await s.emitWithAck("enter", details[i]), null),
    ),
  );
  await check(() => screen.state?.online === 80);
  assert.equal(screen.state.teams.length, 16);
  assert.ok(screen.state.teams.every((t) => t.count === 5));
  assert.ok(await cmd("resize", { capacity: 81 }));
  assert.ok(
    await socket().emitWithAck("enter", {
      ...details[0],
      token: randomBytes(32).toString("hex"),
    }),
  );
  assert.ok(await players[0].emitWithAck("command", { action: "start" }));
  assert.ok(
    await players[0].emitWithAck("command", { action: "mode", mode: "normal" }),
  );
  const rounds = [
    { meters: 650, seconds: 31 },
    { meters: 750, seconds: 65 },
  ];
  assert.ok(
    await players[0].emitWithAck("command", { action: "rounds", rounds }),
  );
  assert.equal(await cmd("rounds", { rounds }), null);
  await check(
    () => screen.state.roundCount === 2 && a.state.rounds.length === 2,
  );
  assert.equal(await cmd("mode", { mode: "normal" }), null);
  await check(
    () =>
      screen.state.mode === "normal" &&
      players.every((s) => s.state?.mode === "normal"),
  );
  const team = players[0].state.me.team;
  const mate = players.slice(1).find(s => s.state.me.team === team);
  players[0].disconnect();
  await check(() => screen.state.online === 79);
  players[0] = socket();
  assert.equal(await players[0].emitWithAck("enter", details[0]), null);
  await check(() => screen.state.online === 80);
  assert.equal(await cmd("start"), null);
  await check(() => players.every((s) => s.state?.signal === "go"));
  assert.equal(players[0].state.me.team, team);
  await check(() => a.state.players.every((p) => Number.isFinite(p.rtt)));
  assert.ok(players.every((s) => Number.isFinite(s.state.me.cutoff)));
  assert.ok(
    players.every((s) => s.state.target === 650 && s.state.limit === 31000),
  );
  assert.ok(await cmd("rounds", { rounds }));
  assert.ok(await cmd("effect", { name: "red" }));
  assert.ok(await cmd("mode", { mode: "realistic" }));
  const samples = [];
  const startTime = performance.now();
  for (let seq = 1; seq <= 40; seq++) {
    await delay(Math.max(0, startTime + (seq - 1) * 250 - performance.now()));
    const begin = performance.now();
    const n = seq % 2 ? 3 : 2;
    await Promise.all(
      players.map(async (s) => {
        const accepted = await s.emitWithAck("tap", {
          seq,
          n,
          segment: s.state.sequence,
          run: s.state.run,
        });
        assert.equal(accepted, n, "batch " + seq);
        samples.push(performance.now() - begin);
      }),
    );
  }
  await check(() => screen.state.teams.every((t) => t.d === 500));
  await delay(350);
  const challenger = screen.state.teams.find((t) => t.slot === 8);
  const seat = players.slice(1).find((p) => p.state.me.team === challenger.i);
  assert.equal(
    await seat.emitWithAck("tap", {
      seq: 41,
      n: 1,
      segment: seat.state.sequence,
      run: seat.state.run,
    }),
    1,
  );
  await check(() => screen.state.teams[challenger.i].slot === 0);
  assert.equal(screen.state.teams[challenger.i].rank, 1);
  assert.equal(screen.state.teams.filter((t) => t.slot < 8).length, 8);
  players[0].disconnect();
  await check(() => screen.state.online === 79);
  const before = screen.state.teams[team].d;
  assert.equal(await mate.emitWithAck("tap", {
    seq: 42, n: 1, segment: mate.state.sequence, run: mate.state.run,
  }), 1);
  await check(() => screen.state.teams[team].d === before + 1);
  assert.equal(screen.state.phase, "race");
  assert.equal(screen.state.teams[team].count, 5);
  assert.equal(await cmd("pause"), null);
  await cmd("end");
  await check(() => screen.state?.phase === "results");
  assert.equal(await cmd("mode", { mode: "realistic" }), null);
  await check(() => screen.state.mode === "realistic");
  assert.equal(a.state.results[0].mode, "normal");
  assert.equal(
    await cmd("rounds", { rounds: [rounds[0], { meters: 123, seconds: 2 }] }),
    null,
  );
  assert.equal(await cmd("start"), null);
  const replacement = mate;
  await check(() => replacement.state?.round === 2);
  assert.equal(replacement.state.teams[team].count, 4);
  assert.equal(replacement.state.teams[team].baseCount, 5);
  assert.equal(replacement.state.count, 79);
  assert.equal(replacement.state.capacity, 79);
  assert.ok(await socket().emitWithAck("enter", details[0]));
  assert.equal(replacement.state.me.team, team);
  assert.equal(replacement.state.me.taps, 0);
  assert.equal(replacement.state.mode, "realistic");
  await check(
    () =>
      screen.state?.round === 2 &&
      screen.state?.target === 123 &&
      screen.state?.limit === 2000,
  );
  await check(() => replacement.state?.signal === "go");
  const cutoff = replacement.state.me.cutoff;
  assert.ok(Number.isFinite(cutoff));
  await check(() => replacement.state?.signal === "turbo");
  await delay(15);
  const stamp = performance.now();
  assert.ok(stamp < cutoff);
  const late = {
    run: replacement.state.run,
    segment: replacement.state.sequence,
    seq: 1,
    n: 1,
    times: [stamp],
  };
  await check(
    () =>
      screen.state?.checking && a.state.checking && replacement.state.checking,
  );
  assert.equal(await replacement.emitWithAck("tap", late), 1);
  assert.equal(await replacement.emitWithAck("tap", late), 0);
  assert.equal(
    await replacement.emitWithAck("tap", {
      ...late,
      seq: 2,
      times: [performance.now()],
    }),
    0,
  );
  assert.equal(
    await replacement.emitWithAck("tap", { ...late, seq: 3, times: undefined }),
    0,
  );
  await check(() => screen.state?.phase === "results");
  assert.equal(screen.state.teams[replacement.state.me.team].d, 2);
  assert.ok(await cmd("start"));
  console.log(
    "16 teams of 5 + admin + display. Rejected #81. Verified 8,000 taps at 800/s, 500m per team, a move from slot 9 to 1, reconnect and results. Local batch p95:",
    Math.ceil(
      samples.sort((a, b) => a - b)[Math.ceil(samples.length * 0.95) - 1],
    ),
    "ms",
  );
} finally {
  for (const s of sockets) s.disconnect();
  child.kill();
}
