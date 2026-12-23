import { updateTrack, preview } from "./motion.js";
const demo = location.pathname === "/preview";
import { deer, landscape, colors } from "./art.js";
const $ = (s) => document.querySelector(s),
  main = $("#main"),
  socket = io({ autoConnect: !demo, transports: ["websocket", "polling"], tryAllTransports: true });
const admin = location.pathname === "/admin",
  display = location.pathname === "/display";
const code =
  new URLSearchParams(location.search).get("room")?.match(/^\d{6}$/)?.[0] || "";
const icon = (name) => `<i data-i="${name}"></i>`;
if (admin || display || demo) {
  const motion = document.createElement("button");
  motion.id = "animationMode";
  const setMotion = enabled => {
    document.body.classList.toggle("staticRace", !enabled);
    motion.setAttribute("aria-pressed", String(enabled));
    motion.title = enabled ? "ปิดภาพเคลื่อนไหว" : "เปิดภาพเคลื่อนไหว";
    motion.innerHTML = icon(enabled ? "clapperboard" : "image") + "<span>ภาพเคลื่อนไหว</span>";
  };
  setMotion(localStorage.raceMotion !== "off");
  motion.onclick = () => {
    const enable = document.body.classList.contains("staticRace");
    localStorage.raceMotion = enable ? "on" : "off";
    setMotion(enable);
  };
  $("#sound").before(motion);
}
$("#world").innerHTML = landscape();
let state,
  view = "",
  lastSound = "",
  active = false,
  auto = false,
  seq = 0,
  buf = 0,
  toastTimer,
  ctx,
  muted = true,
  hostOK = false;
const labels = {
  ready: "เตรียมตัว",
  go: "กดเลย!",
  warn: "เตรียมหยุด",
  red: "หยุดกด!",
  turbo: "เทอร์โบ ×2",
  gift: "เก็บของขวัญ",
  storm: "พายุหิมะ ×½",
  paused: "พักการแข่งขัน",
  freeze: "ติดน้ำแข็ง",
  done: "เข้าเส้นชัย!",
};
const courses = ["รอบซ้อม", "หมู่บ้านคริสต์มาส", "ป่าหิมะ", "แสงเหนือ"];
const phase = (s) => (s.phase === "paused" ? "paused" : s.signal);
const seconds = (ms) => Math.max(0, Math.ceil(ms / 1000));
const clock = (ms) =>
  Math.floor(seconds(ms) / 60) +
  ":" +
  String(seconds(ms) % 60).padStart(2, "0");
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 3300);
}
function confirmAction(text, fn) {
  const dialog = $("#dialog");
  dialog.querySelector("p").textContent = text;
  $("#no").onclick = () => dialog.close();
  $("#yes").onclick = () => {
    dialog.close();
    fn();
  };
  dialog.showModal();
}
function play(freq, duration = 0.12, delay = 0) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator(),
    amp = ctx.createGain(),
    t = ctx.currentTime + delay;
  osc.type = "triangle";
  osc.frequency.value = freq;
  osc.connect(amp);
  amp.connect(ctx.destination);
  amp.gain.setValueAtTime(0.12, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.start(t);
  osc.stop(t + duration);
}
function soundIcon() {
  $("#sound").innerHTML = icon(muted ? "volume-x" : "volume-2");
  $("#sound").title = muted ? "เปิดเสียง" : "ปิดเสียง";
  $("#sound").setAttribute("aria-label", $("#sound").title);
}
soundIcon();
$("#sound").onclick = () => {
  ctx ??= new AudioContext();
  ctx.resume();
  muted = !muted;
  soundIcon();
  play(660);
  play(990, 0.25, 0.12);
};
$("#full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("อุปกรณ์นี้ไม่รองรับโหมดเต็มจอ");
  }
};
const title = `<h1>REINDEER<span>RACE</span></h1>`;
const badge = `<div class="badge">${icon("flag")} CHRISTMAS CUP</div>`;
const art = `<div class="hero running">${deer()}</div>`;
const nav = `<nav><a href="/display">${icon("monitor")} จอสนามแข่ง</a><a href="/admin">${icon("settings")} สำหรับผู้จัด</a></nav>`;
function home() {
  state = null;
  view = "";
  active = false;
  hostOK = false;
  main.className = "home";
  main.innerHTML = `<div class="cover">${badge}${title}${art}
 <form id="entry" class="card">
 <h2>${icon(admin ? "settings" : "gamepad-2")} ${admin ? "เข้าสู่หน้าผู้จัด" : "เข้าร่วมการแข่งขัน"}</h2>
 ${
   admin
     ? '<label>รหัสผู้จัด<input id="pin" required type="password" autocomplete="current-password" placeholder="กรอกรหัสผู้จัด"></label>'
     : `<label>ชื่อเล่น<input id="nickname" placeholder="ใส่ชื่อเล่นของคุณ" maxlength="18" autocomplete="off" required></label>
 <label>รหัสห้อง<input id="room" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="รหัส 6 หลัก" value="${code}" required></label>`
 }
 <button class="red large">${admin ? "เข้าสู่ระบบ" : "เข้าเกม"} ${icon("arrow-right")}</button>
 </form>${admin ? '<nav><a href="/">กลับหน้าเข้าเกม</a></nav>' : nav}</div>`;
  $("#entry").onsubmit = (e) => {
    e.preventDefault();
    if (!socket.connected) return toast("กำลังเชื่อมต่อ กรุณาลองอีกครั้ง");
    if (admin) login($("#pin").value);
    else
      enter({
        name: $("#nickname").value.trim(),
        code: $("#room").value,
        token: token(),
      });
  };
  if (!admin) $("#nickname").value = localStorage.raceName || "";
}
function token() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
function login(pin) {
  socket.emit("admin", pin, (err) => {
    if (err) {
      sessionStorage.removeItem("pin");
      home();
      return toast(err);
    }
    sessionStorage.pin = pin;
    hostOK = true;
    view = "";
  });
}
function enter(details) {
  if (active) return;
  active = true;
  socket.emit("enter", details, (err, last) => {
    if (err) {
      active = false;
      if (auto) {
        localStorage.removeItem("seat");
        auto = false;
        home();
      }
      return toast(err);
    }
    localStorage.seat = JSON.stringify(details);
    localStorage.raceName = details.name;
    auto = false;
    seq = last;
    view = "";
  });
}
function command(action, data = {}) {
  if (!socket.connected) return toast("การเชื่อมต่อขาดหาย");
  socket.emit("command", { id: state.id, action, ...data }, (err) => {
    if (err) toast(err);
  });
}
function config() {
  main.className = "center";
  main.innerHTML = `<form class="card setup"><div class="badge">RACE SETUP</div><h2>ตั้งค่าห้องแข่งขัน</h2>
 <label>จำนวนผู้เล่น (1–80 คน)<input id="capacity" type="number" inputmode="numeric" min="1" max="80" required placeholder="กรอกจำนวนผู้เล่น"></label>
 <label>จำนวนทีม<select id="teamCount"></select></label><p id="summary"></p>
 <button class="red large">สร้างห้อง ${icon("arrow-right")}</button>
 <a href="/preview" target="_blank" rel="noopener">ดูตัวอย่างสนามแข่ง</a>
 <button class="sub" type="button" id="cancel">${state?.id ? "กลับ" : "ออกจากระบบ"}</button></form>`;
  $("#capacity").oninput = () => {
    const n = Number($("#capacity").value);
    const list = $("#teamCount");
    if (!Number.isInteger(n) || n < 1 || n > 80) {
      list.innerHTML = "";
      $("#summary").textContent = "สูงสุด 80 คน";
      return;
    }
    const min = n === 1 ? 1 : Math.max(2, Math.ceil(n / 10)),
      max = Math.min(n, 8);
    list.innerHTML = Array.from(
      { length: max - min + 1 },
      (_, i) => `<option value="${i + min}">${i + min} ทีม</option>`,
    ).join("");
    list.value = Math.max(min, Math.ceil(n / 5));
    if (!list.value) list.value = max;
    list.onchange = () => {
      const t = Number(list.value);
      $("#summary").textContent =
        `แบ่งทีมอัตโนมัติ ทีมละ ${Math.floor(n / t)}${n % t ? "–" + Math.ceil(n / t) : ""} คน`;
    };
    list.onchange();
  };
  $("#capacity").value = state?.capacity || 80;
  $("#capacity").oninput();
  $("#cancel").onclick = () => {
    if (state.id) {
      view = "";
      render(state);
    } else {
      sessionStorage.removeItem("pin");
      location.assign("/");
    }
  };
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const create = () => {
      view = "";
      command("create", {
        capacity: +$("#capacity").value,
        teams: +$("#teamCount").value,
        previous: state.id,
      });
    };
    if (state.id)
      confirmAction("ปิดห้องเดิมและสร้างห้องใหม่? ผู้เล่นต้องสแกนอีกครั้ง", create);
    else create();
  };
}
function adminView(s) {
  if (view === "config" && main.querySelector("form.setup")) return;
  if (s.phase === "empty") {
    view = "config";
    config();
    return;
  }
  const k = [s.id, s.phase, s.round, s.capacity].join("-");
  if (view !== k) {
    view = k;
    main.className = "control";
    const lobby = s.phase === "lobby",
      racing = ["race", "paused"].includes(s.phase);
    main.innerHTML = `<div class="bar"><h2>ห้อง <em>${s.code}</em></h2><a target="_blank" rel="noopener" href="/display">${icon("monitor")} เปิดจอสนามแข่ง</a>
  <button id="new">สร้างห้องใหม่</button><button id="closeRoom">ปิดห้อง</button><button id="logout">ออกจากระบบ</button></div>
  <div class="panel card"><div><h2 id="count"></h2><p id="database"></p></div>
  ${
    lobby
      ? `<button data-act="practice">ซ้อม 15 วิ</button><button class="red" data-act="start">เริ่มรอบ 1</button>`
      : racing
        ? `<strong id="phase"></strong><button data-act="pause">${s.phase === "race" ? "หยุดชั่วคราว" : "เล่นต่อ"}</button><button class="red" id="end">จบรอบ</button>`
        : s.round < 3
          ? `<button data-act="start" class="red">เริ่มรอบ ${s.round + 1}</button>`
          : "<strong>จบการแข่งขัน</strong>"
  }</div>
  ${lobby ? `<div class="bar">ปรับจำนวนผู้เล่น <input id="adjust" type="number" min="${s.teams.length}" max="${s.teams.length * 10}" value="${s.capacity}"><button id="resize">บันทึก</button><small>สูงสุดทีมละ 10 คน • แตะชื่อเพื่อนำออกก่อนเริ่ม</small></div>` : ""}
  ${s.phase === "race" ? `<div class="bar">สั่งเหตุการณ์ ${["red", "turbo", "gift", "storm", "go"].map((name) => `<button data-event="${name}">${labels[name]}</button>`).join("")}</div>` : ""}
  ${racing ? '<div class="arena" aria-label="สนามแข่งสด"></div>' : ""}
  <div class="teams" id="grid"></div><div id="history"></div>`;
    $("#closeRoom").onclick = () => confirmAction("ปิดห้องและเก็บผลการแข่งขัน? ผู้เล่นทั้งหมดจะออกจากห้อง", () => command("close"));
    $("#new").onclick = () => {
      view = "config";
      config();
    };
    $("#logout").onclick = () => {
      sessionStorage.removeItem("pin");
      location.assign("/");
    };
    if ($("#end"))
      $("#end").onclick = () =>
        confirmAction("จบรอบและยืนยันผลตามระยะทางตอนนี้?", () => command("end"));
    if ($("#resize"))
      $("#resize").onclick = () =>
        command("resize", { capacity: +$("#adjust").value });
    for (const b of main.querySelectorAll("[data-act]"))
      b.onclick = () => command(b.dataset.act);
    for (const b of main.querySelectorAll("[data-event]"))
      b.onclick = () => command("effect", { name: b.dataset.event });
  }
  $("#count").textContent =
    `${s.count} / ${s.capacity} คน • ออนไลน์ ${s.online}`;
  $("#database").textContent = {
    ready: "Supabase เชื่อมต่อแล้ว",
    retry: "กำลังลองบันทึกอีกครั้ง",
    memory: "โหมดทดสอบในเครื่อง",
  }[s.db];
  if ($("#phase"))
    $("#phase").textContent =
      `${courses[s.round]} • ${labels[phase(s)]} • ${clock(s.limit - Math.max(0, s.elapsed))}`;
  updateTrack($(".arena"),s);
  const markup = s.teams
    .map(
      (
        t,
      ) => `<section class="card" style="--team:${colors[t.i]}"><h3>${t.name} · ${t.count}</h3>
 <p>${s.phase === "lobby" ? "" : Math.floor(t.d) + " ม. • "}${t.score} คะแนน</p>
 ${s.players
   .filter((p) => p.team === t.i)
   .map(
     (p) =>
       `<button class="player" data-id="${p.id}" ${s.phase === "lobby" ? "" : "disabled"}><span>${p.online ? "●" : "○"} ${p.name}</span> ${p.total}</button>`,
   )
   .join("")}</section>`,
    )
    .join("");
  if ($("#grid").dataset.last !== markup) {
    $("#grid").innerHTML = markup;
    $("#grid").dataset.last = markup;
    for (const b of main.querySelectorAll("[data-id]"))
      b.onclick = () =>
        confirmAction(
          "นำผู้เล่น " + b.firstChild.textContent + " ออกจากห้อง?",
          () => command("remove", { player: b.dataset.id }),
        );
  }
  $("#history").innerHTML = s.results
    .map(
      (r) =>
        `<p>รอบ ${r.round} • ${r.teams
          .filter((t) => t.rank === 1)
          .map((t) => t.name)
          .join(" / ")} ชนะ</p>`,
    )
    .join("");
}
function lobby(s) {
  main.className = "center";
  main.innerHTML = `<div class="waiting card"><div class="badge">PPTC • REINDEER RACE</div>
 ${
   s.phase === "empty"
     ? `<div class="mini running">${deer()}</div><h2>กำลังรอผู้จัดเปิดห้อง</h2>`
     : `<div class="room"><div><img alt="สแกนเพื่อเข้าแข่งขัน" src="/join.svg?room=${s.code}"><h2>สแกนเข้าเกม</h2></div>
 <div><p>รหัสห้อง</p><em>${s.code}</em><h2>${s.count} / ${s.capacity} คน</h2><p>ออนไลน์ ${s.online} คน</p></div></div>
 <div class="slots">${s.teams.map((t) => `<div style="--team:${colors[t.i]}">${t.name} · ${t.count}</div>`).join("")}</div>`
 }
 <p>เขียวให้กด • แดงให้หยุด • ทองได้ระยะทางสองเท่า</p></div>`;
}
function track(s) {
  const k = s.id + s.run;
  if (k !== view) {
    main.className = "course";
    main.innerHTML = `<div class="racebar"><div>${icon("flag")} ${courses[s.round]} · ${s.target} ม.</div><div class="statusLight" id="signal"></div><strong id="timer"></strong></div>
  <div class="arena"></div>
   <div class="bottom">PPTC CHRISTMAS DAY <span id="cue"></span> <strong>${s.round ? "ROUND 0" + s.round + " / 03" : "PRACTICE"}</strong></div>`;
    view = k;
  }
  const sig = phase(s);
  $("#timer").textContent = clock(s.limit - Math.max(0, s.elapsed));
  $("#signal").textContent =
    sig === "ready" ? seconds(-s.elapsed) : labels[sig];
  $("#signal").dataset.light = sig;
  $("#cue").textContent = cue(s, sig);
  updateTrack($(".arena"),s);
}
function cue(s, sig) {
  return {
    ready: "มองสัญญาณให้ดี",
    red: "กดตอนนี้จะติดน้ำแข็ง 2 วินาที",
    warn: "ปล่อยมือ เตรียมไฟแดง",
    turbo: "เร่งพลัง! ระยะทางสองเท่า",
    go: "ช่วยกันกดปุ่ม TAP!",
    storm: "ฝ่าพายุ ระยะทางลดครึ่งหนึ่ง",
    paused: "รอผู้จัดกดเล่นต่อ",
    gift: "กดให้ครบเพื่อรับเพิ่ม 30 เมตร",
    freeze: "รอน้ำแข็งละลาย",
    done: "รอประกาศผล",
  }[sig];
}
function flush() {
  if (!buf || !socket.connected || !state?.me) {
    buf = 0;
    return;
  }
  const b = { run: state.run, segment: state.sequence, seq: ++seq, n: buf };
  buf = 0;
  socket.timeout(650).emit("tap", b, (err) => {
    if (
      err &&
      socket.connected &&
      state?.run === b.run &&
      state.sequence === b.segment &&
      state.phase === "race"
    )
      socket.volatile.emit("tap", b);
  });
}
setInterval(flush, 250);
function push() {
  if (!socket.connected || state?.phase !== "race" || $("#tap")?.disabled)
    return;
  buf = Math.min(buf + 1, 2);
  play(430 + buf * 70, 0.065);
  const btn = $("#tap");
  btn.animate([{ transform: "scale(.92)" }, { transform: "scale(1)" }], {
    duration: 110,
  });
}
function player(s) {
  const t = s.teams[s.me.team],
    k = s.phase + s.run + s.id;
  if (view !== k) {
    view = k;
    main.className = "center";
    main.style.setProperty("--team", colors[t.i]);
    main.innerHTML = `<div class="pad card"><div class="badge">${s.me.name} • TEAM 0${t.i + 1}</div>
  <h2>${t.name}</h2>
  ${
    s.phase === "lobby"
      ? `<div class="mini running">${deer(t.i)}</div><h2 id="number"></h2><p>รอผู้จัดเริ่มเกม</p>
  <div class="guide"><b>GO</b> กดปุ่มให้ไว<br><b>STOP</b> หยุดทันที<br><b>×2</b> เร่งความเร็ว</div>`
      : `<div class="row"><span>${courses[s.round]}</span><strong id="timer"></strong></div>
  <progress id="meter" max="${s.target}"></progress>
  <div class="row"><span id="position"></span><span id="dist"></span></div>
  <button id="tap"></button><h3 id="guide"></h3><p id="personal"></p>`
  }</div>`;
    if ($("#tap")) {
      $("#tap").onpointerdown = (e) => {
        if (e.button === 0) {
          e.preventDefault();
          push();
        }
      };
      $("#tap").onclick = (e) => {
        if (e.detail === 0) push();
      };
      $("#tap").oncontextmenu = (e) => e.preventDefault();
    }
  }
  if (s.phase === "lobby") {
    $("#number").textContent = `เข้าห้องแล้ว ${s.count} / ${s.capacity} คน`;
    return;
  }
  const sig =
    s.phase === "paused"
      ? "paused"
      : t.finish != null
        ? "done"
        : s.elapsed >= 0 && s.me.frozen > s.elapsed
          ? "freeze"
          : s.signal;
  $("#timer").textContent = clock(s.limit - Math.max(0, s.elapsed));
  $("#meter").value = t.d;
  $("#position").textContent = "อันดับ " + (t.rank || "–");
  $("#dist").textContent = Math.floor(t.d) + " / " + s.target + " ม.";
  $("#tap").dataset.light = sig;
  $("#tap").disabled = ["ready", "warn", "paused", "freeze", "done"].includes(
    sig,
  );
  $("#tap").innerHTML =
    `<span>${sig === "ready" ? seconds(-s.elapsed) : { go: "TAP!", red: "STOP", turbo: "×2", gift: "TAP!", storm: "TAP!", freeze: seconds(s.me.frozen - s.elapsed), paused: "II", warn: "!", done: "✓" }[sig]}</span>${labels[sig]}`;
  $("#guide").textContent =
    sig === "gift"
      ? t.won
        ? "ปลดล็อกแล้ว +30 ม."
        : `ของขวัญ ${t.gift} / ${10 * t.count} ครั้ง`
      : s.me.penalty
        ? "กดตอนแดง ติดน้ำแข็งรอบถัดไป 2 วิ"
        : cue(s, sig);
  $("#personal").textContent = "นับแล้ว " + s.me.taps + " ครั้ง • สูงสุด 4 ครั้ง/วินาที";
}
function celebrate() {
  const rain = document.createElement("div");
  rain.className = "confetti";
  for (let i = 0; i < 72; i++) {
    const item = document.createElement("i");
    item.style.background = colors[i % 8];
    item.style.left = ((i * 37) % 99) + "%";
    item.style.setProperty("--delay", (i % 17) * 0.1 + "s");
    rain.append(item);
  }
  main.append(rain);
  setTimeout(() => rain.remove(), 8500);
}
function results(s) {
  const final = s.round === 3;
  const teams = [...s.teams].sort((a, b) =>
    final ? b.score - a.score || a.rank - b.rank : a.rank - b.rank,
  );
  const winner = teams[0],
    wins = teams.filter(
      (t) => t.rank === winner.rank && (!final || t.score === winner.score),
    );
  main.className = "center";
  main.innerHTML = `<div class="card results"><div class="badge">${icon("trophy")} ${final ? "CHRISTMAS CHAMPIONS" : "ผลการแข่งขัน • รอบ " + s.round}</div>
 <h2>${wins.map((t) => t.name).join(" / ")}</h2>
 ${teams.map((t, i) => `<div class="result ${s.me?.team === t.i ? "mine" : ""}" style="--team:${colors[t.i]}"><b>${final ? 1 + teams.filter((x) => x.score > t.score || (x.score === t.score && x.rank < t.rank)).length : t.rank}</b><span>${t.name}</span><small>+${t.earned}</small><strong>${t.score} แต้ม</strong></div>`).join("")}
 <p>${final ? "จบการแข่งขัน • Merry Christmas!" : "คะแนนสะสม • รอผู้จัดเริ่มรอบถัดไป"}</p></div>`;
}
function render(s) {
  document.body.dataset.round = s.round || 0;
  if (admin) {
    if (hostOK) adminView(s);
    return;
  }
  const k = [s.phase, s.id, s.round, s.count, s.online, s.capacity].join(":");
  if (s.phase === "results") {
    if (k !== view) {
      view = k;
      results(s);
      if (s.round === 3) celebrate();
    }
    return;
  }
  if (display) {
    if (["empty", "lobby"].includes(s.phase)) {
      if (k !== view) {
        view = k;
        lobby(s);
      }
    } else track(s);
  } else if (s.me) player(s);
}
socket.on("track", frame => {
  if(admin && hostOK && state?.run === frame.run && state.phase === "race") updateTrack($(".arena"),frame)
});
socket.on("state", (s) => {
  if (!display && !admin && !s.me) return;
  if (
    state?.run !== s.run ||
    s.sequence !== state?.sequence ||
    s.phase !== state?.phase
  )
    buf = 0;
  state = s;
  render(s);
  const sound =
    s.phase +
    (s.signal || "") +
    (s.signal === "ready" ? seconds(-s.elapsed) : "");
  if (lastSound !== sound) {
    lastSound = sound;
    if (s.phase === "results")
      [440, 554, 660, 880, 1108].forEach((f, i) => play(f, 0.4, i * 0.14));
    else if (s.phase === "race")
      play(
        { ready: 480, red: 140, warn: 260, go: 880, turbo: 1100 }[s.signal] ||
          660,
        0.4,
      );
  }
});
socket.on("connect", () => {
  $("#status").textContent = "ออนไลน์";
  $("#status").className = "on";
  if (display) return socket.emit("display");
  if (admin) {
    if (sessionStorage.pin) login(sessionStorage.pin);
    return;
  }
  const saved = JSON.parse(localStorage.seat || "null");
  if (saved && (!code || saved.code === code)) {
    auto = true;
    enter(saved);
  }
});
socket.on("disconnect", () => {
  $("#status").textContent = "เชื่อมต่อใหม่…";
  $("#status").className = "";
  active = false;
  buf = 0;
  hostOK = false;
  if ($("#tap")) $("#tap").disabled = true;
});
socket.on("released", () => {
  localStorage.removeItem("seat");
  home();
  toast("ที่นั่งถูกย้ายหรือผู้จัดเปิดห้องใหม่แล้ว");
});
if(demo){$("#status").textContent="ตัวอย่าง";preview(main)}
else if (!display) home();
else {
  main.className = "center";
  main.innerHTML = "<h2>กำลังเชื่อมต่อสนาม…</h2>";
}
