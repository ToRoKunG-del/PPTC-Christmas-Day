import { TAP_LIMIT, BATCH_MS, MAX_BATCH, RUSH_MS, credit } from "./taps.js";
import { updateTrack, preview, preloadField } from "./motion.js";
import { TEAM_SIZE, MAX_TEAMS, LANES, metersPerTap } from "./teams.js";
import { createSound } from "./sound.js";
import { deer, landscape, colors } from "./art.js";
const demo = location.pathname === "/preview";
const studentDemo = demo && new URLSearchParams(location.search).get("player") === "1";
const simpleDemo = studentDemo && new URLSearchParams(location.search).get("mode") === "normal";
let demoTap;
const $ = (s) => document.querySelector(s),
  main = $("#main"),
  socket = io({ autoConnect: !demo, transports: ["websocket", "polling"], tryAllTransports: true });
const admin = location.pathname === "/admin",
  display = location.pathname === "/display";
const code =
  new URLSearchParams(location.search).get("room")?.match(/^\d{6}$/)?.[0] || "";
const icon = (name) => `<i data-i="${name}"></i>`;
function setupMotionControl() {
  const motion = document.createElement("button");
  motion.id = "animationMode";
  const setMotion = enabled => {
    document.body.classList.toggle("staticRace", !enabled);
    motion.setAttribute("aria-pressed", String(enabled));
    motion.title = enabled ? "ปิดภาพเคลื่อนไหว" : "เปิดภาพเคลื่อนไหว";
    motion.setAttribute("aria-label", "ภาพเคลื่อนไหว");
    motion.innerHTML = icon(enabled ? "clapperboard" : "image") + "<span>ภาพเคลื่อนไหว</span>";
  };
  setMotion(localStorage.raceMotion !== "off");
  motion.onclick = () => {
    const enable = document.body.classList.contains("staticRace");
    localStorage.raceMotion = enable ? "on" : "off";
    setMotion(enable);
  };
  $("#sound").before(motion);
  if (display || admin || (demo && !studentDemo)) {
    preloadField();
    const lite=document.createElement("button");
    lite.id="economy";
    lite.title="โหมดประหยัดทรัพยากรสำหรับโปรเจกเตอร์";
    lite.setAttribute("aria-label","โหมดประหยัด");
    lite.innerHTML=icon("leaf")+"<span>โหมดประหยัด</span>";
    const setLite=on=>{
      document.body.classList.toggle("economy",on);
      lite.setAttribute("aria-pressed",String(on));
    };
    setLite(localStorage.liteField==="on");
    lite.onclick=()=>{
      const on=!document.body.classList.contains("economy");
      localStorage.liteField=on?"on":"off";
      setLite(on);
    };
    motion.before(lite);
    if (new URLSearchParams(location.search).get("fps")==="1"){
      const meter=document.createElement("output");
      meter.id="frameMeter";meter.textContent="FPS • รอเริ่มรอบ";
      meter.setAttribute("aria-live","off");
      document.body.append(meter);
    }
  }
}
setupMotionControl();
$("#world").innerHTML = landscape();
let state,
  view = "",
  active = false,
  auto = false,
  seq = 0,
  buf = [],
  stopTimer,
  rushTimer,
  toastTimer,
  hostOK = false;
const labels = {
  checking: "ตรวจคะแนน",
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
const courseName = round => round ? courses[1 + (round - 1) % 3] : courses[0];
const roundLabel = s => s.round ? `รอบ ${s.round}/${s.roundCount ?? 3}` : courses[0];
const modes = {
  normal: ["โหมดปกติ", "กดต่อเนื่อง ไม่มีเหตุการณ์พิเศษ"],
  realistic: ["โหมดสมจริง", "มีจังหวะหยุด เทอร์โบ ของขวัญ และพายุ"],
};
const modeName = (mode) => modes[mode ?? "realistic"][0];
function modePicker(current, title) {
  return `<fieldset class="modePicker"><legend>${title}</legend>
    ${Object.entries(modes).map(([id, [name, detail]]) =>
      `<label><input name="raceMode" type="radio" value="${id}" ${current === id ? "checked" : ""}>
        <span><b>${name}</b><small>${detail}</small></span></label>`
    ).join("")}</fieldset>`;
}
const phase = (s) => s.checking ? "checking" : (s.phase === "paused" ? "paused" : s.signal);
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
const sound = createSound({
  role: admin ? "admin" : display || (demo && !studentDemo) ? "display" : "student",
  preview: demo,
  toast,
});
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
function roundEditor(root, rounds, completed = 0) {
  root.innerHTML = `<div class="roundHead"><label>จำนวนรอบ
    <input type="number" inputmode="numeric" min="${completed + 1}" max="99" value="${rounds.length}" required></label>
    <div><strong class="totalTime"></strong><small>เวลารวมสูงสุด ไม่รวมพัก</small></div></div>
    <div class="roundGrid roundTitles"><span>รอบ</span><span>ระยะ (เมตร)</span><span>นาที</span><span>วินาที</span></div>
    <div class="roundList"></div>
    <button class="copyRounds" type="button"></button>
    <small class="roundNote"></small>`;
  const count = root.querySelector("input");
  const list = root.querySelector(".roundList");
  const copy = root.querySelector(".copyRounds");
  const draft = rounds.map(r => ({...r}));
  function read() {
    return [...list.children].map(row => {
      const [m, min, sec] = row.querySelectorAll("input");
      return { meters: m.valueAsNumber, seconds: min.valueAsNumber * 60 + sec.valueAsNumber };
    });
  }
  function check() {
    const plan = read();
    let total = 0;
    for (const [i, entry] of plan.entries()) {
      const zero = entry.seconds === 0;
      list.children[i].lastElementChild.setCustomValidity(zero ? "กำหนดเวลาอย่างน้อย 1 วินาที" : "");
      total += entry.seconds;
    }
    root.querySelector(".totalTime").textContent = Number.isFinite(total) && total > 0 ? clock(total * 1000) : "–";
    root.querySelector(".roundNote").textContent = plan.length > 1
      ? "รอบสุดท้ายได้คะแนน ×2 • จบรอบเมื่อหมดเวลาหรือทุกทีมถึงเส้นชัย"
      : "จบรอบเมื่อหมดเวลาหรือทุกทีมถึงเส้นชัย";
  }
  function draw() {
    if (!count.validity.valid) return;
    read().forEach((entry, i) => {draft[i] = entry;});
    list.innerHTML = Array.from({length: count.valueAsNumber}, (_, i) => {
      const r = draft[i] ?? draft[i - 1] ?? {meters: 800, seconds: 120};
      draft[i] = r;
      const field = (name, value, min, max) =>
        `<input aria-label="รอบ ${i + 1} ${name}" type="number" inputmode="numeric" required min="${min}" max="${max}" value="${Number.isFinite(value) ? value : ""}" ${i < completed ? "disabled" : ""}>`;
      return `<div class="roundGrid"><b>${i+1}</b>${field("ระยะทาง (เมตร)", r.meters, 1, 99999)}
        ${field("นาที", Math.floor(r.seconds / 60), 0, 99)}
        ${field("วินาที", r.seconds % 60, 0, 59)}</div>`;
    }).join("");
    copy.hidden = list.children.length <= completed + 1;
    copy.textContent = `ใช้ค่ารอบ ${completed + 1} กับทุกรอบที่เหลือ`;
    check();
  }
  count.oninput = draw;
  list.oninput = check;
  copy.onclick = () => {
    const source = list.children[completed].querySelectorAll("input");
    if (![...source].every(el => el.reportValidity())) return;
    for (const row of [...list.children].slice(completed + 1)) {
      row.querySelectorAll("input").forEach((field, i) => {field.value = source[i].value;});
    }
    check();
  };
  draw();
  return read;
}
function editRounds(s) {
  const dialog = document.createElement("dialog");
  dialog.className = "planDialog";
  dialog.innerHTML = `<form><h2>ตั้งค่ารอบแข่งขัน</h2>
    ${s.round ? `<p>แก้ไขได้ตั้งแต่รอบ ${s.round + 1} • คะแนนเดิมยังอยู่</p>` : ""}
    <div class="plan"></div>
    <div class="buttons"><button type="button">ยกเลิก</button><button class="red">บันทึกรอบ</button></div></form>`;
  main.append(dialog);
  const read = roundEditor(dialog.querySelector(".plan"), s.rounds, s.round);
  dialog.onclose = () => dialog.remove();
  dialog.querySelector("button[type=button]:not(.copyRounds)").onclick = () => dialog.close();
  dialog.querySelector("form").onsubmit = e => {
    e.preventDefault();
    if (!socket.connected) return toast("การเชื่อมต่อขาดหาย");
    socket.emit("command", {id: s.id, action: "rounds", rounds: read()}, err => {
      dialog.close();
      toast(err || "บันทึกรอบแล้ว");
    });
  };
  dialog.showModal();
}
function config() {
  main.className = "center";
  main.innerHTML = `<form class="card setup"><div class="badge">RACE SETUP</div><h2>ตั้งค่าห้องแข่งขัน</h2><div class="setupColumns"><div class="seatSettings">
 <label>จำนวนผู้เล่น (1–80 คน)<input id="capacity" type="number" inputmode="numeric" min="1" max="80" required placeholder="กรอกจำนวนผู้เล่น"></label>
 <label>จำนวนทีม<select id="teamCount"></select></label><p id="summary"></p>
 ${modePicker("normal", "โหมดการแข่งขัน")}
 </div><div class="plan"></div></div>
 <button class="red large">สร้างห้อง ${icon("arrow-right")}</button>
 <div class="demoLinks"><a href="/preview" target="_blank" rel="noopener">ดูตัวอย่างสนามแข่ง</a>
 <a href="/preview?teams=16" target="_blank" rel="noopener">ดูตัวอย่าง 16 ทีม</a></div>
 <button class="sub" type="button" id="cancel">${state?.id ? "กลับ" : "ออกจากระบบ"}</button></form>`;
  const readRounds = roundEditor($(".plan"), [800, 1000, 1200].map(meters => ({meters, seconds:120})));
  $("#capacity").oninput = () => {
    const n = Number($("#capacity").value);
    const list = $("#teamCount");
    if (!Number.isInteger(n) || n < 1 || n > 80) {
      list.innerHTML = "";
      $("#summary").textContent = "สูงสุด 80 คน";
      return;
    }
    const min = n === 1 ? 1 : Math.max(2, Math.ceil(n / TEAM_SIZE)),
      max = Math.min(n, MAX_TEAMS);
    list.innerHTML = Array.from(
      { length: max - min + 1 },
      (_, i) => `<option value="${i + min}">${i + min} ทีม</option>`,
    ).join("");
    list.value = min;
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
        mode: $("input[name=raceMode]:checked").value,
        rounds: readRounds(),
        previous: state.id,
      });
    };
    if (state.id)
      confirmAction("ปิดห้องเดิมและสร้างห้องใหม่? ผู้เล่นต้องสแกนอีกครั้ง", create);
    else create();
  };
}
function connectionBadge(p) {
  if (!p.online) return '<small class="net offline">ออฟไลน์</small>';
  if (p.rtt == null) return '<small class="net waiting">รอวัด</small>';
  const level = p.rtt < 150 ? "good" : p.rtt < 300 ? "fair" : "poor";
  const label = { good: "ดี", fair: "ปานกลาง", poor: "ช้า" }[level];
  return `<small class="net ${level}">${label} ${p.rtt} ms</small>`;
}
function adminView(s) {
  if (view === "config" && main.querySelector("form.setup")) return;
  if (s.phase === "empty") {
    view = "config";
    config();
    return;
  }
  const k = [s.id, s.phase, s.checking, s.round, s.capacity, s.mode, JSON.stringify(s.rounds)].join("-");
  if (view !== k) {
    view = k;
    main.className = "control";
    const lobby = s.phase === "lobby",
      racing = ["race", "paused"].includes(s.phase);
    const next = !racing && s.rounds?.[s.round];
    main.innerHTML = `<div class="bar"><h2>ห้อง <em>${s.code}</em></h2><a target="_blank" rel="noopener" href="/display">${icon("monitor")} เปิดจอสนามแข่ง</a>
  <button id="new">สร้างห้องใหม่</button><button id="closeRoom">ปิดห้อง</button><button id="logout">ออกจากระบบ</button></div>
  ${next ? `<div class="bar planBar"><span>รอบ ${s.round+1}/${s.roundCount} • ${courseName(s.round+1)} • ${next.meters} ม. • ${clock(next.seconds*1000)} นาที</span><button id="editRounds">ตั้งค่ารอบแข่งขัน</button></div>
    ${modePicker(s.mode, lobby ? "โหมดการแข่งขัน" : "โหมดรอบถัดไป")}` : ""}
  <div class="panel card"><div><h2 id="count"></h2><p id="database"></p></div>
  ${
    lobby
      ? `<button data-act="practice">ซ้อม 15 วิ</button><button class="red" data-act="start">เริ่มรอบ 1</button>`
      : s.checking
        ? '<strong role="status">กำลังตรวจสอบคะแนน…</strong>'
      : racing
        ? `<strong id="phase"></strong><button data-act="pause">${s.phase === "race" ? "หยุดชั่วคราว" : "เล่นต่อ"}</button><button class="red" id="end">จบรอบ</button>`
        : next
          ? `<button data-act="start" class="red">เริ่มรอบ ${s.round + 1}</button>`
          : "<strong>จบการแข่งขัน</strong>"
  }</div>
  ${lobby ? `<div class="bar">ปรับจำนวนผู้เล่น <input id="adjust" type="number" min="${s.teams.length}" max="${s.teams.length * TEAM_SIZE}" value="${s.capacity}"><button id="resize">บันทึก</button><small>สูงสุดทีมละ ${TEAM_SIZE} คน • แตะชื่อเพื่อนำออกก่อนเริ่ม</small></div>` : ""}
  ${!s.checking && s.phase === "race" && s.mode !== "normal" ? `<div class="bar">สั่งเหตุการณ์ ${["red", "turbo", "gift", "storm", "go"].map((name) => `<button data-event="${name}">${labels[name]}</button>`).join("")}</div>` : ""}
  ${racing ? `<div class="raceLegend">${standingsLabel(s)}</div><div class="arena" aria-label="สนามแข่งสด"></div>` : ""}
  <div class="netSummary" id="netSummary"></div>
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
    if ($("#editRounds")) $("#editRounds").onclick = () => editRounds(s);
    if ($("#end"))
      $("#end").onclick = () =>
        confirmAction("จบรอบและยืนยันผลตามระยะทางตอนนี้?", () => command("end"));
    if ($("#resize"))
      $("#resize").onclick = () =>
        command("resize", { capacity: +$("#adjust").value });
    for (const option of main.querySelectorAll("[name=raceMode]"))
      option.onchange = () => command("mode", { mode: option.value });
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
      `${roundLabel(s)} • ${s.target} ม. • ${modeName(s.mode)} • ${labels[phase(s)]} • ${clock(s.limit - Math.max(0, s.elapsed))}`;
  updateTrack($(".arena"),s);
  const slow = s.players.filter(p => p.online && p.rtt >= 300).length;
  const waiting = s.players.filter(p => p.online && p.rtt == null).length;
  const offline = s.count - s.online;
  const startButton = $('[data-act="start"]');
  if (startButton) {
    startButton.disabled = !s.online;
    startButton.textContent = s.online
      ? `เริ่มรอบ ${s.round + 1} • แข่ง ${s.online} คน` +
        (offline ? ` • นำออก ${offline} คน` : "")
      : "รอผู้เล่นออนไลน์";
  }
  const hint = !offline ? "" : startButton
    ? !s.online ? " • รอผู้เล่นออนไลน์อย่างน้อย 1 คน"
      : " • เมื่อเริ่มรอบ ผู้ที่ยังออฟไลน์จะถูกนำออกจากห้อง ระยะต่อกดคงเดิม"
    : ["race", "paused"].includes(s.phase) ? " • แข่งต่อได้ ระยะต่อกดคงเดิม" : "";
  $("#netSummary").textContent = `เครือข่ายผู้เล่น • ช้า ${slow} คน • รอวัด ${waiting} คน • ออฟไลน์ ${offline} คน${hint}`;
  const markup = s.teams
    .map(
      (
        t,
      ) => `<section class="card" style="--team:${colors[t.i]}"><h3>${t.name} · ${t.count}/${TEAM_SIZE}</h3>
 <p>${s.phase === "lobby" ? "" : Math.floor(t.d) + " ม. • "}${t.score} คะแนน</p>
 ${s.players
   .filter((p) => p.team === t.i)
   .map(
     (p) =>
       `<button class="player" data-id="${p.id}" ${s.phase === "lobby" ? "" : "disabled"}><span>${p.name}</span>${connectionBadge(p)}<b>${p.total}</b></button>`,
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
        `<p>รอบ ${r.round} • ${s.rounds[r.round-1].meters} ม. • ${clock(s.rounds[r.round-1].seconds*1000)} • ${modeName(r.mode)} • ${r.teams
          .filter((t) => t.rank === 1)
          .map((t) => t.name)
          .join(" / ")} ชนะ</p>`,
    )
    .join("");
}
function standingsLabel(s) {
  return s.teams.length > LANES ? `${LANES} ทีมแรก จาก ${s.teams.length} ทีม` : `อันดับสด • ${s.teams.length} ทีม`;
}
function lobby(s) {
  main.className = "center";
  main.innerHTML = `<div class="waiting card ${s.teams?.length > LANES ? "bigLobby" : ""}"><div class="badge">PPTC • REINDEER RACE</div>
 ${
   s.phase === "empty"
     ? `<div class="mini running">${deer()}</div><h2>กำลังรอผู้จัดเปิดห้อง</h2>`
     : `<div class="room"><div><img alt="สแกนเพื่อเข้าแข่งขัน" src="/join.svg?room=${s.code}"><h2>สแกนเข้าเกม</h2></div>
 <div><p>รหัสห้อง</p><em>${s.code}</em><h2>${s.count} / ${s.capacity} คน</h2><p>ออนไลน์ ${s.online} คน</p></div></div>
 <div class="slots">${s.teams.map((t) => `<div style="--team:${colors[t.i]}">${t.name} · ${t.count}/${TEAM_SIZE}</div>`).join("")}</div>`
 }
 ${s.phase === "empty" ? "" : `<p>${modeName(s.mode)} • ${s.mode === "normal" ? "กดต่อเนื่องจนถึงเส้นชัย" : "เขียวให้กด • แดงให้หยุด • ทองได้ระยะทางสองเท่า"}</p>`}</div>`;
}
function track(s) {
  const k = s.id + s.run;
  if (k !== view) {
    main.className = "course";
    main.innerHTML = `<div class="racebar"><div>${icon("flag")} ${courseName(s.round)} · ${s.target} ม.</div><div class="statusLight" id="signal"></div><strong id="timer"></strong></div>
  <div class="arena"></div>
   <div class="bottom"><div>${modeName(s.mode)} · ${standingsLabel(s)}</div><span id="cue"></span> <strong>${roundLabel(s)}</strong></div>`;
    view = k;
  }
  const sig = phase(s);
  const write = (id, value) => { const node = $(id); if (node.textContent !== value) node.textContent = value; };
  write("#timer", clock(s.limit - Math.max(0, s.elapsed)));
  write("#signal",
    sig === "ready" ? String(seconds(-s.elapsed)) : labels[sig]);
  if ($("#signal").dataset.light !== sig) $("#signal").dataset.light = sig;
  write("#cue", cue(s, sig));
  updateTrack($(".arena"),s);
}
function cue(s, sig) {
  if (sig === "checking") return "กำลังตรวจสอบคะแนน…";
  if (s.mode === "normal" && sig === "go") return "กดต่อเนื่องจนถึงเส้นชัย!";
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
  if (!buf.length || !socket.connected || !state?.me) {
    buf = [];
    return;
  }
  const b = { run: state.run, segment: state.sequence, seq: ++seq, n: buf.length };
  if (Number.isFinite(state.me.cutoff)) b.times = buf;
  buf = [];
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
setInterval(flush, BATCH_MS);
function scheduleCutoff(s) {
  clearTimeout(stopTimer);
  clearTimeout(rushTimer);
  if (!s.me || s.phase !== "race" || s.checking || !Number.isFinite(s.me.cutoff)) return;
  const left = s.me.cutoff - performance.now();
  if (left > RUSH_MS) rushTimer = setTimeout(flush, left - RUSH_MS);
  else flush();
  stopTimer = setTimeout(() => {
    flush();
    if (state === s) player({ ...s, checking: true, elapsed: s.limit });
  }, Math.max(0, left));
}
const demoRecent = [];
function push() {
  const btn = $("#tap");
  if (!btn || btn.disabled) return;
  if (studentDemo) {
    if (!credit(demoRecent, 1, performance.now())) return;
    demoTap();
  } else {
    if (!socket.connected || state?.phase !== "race" || state.checking) return;
    const at = performance.now(), cutoff = state.me.cutoff;
    if (Number.isFinite(cutoff) && at >= cutoff) return;
    if (buf.length < MAX_BATCH) buf.push(at);
    if (Number.isFinite(cutoff) && cutoff - at <= RUSH_MS) flush();
  }
  sound.tap();
  if (!document.body.classList.contains("staticRace") && btn.dataset.light !== "red") {
    // React immediately while the distance still comes from the server.
    $(".sleigh")?.animate(
      [{ translate: "0 0" }, { translate: "0 -3px" }, { translate: "0 0" }],
      { duration: 170, easing: "ease-out" },
    );
  }
  btn.animate([{ transform: "scale(.92)" }, { transform: "scale(1)" }], {
    duration: 110,
  });
}
function tapRate(count, signal) {
  const meters = metersPerTap(count, signal);
  const shown = Math.round(meters * 100) / 100;
  return (shown === meters ? "" : "≈") + shown + " ม./ครั้ง";
}
function player(s) {
  const t = s.teams[s.me.team],
    k = s.phase + s.run + s.id + s.mode;
  if (view !== k) {
    view = k;
    main.className = s.phase === "lobby" ? "center" : "center playing";
    main.style.setProperty("--team", colors[t.i]);
    main.innerHTML = s.phase === "lobby"
      ? `<div class="pad card"><div class="badge">${s.me.name} • TEAM ${String(t.i + 1).padStart(2,"0")}</div>
        <h2>${t.name}</h2><div class="mini running">${deer(t.i)}</div><h2 id="number"></h2><p>รอผู้จัดเริ่มเกม</p>
        <div class="guide"><strong>${modeName(s.mode)}</strong><br><span id="teamRate"></span><br>
        ${s.mode === "normal" ? "กด TAP ต่อเนื่องจนถึงเส้นชัย" : "<b>GO</b> กดปุ่มให้ไว<br><b>STOP</b> หยุดทันที<br><b>×2</b> เร่งความเร็ว"}</div></div>`
      : `<section class="pad card cockpit">
        <div class="teamView">
          <div class="row identity"><span>${s.me.name} · ${studentDemo ? "ทีม " + t.count + " คน" : "ทีม " + (t.i + 1)}</span><span>${roundLabel(s)} · ${modeName(s.mode)}</span></div>
          <div class="row teamLine"><h2>${t.name}</h2>
            <div id="position">${icon("trophy")}<span></span></div><strong id="timer"></strong>
          </div>
          <div class="arena" aria-label="สนามแข่งทีม ${t.name}"></div>
          <div class="row readout"><div><strong id="dist"></strong> / ${s.target} ม.</div>
            <strong id="percent"></strong></div>
          <div id="meter" role="progressbar" aria-label="ระยะทางของทีม" aria-valuemin="0" aria-valuemax="${s.target}">
            <div class="fill"></div><div class="splits"></div><div class="pointer"></div>
          </div>
          <div class="row milestones"><span>เริ่ม</span><span id="remaining"></span><span>${icon("flag")} เส้นชัย</span></div>
        </div>
        <div class="actionZone">
          <button id="tap"></button><h3 id="guide"></h3><p id="personal"></p>
          ${studentDemo ? `<div class="demoLinks"><a class="tryStudent" href="/preview">← สนามตัวอย่าง</a><a class="tryStudent" href="/preview?player=1${simpleDemo ? "" : "&amp;mode=normal"}">ลอง${simpleDemo ? "โหมดสมจริง" : "โหมดปกติ"} →</a></div>` : ""}
        </div></section>`;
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
    $("#teamRate").textContent = `ทีม ${t.count} คน • ระยะปกติ ${tapRate(t.count)}`;
    return;
  }
  const sig =
    s.checking ? "checking" : s.phase === "paused"
      ? "paused"
      : t.finish != null
        ? "done"
        : s.elapsed >= 0 && s.me.frozen > s.elapsed
          ? "freeze"
          : s.signal;
  $("#timer").textContent = clock(s.limit - Math.max(0, s.elapsed));
  updateTrack($(".arena"), s);
  const meter = $("#meter");
  if (meter.dataset.distance !== String(t.d)) {
    const distance = Math.min(t.d, s.target);
    const pct = distance * 100 / s.target;
    const shown = Math.round(distance * 100) / 100;
    const left = Math.round((s.target - distance) * 100) / 100;
    meter.dataset.distance = t.d;
    meter.style.setProperty("--progress", pct + "%");
    meter.setAttribute("aria-valuenow", distance);
    meter.setAttribute("aria-valuetext", shown + " จาก " + s.target + " เมตร");
    $("#dist").textContent = shown;
    $("#percent").textContent = Math.floor(pct) + "%";
    $("#remaining").textContent = left ? "เหลืออีก " + left + " ม." : "ถึงเส้นชัยแล้ว!";
  }
  $("#position span").textContent = "อันดับ " + (t.rank || "–") + "/" + s.teams.length;
  $("#tap").dataset.light = sig;
  $("#tap").disabled = ["checking", "ready", "warn", "paused", "freeze", "done"].includes(
    sig,
  );
  const symbol = sig === "ready" ? seconds(-s.elapsed) : { go: "TAP!", red: "STOP", turbo: "×2", gift: "TAP!", storm: "TAP!", freeze: seconds(s.me.frozen - s.elapsed), paused: "II", warn: "!", done: "✓" }[sig];
  const caption = `<span>${sig === "checking" ? "…" : symbol}</span>${labels[sig]}`;
  if ($("#tap").innerHTML !== caption) $("#tap").innerHTML = caption;
  $("#guide").textContent =
    sig === "gift"
      ? t.won
        ? "ปลดล็อกแล้ว +30 ม."
        : `ของขวัญ ${t.gift} / ${10 * (t.baseCount ?? t.count)} ครั้ง`
      : s.me.penalty
        ? "กดตอนแดง ติดน้ำแข็งรอบถัดไป 2 วิ"
        : cue(s, sig);
  const limitLabel = " • สูงสุด " + TAP_LIMIT + " ครั้ง/วินาที";
  const rate = ["go", "turbo", "storm", "gift"].includes(sig)
    ? " • " + tapRate(t.baseCount ?? t.count, sig)
    : "";
  $("#personal").textContent = studentDemo
    ? "ลองกด " + s.me.taps + " ครั้ง • ไม่บันทึกคะแนน" + rate + limitLabel
    : "นับแล้ว " + s.me.taps + " ครั้ง" + rate + limitLabel;
}
function celebrate() {
  const rain = document.createElement("div");
  rain.className = "confetti";
  for (let i = 0; i < 72; i++) {
    const item = document.createElement("i");
    item.style.background = colors[i % colors.length];
    item.style.left = ((i * 37) % 99) + "%";
    item.style.setProperty("--delay", (i % 17) * 0.1 + "s");
    rain.append(item);
  }
  main.append(rain);
  setTimeout(() => rain.remove(), 8500);
}
function results(s) {
  const final = s.round === s.roundCount;
  const teams = [...s.teams].sort((a, b) =>
    final ? b.score - a.score || a.rank - b.rank : a.rank - b.rank,
  );
  const winner = teams[0],
    wins = teams.filter(
      (t) => t.rank === winner.rank && (!final || t.score === winner.score),
    );
  main.className = "center";
  main.innerHTML = `<div class="card results ${teams.length > LANES ? "bigResults" : ""}"><div class="badge">${icon("trophy")} ${final ? "CHRISTMAS CHAMPIONS" : "ผลการแข่งขัน • รอบ " + s.round}</div>
 <h2>${wins.length > 3 ? `ชนะร่วมกัน ${wins.length} ทีม` : wins.map((t) => t.name).join(" / ")}</h2>
 <div class="scoreList">
 ${teams.map((t, i) => `<div class="result ${s.me?.team === t.i ? "mine" : ""}" style="--team:${colors[t.i]}"><b>${final ? 1 + teams.filter((x) => x.score > t.score || (x.score === t.score && x.rank < t.rank)).length : t.rank}</b><span>${t.name}</span><small>+${t.earned}</small><strong>${t.score} แต้ม</strong></div>`).join("")}
 </div><p>${final ? "จบการแข่งขัน • Merry Christmas!" : "คะแนนสะสม • รอผู้จัดเริ่มรอบถัดไป"}</p></div>`;
}
function render(s) {
  const theme = String(s.round ? 1 + (s.round - 1) % 3 : 0);
  if (document.body.dataset.round !== theme) document.body.dataset.round = theme;
  if (admin) {
    if (hostOK) adminView(s);
    return;
  }
  const k = [s.phase, s.id, s.round, s.count, s.online, s.capacity, s.mode].join(":");
  if (s.phase === "results") {
    if (k !== view) {
      view = k;
      results(s);
      if (s.round === s.roundCount) celebrate();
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
socket.on("latency", reply => reply(performance.now()));
socket.on("state", (s) => {
  if (!display && !admin && !s.me) return;
  if (
    state?.run !== s.run ||
    s.sequence !== state?.sequence ||
    s.phase !== state?.phase
  )
    buf = [];
  if (s.checking && buf.length) flush();
  state = s;
  scheduleCutoff(s);
  render(s);
  sound.state(s);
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
  sound.state(null);
  $("#status").textContent = "เชื่อมต่อใหม่…";
  $("#status").className = "";
  active = false;
  clearTimeout(stopTimer);
  clearTimeout(rushTimer);
  buf = [];
  hostOK = false;
  if ($("#tap")) $("#tap").disabled = true;
});
socket.on("released", () => {
  sound.state(null);
  localStorage.removeItem("seat");
  home();
  toast("ที่นั่งถูกย้ายหรือผู้จัดเปิดห้องใหม่แล้ว");
});
if(demo){$("#status").textContent="ตัวอย่าง";demoTap=preview(main,studentDemo ? player : null,simpleDemo,sound.state)}
else if (!display) home();
else {
  main.className = "center";
  main.innerHTML = "<h2>กำลังเชื่อมต่อสนาม…</h2>";
}
