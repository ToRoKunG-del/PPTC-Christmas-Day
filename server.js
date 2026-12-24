import { batchWait, MAX_WAIT, GRACE_MS, tapTimes, validCount } from "./taps.js";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createHash, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import {
  create,
  join,
  remove,
  start,
  pause,
  effect,
  end,
  advance,
  raceTeams,
  setMode,
  setRounds,
  defaultRounds,
} from "./race.js";
import { tap } from "./race.js";
import { TEAM_SIZE } from "./teams.js";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
const root = fileURLToPath(new URL(".", import.meta.url));
if (!process.env.RENDER && existsSync(".env")) process.loadEnvFile(".env");
const {
  SUPABASE_URL: url,
  SUPABASE_PUBLISHABLE_KEY: api,
  RACE_SECRET: secret,
  HOST_PIN: pin,
} = process.env;
const db = !!(url && api && secret);
if (!pin || pin.length < 6 || (process.env.RENDER && !db))
  throw Error("Set HOST_PIN and Supabase configuration first");
const headers = {
  apikey: api,
  "x-race-secret": secret,
  "Content-Type": "application/json",
  Prefer: "resolution=merge-duplicates,return=minimal",
};
async function store(item) {
  const path = item
    ? "?on_conflict=id"
    : "?select=state&state->>test=is.null&order=updated_at.desc&limit=1";
  const res = await fetch(url + "/rest/v1/reindeer_games" + path, {
    method: item ? "POST" : "GET",
    headers,
    body: item,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Error("Supabase " + res.status);
  if (!item) return (await res.json())[0]?.state;
}
let game = null,
  healthy = db,
  dirty = false,
  saving = false;
if (db) {
  game = (await store()) || null;
  if (game?.archived) game = null;
  if (game) game.mode ??= "realistic";
  if (game) game.rounds ??= defaultRounds();
  if (game?.phase === "race") {
    if (game.checking) end(game);
    else game.phase = "paused";
  }
}
const queue = new Map();
async function save() {
  if (!db) return;
  dirty = false;
  if (game) queue.set(
    game.id,
    JSON.stringify({
      id: game.id,
      updated_at: new Date().toISOString(),
      state: game,
    }),
  );
  if (saving) return;
  saving = true;
  try {
    while (queue.size) {
      const [id, body] = queue.entries().next().value;
      await store(body);
      healthy = true;
      if (queue.get(id) === body) queue.delete(id);
    }
  } catch (e) {
    healthy = false;
    console.error("Checkpoint pending", e.message);
  } finally {
    saving = false;
  }
}
const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'self'; connect-src 'self' wss:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  });
  next();
});
const entry = "https://torokung-del.github.io/PPTC-Christmas-Day/";
// Only the public game shell and the existing non-sensitive status are
// readable from the independent launch page. No CORS for player data.
app.get(["/healthz", "/admin", "/display", "/play"], (req, res, next) => {
  res.vary("Origin");
  if (req.get("Origin") === new URL(entry).origin)
    res.set("Access-Control-Allow-Origin", req.get("Origin"));
  if (req.path === "/healthz") res.set("Cache-Control", "no-store");
  next();
});
app.get("/healthz", (req, res) =>
  res.json({ ok: true, storage: healthy ? "ready" : db ? "retry" : "memory" }),
);
app.get(["/", "/admin", "/display", "/play", "/preview"], (req, res) =>
  res.sendFile(root + "index.html"),
);
for (const file of ["taps.js", "field.js", "racers.webp", "app.js", "art.js", "teams.js", "style.css", "motion.js", "motion.css", "sound.js", "announcer.wav"])
  app.get("/" + file, (req, res) => res.sendFile(root + file));
app.use(
  "/icons",
  express.static(root + "node_modules/lucide-static/icons", { maxAge: "7d" }),
);
for (const f of ["kanit", "lilita-one"])
  app.use(
    "/fonts",
    express.static(root + "node_modules/@fontsource/" + f + "/files", {
      maxAge: "7d",
    }),
  );
app.get("/join.svg", async (req, res) => {
  if (!game || game.phase !== "lobby") return res.sendStatus(404);
  const origin = process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL ||
    "http://localhost:" + port;
  const joinPage = process.env.RENDER ? entry : origin + "/play";
  res
    .type("svg")
    .set("Cache-Control", "no-store")
    .send(
      await QRCode.toString(joinPage + "?room=" + game.code, {
        type: "svg",
        margin: 2,
      }),
    );
});
const http = createServer(app);
const io = new Server(http, {
  maxHttpBufferSize: 4096,
  allowRequest: (req, cb) => {
    try {
      cb(
        null,
        !req.headers.origin ||
          new URL(req.headers.origin).host === req.headers.host,
      );
    } catch {
      cb(null, false);
    }
  },
});
const hash = (s) => createHash("sha256").update(s).digest("hex");
const online = new Map(),
  attempts = new Map();
const user = (s) => game?.players.find((x) => x.key === s.data.key);
// Measure RTT on the server. Keep the lowest-jitter clock sample fixed
// during play so later network stalls cannot move a player's deadline.
function probe(s) {
  if (!s.connected || !s.data.key || s.data.probing) return;
  s.data.probing = true;
  const start = performance.now();
  s.timeout(2000).emit("latency", (err, clientTime) => {
    s.data.probing = false;
    const now = performance.now();
    if (err || !Number.isFinite(clientTime) || clientTime < 0) {
      s.data.rtt = null;
      return;
    }
    const rtt = now - start;
    s.data.rtt = Math.round(rtt);
    if (rtt > 1000) return;
    if (s.data.offset == null ||
        ((game?.phase !== "race" || game.elapsed < 0) && rtt < (s.data.best ?? Infinity))) {
      s.data.offset = start + rtt / 2 - clientTime;
      s.data.best = rtt;
    }
  });
}
function cutoff(s) {
  if (game?.phase !== "race" || s.data.offset == null) return null;
  return last + game.limit - game.elapsed - s.data.offset;
}
setInterval(() => { for (const s of online.values()) probe(s); }, 3000);
function info() {
  if (!game) return { phase: "empty" };
  let {
    id,
    phase,
    round,
    capacity,
    run,
    elapsed,
    signal,
    until,
    target,
    limit,
    sequence,
  } = game;
  return {
    id,
    phase,
    round,
    capacity,
    teams: raceTeams(game),
    checking: !!game.checking,
    mode: game.mode,
    roundCount: game.rounds.length,
    run,
    elapsed,
    signal,
    until,
    target,
    limit,
    sequence,
    count: game.players.length,
    online: online.size,
  };
}
function roster() {
  return (
    game?.players.map(({ id, name, team, total, penalties, key }) => ({
      id,
      name,
      team,
      total,
      penalties,
      online: online.has(key),
      rtt: online.get(key)?.data.rtt ?? null,
    })) || []
  );
}
function sendAll() {
  const state = info();
  io.to("display").emit("state", { ...state, code: game?.code });
  io.to("admin").emit("state", {
    ...state,
    code: game?.code,
    players: roster(),
    db: healthy ? "ready" : db ? "retry" : "memory",
    results: game?.results,
    rounds: game?.rounds,
  });
  for (const socket of online.values()) {
    const p = user(socket);
    if (p)
      socket.emit("state", {
        ...state,
        me: {
          name: p.name,
          team: p.team,
          taps: p.taps || 0,
          cutoff: cutoff(socket),
          total: p.total,
          frozen: p.frozen,
          penalty: p.penalty,
        },
      });
  }
}
function drop(p) {
  const s = online.get(p.key);
  if (s) {
    s.data.key = null;
    s.emit("released");
    online.delete(p.key);
  }
}
function command(b) {
  if (game?.checking && !["close", "create"].includes(b.action))
    throw Error("กำลังตรวจสอบคะแนน");
  if (b.action === "create") {
    if (game && game.id !== b.previous) throw Error("ข้อมูลห้องเปลี่ยนแล้ว");
    const next = create(b.capacity, b.teams, b.mode, b.rounds);
    if (game) {
      save();
      game.players.forEach(drop);
    }
    game = next;
  } else {
    if (!game || b.id !== game.id) throw Error("ไม่พบห้อง");
    switch (b.action) {
      case "rounds":
        setRounds(game, b.rounds);
        break;
      case "mode":
        setMode(game, b.mode);
        break;
      case "close":
        game.archived = true;
        game.players.forEach(drop);
        save();
        game = null;
        break;
      case "practice":
      case "start":
        if (b.action === "start" && game.players.length !== online.size)
          throw Error("ยังมีผู้เล่นออฟไลน์ กรุณาเชื่อมต่อใหม่");
        start(game, b.action === "practice");
        last = performance.now();
        for (const socket of online.values()) {
          socket.data.best = Infinity;
          probe(socket);
        }
        break;
      case "resize":
        if (
          game.phase !== "lobby" ||
          !Number.isInteger(b.capacity) ||
          b.capacity < Math.max(game.players.length, game.teams.length) ||
          b.capacity > Math.min(80, game.teams.length * TEAM_SIZE)
        )
          throw Error(`จำนวนต้องไม่น้อยกว่าทีมและคนในห้อง สูงสุดทีมละ ${TEAM_SIZE} คน`);
        game.capacity = b.capacity;
        break;
      case "remove": {
        const p = game.players.find((x) => x.id === b.player);
        remove(game, b.player);
        drop(p);
        break;
      }
      case "pause":
        pause(game);
        last = performance.now();
        break;
      case "end":
        end(game);
        break;
      case "effect":
        effect(game, b.name);
        break;
      default:
        throw Error("ไม่พบคำสั่ง");
    }
  }
  save();
  sendAll();
}
io.on("connection", (s) => {
  let n = 0,
    reset = 0;
  s.use(([event], next) => {
    if (Date.now() > reset) {
      reset = Date.now() + 1000;
      n = 0;
    }
    if (++n > 35) return s.disconnect(true);
    next();
  });
  s.on("display", () => {
    s.join("display");
    s.emit("state", { ...info(), code: game?.code });
  });
  s.on("admin", (input, cb) => {
    if (typeof cb !== "function") return;
    const ip =
      s.handshake.headers["x-forwarded-for"]?.split(",").at(-1) ||
      s.handshake.address;
    const a = attempts.get(ip) || { n: 0, until: Date.now() + 60000 };
    if (a.until < Date.now()) ((a.n = 0), (a.until = Date.now() + 60000));
    if (a.n >= 10) return cb("ลองใหม่ใน 1 นาที");
    if (
      typeof input !== "string" ||
      !timingSafeEqual(Buffer.from(hash(input)), Buffer.from(hash(pin)))
    ) {
      a.n++;
      attempts.set(ip, a);
      return cb("รหัสผู้จัดไม่ถูกต้อง");
    }
    s.data.admin = true;
    s.join("admin");
    cb(null);
    sendAll();
  });
  s.on("command", (b, cb) => {
    if (typeof cb !== "function") return;
    if (!s.data.admin) return cb("เฉพาะผู้จัด");
    try {
      command(b);
      cb(null);
    } catch (e) {
      cb(e.message);
    }
  });
  s.on("enter", (b, cb) => {
    if (typeof cb !== "function") return;
    try {
      if (!game || game.code !== b?.code)
        throw Error("ไม่พบห้อง กรุณาตรวจรหัส 6 หลัก");
      if (!/^[a-f0-9]{64}$/.test(b.token) || s.data.key)
        throw Error("กรุณาโหลดหน้าใหม่");
      const key = hash(b.token);
      const p = join(game, key, b.name);
      const old = online.get(key);
      if (old) {
        old.data.key = null;
        old.emit("released");
      }
      s.data.key = p.key;
      online.set(key, s);
      probe(s);
      dirty = true;
      cb(null, p.seq || 0);
      sendAll();
    } catch (e) {
      cb(e.message);
    }
  });
  // Bounded FIFO per player. Timestamped packets can drain together without
  // competing for arrival-time slots when a stalled connection recovers.
  const pending = [];
  function drainTaps() {
    while (pending.length) {
      const { room, player, b, cb, deadline, times } = pending[0];
      let count = 0;
      if (game === room && s.connected && user(s) === player) {
        const now = performance.now();
        const clock = room.elapsed + now - last;
        if (
          !times && !room.checking && room.phase === "race" && room.elapsed >= 0 &&
          b.run === room.run && b.segment === room.sequence &&
          b.seq > player.seq && player.frozen <= room.elapsed &&
          !["warn", "red"].includes(room.signal)
        ) {
          const wait = batchWait(player.recent, b.n, clock);
          // Timers may fire early. Recheck the actual clock before scoring.
          if (wait && now + wait <= deadline) {
            setTimeout(drainTaps, wait);
            return;
          }
        }
        count = tap(room, player, b, clock, times);
      }
      pending.shift();
      if (typeof cb === "function") cb(count);
    }
  }
  s.on("tap", (b, cb) => {
    const player = game && s.data.key && user(s);
    if (
      !player || !Number.isSafeInteger(b?.seq) || !validCount(b.n) ||
      pending.length >= 8 || game.phase !== "race" ||
      b.run !== game.run || b.segment !== game.sequence ||
      b.seq <= (pending.at(-1)?.b.seq ?? player.seq)
    ) {
      if (typeof cb === "function") cb(0);
      return;
    }
    const now = performance.now();
    const times = b.times === undefined ? null :
      tapTimes(b, cutoff(s), game.limit, game.elapsed + now - last);
    pending.push({ room: game, player, b, cb, times, deadline: now + MAX_WAIT + 2 });
    if (pending.length === 1) drainTaps();
  });
  s.on("disconnect", () => {
    if (s.data.key && online.get(s.data.key) === s) {
      online.delete(s.data.key);
      sendAll();
    }
  });
});
let last = performance.now(),
  lastSend = 0;
setInterval(() => {
  const now = performance.now(),
    dt = now - last;
  last = now;
  if (!game) return;
  if (game.phase === "race") {
    const seq = game.sequence;
    const checking = game.checking;
    advance(game, dt, GRACE_MS);
    if (game.phase !== "race" || seq !== game.sequence || checking !== game.checking) {
      save();
      sendAll();
      lastSend = now;
      return;
    }
    const frame = info();
    io.to("display").volatile.emit("state", { ...frame, code: game.code });
    io.to("admin").volatile.emit("track", frame);
    dirty = true;
  }
  if (now - lastSend >= 500) {
    sendAll();
    lastSend = now;
  }
}, 100);
setInterval(() => {
  if (dirty || queue.size) save();
}, 5000);
setInterval(() => {
  for (const [ip, a] of attempts) if (a.until < Date.now()) attempts.delete(ip);
}, 60000);
process.on("SIGTERM", async () => {
  if (game?.phase === "race") game.checking ? end(game) : pause(game);
  await save();
  process.exit();
});
const port = Number(process.env.PORT || 3000);
http.listen(port, process.env.RENDER ? "0.0.0.0" : "127.0.0.1", () =>
  console.log("PPTC race listening on " + port),
);
