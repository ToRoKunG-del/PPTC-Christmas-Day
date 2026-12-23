import { deer, colors } from "./art.js";
import { names, ranks, LANES, TEAM_SIZE } from "./teams.js";
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const pine = (x, h) => `<g transform="translate(${x} 74) scale(${h / 50})">
 <path fill="#20557b" d="M0-50L-11-28H-7L-17-14H-12L-22 0H22L12-14H17L7-28H11Z"/>
 <path fill="#e0fbff" d="M0-50L11-28L2-31L-10-27ZM-7-27L-17-14L-5-18L3-15L12-17L18-13L5-23L2-21ZM-13-12L-22 0L-9-6L-3-4L7-7L20-1L10-11L1-8L-6-10Z"/></g>`;
const scene = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="100" viewBox="0 0 600 100">
  <path d="M0 58L88 12L190 60L257 31L310 51L417 8L533 62L580 48L600 58V88H0Z" fill="#aadff3" opacity=".42"/>
  <path d="M31 42L88 12L139 36L99 26L93 32L78 24ZM357 32L417 8L473 34L434 22L417 28L410 19Z" fill="#e1f8ff" opacity=".7"/>
  <path d="M0 59Q60 40 157 55T300 58T454 55T600 59V88H0Z" fill="#548fba"/>
  ${repeat(30, (i) => `<path fill="#3673a0" d="M${i * 20} 73l9 -${18 + ((i * i * 17) % 21)} 11 ${18 + ((i * i * 17) % 21)}Z"/>`)}
  <g transform="translate(314,71)"><path fill="#874751" d="M-16 0v-19L0-31l16 12V0Z"/><path fill="#593459" d="M0-31H26L43-18V0H16V-18Z"/>
   <path d="M-20-17L0-33H26L46-17M0-33L20-17H46" stroke="#fff" fill="none" stroke-width="5" stroke-linejoin="round"/>
   <path fill="#ffe48a" d="M-11-15h7v8h-7zm15 0h7v8H4zm19 2h6v7h-6zm10 0h6v7h-6Z"/></g>
  ${[
    [20, 31],
    [68, 42],
    [90, 27],
    [227, 45],
    [239, 24],
    [286, 34],
    [369, 37],
    [392, 26],
    [503, 25],
    [528, 48],
    [566, 34],
  ]
    .map(([x, h]) => pine(x, h))
    .join("")}
  <path fill="#f2fcff" d="M0 70Q45 64 110 72T258 68T396 70T525 72T600 70V100H0Z"/>
  <path fill="#b5e2ff" d="M0 84Q80 74 165 80T333 82T477 81T600 84V100H0Z"/>
  <path d="M14 88H88M100 84H128M210 92H319M398 87H452M555 92H582" stroke="#eaffff" stroke-width="3" stroke-linecap="round"/>
  ${repeat(44, (i) => `<circle cx="${(i * 239) % 600}" cy="${(i * i * 7) % 64}" r="${0.55 + (i % 3) * 0.44}" fill="white"/>`)}
</svg>`;
const hills = 'url("data:image/svg+xml,' + encodeURIComponent(scene) + '")';
const ice = `<svg class="crystal" viewBox="0 0 700 420" aria-hidden="true">
 <path fill="#70dcff" fill-opacity=".36" stroke="#c4ffff" stroke-width="10" d="M12 390L42 193 158 124 305 158 380 58 575 12 690 91 686 344 613 393 185 411Z"/>
 <path fill="#d9ffff" fill-opacity=".55" d="M42 193L158 124 305 158 77 213 13 387ZM380 58L575 12 690 91 478 65 305 158Z"/>
 <path fill="#429ef9" fill-opacity=".78" stroke="#96ffff" stroke-width="7" d="M12 390L33 247 114 352 184 256 295 382 387 308 438 363 529 283 551 360 685 215 650 390Z"/>
 <path fill="#ccffff" opacity=".85" d="M13 390L34 245 82 387ZM116 387L184 256 174 387ZM375 388L387 308 437 363ZM481 386L529 283 534 383ZM606 385L685 215 650 390Z"/>
 <path d="M84 218l45-13-8 60 44 24M629 45l-65 41 18 52-62 25" stroke="white" stroke-width="9" fill="none"/>
 </svg>`;
const present = `<svg class="airGift" viewBox="0 0 68 72" aria-hidden="true"><g stroke="#692445" stroke-width="3" stroke-linejoin="round">
 <path d="M35 27Q4 25 10 11T35 24Q58-8 60 12T35 27" fill="#ffda39"/>
 <rect x="7" y="26" width="54" height="40" rx="4" fill="#e82a59"/>
 <rect x="3" y="21" width="62" height="16" rx="4" fill="#ff6653"/>
 <path d="M27 21h14v45H27Z" fill="#ffe553"/></g></svg>`;
const fire = `<svg class="boost" viewBox="0 0 300 90" aria-hidden="true">
  <path fill="#ff6a17" d="M299 10L173 12 222 24 0 34 134 58 93 70 289 83Z"/>
  <path fill="#ffcb31" d="M292 20L106 34 164 44 79 50 296 73Z"/>
  <path fill="#fffad0" d="M289 30L161 36 235 42 142 51 292 62Z"/></svg>`;
function lane(t) {
  return `<div class="heat" data-team="${t.i}" style="--team:${colors[t.i]};--offset:${-t.i * 0.087}s">
 <div class="plate"><b class="place"></b><div><strong>${t.name}</strong><span class="effect"></span></div></div>
 <div class="snowRoad">
   <div class="hills"></div><div class="wind"></div><div class="ruler"></div><div class="finishPole"></div>
   <div class="distanceBand"></div>
   <div class="travel"><div class="sleigh">
     <div class="skiShadow"></div>${fire}
     <div class="powder">${repeat(7, (j) => `<i style="--j:${j};--dy:${-10 - j * 8}%"></i>`)}</div>
     ${deer(t.i, true)}${ice}${present}
     <div class="sparkles">${repeat(10, (j) => `<i style="--angle:${j * 36}deg;--lag:${(j % 3) * 0.1}s"></i>`)}</div>
     <div class="prize">+30 ม.</div>
   </div></div>
 </div>
 <div class="odometer"><strong></strong><span></span></div></div>`;
}
const labels = {
  go: "กำลังแข่ง",
  ready: "เตรียมตัว",
  warn: "เตรียมหยุด",
  red: "หยุดกด",
  turbo: "เทอร์โบ ×2",
  storm: "พายุ ×½",
  gift: "เก็บของขวัญ",
  paused: "พักการแข่งขัน",
  finish: "เข้าเส้นชัย",
  bonus: "โบนัส +30 ม.",
};

// Sample the slide on both animation frames and server updates. A delayed
// frame must never leave a team stranded in its previous lane.
function slideLane(row, slot, now, animate) {
  if (row.slotIndex === slot && !row.slideFrame) return;
  if (row.slideFrame) cancelAnimationFrame(row.slideFrame);
  if (row.slotIndex !== slot) {
    row.slideFrom = row.laneY ?? slot;
    row.slideStart = now;
    row.slotIndex = slot;
    row.style.zIndex = LANES - slot;
    row.classList.toggle("offTrack", slot === LANES);
    if (slot !== 0) row.classList.remove("leader");
    row.setAttribute("aria-hidden", String(slot === LANES));
  }
  function draw() {
    const p = animate && row.slideFrom !== slot
      ? Math.min(1, (performance.now() - row.slideStart) / 260)
      : 1;
    const y = slot + (row.slideFrom - slot) * (1 - p) ** 3;
    row.laneY = y;
    row.style.transform = `translateY(calc(${y} * (100% + var(--lane-gap))))`;
    row.style.visibility = p === 1 && slot === LANES ? "hidden" : "visible";
    row.slideFrame = p < 1 && row.isConnected ? requestAnimationFrame(draw) : 0;
  }
  draw();
}

export function updateTrack(root, s) {
  if (!root || !s.target) return;
  // Students receive the same snapshot as the projector, with their own seat.
  const teams = s.me ? [s.teams[s.me.team]] : s.teams;
  const key = s.run + ":" + (s.me?.team ?? "all");
  if (root.dataset.run !== key) {
    root.dataset.run = key;
    root.style.setProperty("--hills", hills);
    root.classList.toggle("standings", !s.me);
    root.style.setProperty("--rows", Math.min(LANES, teams.length));
    root.innerHTML = teams.map(lane).join("");
  }
  root.classList.toggle("stopped", s.phase === "paused");
  const now = performance.now();
  const animate = s.phase === "race" && !document.body.classList.contains("staticRace");
  for (const [index, t] of teams.entries()) {
    const row = root.children[index];
    // A team's DOM and SVG remain mounted even when it drops below the cut.
    // Slot is unique even when multiple teams share a rank.
    const slot = s.me ? 0 : Math.min(t.slot ?? index, LANES);
    if (!s.me) slideLane(row, slot, now, animate);
    if (slot === LANES) continue;
    if (slot === 0 && !s.me) row.classList.toggle("leader", t.d > 0);
    const iceCount = t.ice || 0,
      allIce = iceCount > 0 && iceCount === t.count;
    const bonus =
      t.bonusAt != null &&
      s.elapsed >= t.bonusAt &&
      s.elapsed - t.bonusAt < 1950;
    const finished = t.finish != null;
    const sig = finished
      ? "finish"
      : s.phase === "paused"
        ? "paused"
        : bonus
          ? "bonus"
          : s.signal;
    const moving =
      !finished &&
      s.phase === "race" &&
      !allIce &&
      !["red", "warn", "ready"].includes(s.signal) &&
      t.count > 0;
    if (t.d > Number(row.dataset.distance || 0)) row.lastMove = s.elapsed;
    if (t.d !== Number(row.dataset.distance)) {
      row.classList.toggle("early", t.d / s.target < 0.3);
      row.classList.toggle("late", t.d / s.target > 0.72);
      row.style.setProperty(
        "--progress",
        Math.min(t.d / s.target, 1) * 100 + "%",
      );
      row.dataset.distance = t.d;
    }
    const running = moving && s.elapsed - (row.lastMove ?? -10000) < 820;
    row.classList.toggle("moving", running);
    row.classList.toggle("iced", iceCount > 0 && !finished);
    row.classList.toggle("solid", allIce && !finished);
    row.classList.toggle("paid", bonus);
    row.classList.toggle("claimed", !!t.won);
    if (row.dataset.fx !== sig) row.dataset.fx = sig;
    const status =
      iceCount && !finished
        ? "❄ ติดน้ำแข็ง " + iceCount + " คน"
        : sig === "gift"
          ? t.won
            ? "รับโบนัสแล้ว"
            : `ของขวัญ ${t.gift}/${t.count * 10}`
          : labels[sig];
    const write = (selector, value) => {
      const el = row.querySelector(selector);
      if (el.textContent !== value) el.textContent = value;
    };
    write(".place", "#" + (t.rank || "–"));
    write(".effect", t.count ? status : "ไม่มีผู้เล่น");
    write(".odometer strong", Math.floor(t.d) + " ม.");
    write(
      ".odometer span",
      finished ? (t.finish / 1000).toFixed(1) + " วิ" : "/ " + s.target + " ม.",
    );
  }
}

// Isolated preview, no connection to a live room or score writes.
export function preview(main, showPlayer, simple = false, onSound) {
  if (!showPlayer && new URLSearchParams(location.search).get("teams") === "16")
    return previewStandings(main, onSound);
  const states = ["go", "red", "turbo", "gift", "bonus", "storm"];
  const s = {
    run: "demo",
    mode: simple ? "normal" : "realistic",
    phase: "race",
    target: 800,
    elapsed: 0,
    teams: names.slice(0, 2).map((name, i) => ({
      name,
      i,
      rank: i + 1,
      d: simple ? 0 : 310 - 130 * i,
      count: 1,
      gift: 0,
    })),
  };
  if (showPlayer) {
    Object.assign(s, {
      id: "sample",
      round: 1,
      limit: 120000,
      me: { team: 0, name: "นักแข่งตัวอย่าง", taps: 0, frozen: 0 },
    });
  } else {
    main.className = "demo";
    main.innerHTML = `<section class="card"><div class="badge">REINDEER RACE</div><h2>ตัวอย่างสนามแข่ง</h2>
 <div class="controls">${states.map((a) => `<button data-demo="${a}">${a === "red" ? "ติดน้ำแข็ง" : labels[a]}</button>`).join("")}</div>
 <div class="arena"></div><p>สนามจำลอง • ไม่มีผลต่อคะแนนในห้องจริง</p>
 <button class="soundTour"><i data-i="volume-2"></i> ลองฟังเพลงและเสียงประกาศ</button>
 <div class="demoLinks"><a class="tryStudent" href="/preview?player=1&amp;mode=normal">ลองโหมดปกติ →</a>
 <a class="tryStudent" href="/preview?teams=16">ดูการแซง 16 ทีม →</a>
 <a class="tryStudent" href="/preview?player=1">ลองโหมดสมจริง →</a></div></section>`;
  }
  let mode = "go",
    start = performance.now(),
    last = start;
  const buttons = main.querySelectorAll("[data-demo]");
  const tour = main.querySelector(".soundTour");
  if (tour) tour.onclick = () => document.querySelector("#mixButton").click();
  function show(next) {
    mode = next;
    start = performance.now();
    if (s.me) s.me.frozen = next === "red" ? s.elapsed + 3200 : 0;
    buttons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.demo === next)),
    );
    for (const t of s.teams) {
      t.bonusAt = next === "bonus" ? s.elapsed : null;
      t.won = next === "bonus";
      if (next === "bonus") t.d += 30;
    }
  }
  buttons.forEach((b) => (b.onclick = () => show(b.dataset.demo)));
  show("go");
  setInterval(() => {
    const now = performance.now(),
      dt = Math.min(250, now - last);
    last = now;
    s.elapsed += dt;
    const lead = s.teams[0];
    if (showPlayer && (lead.finish != null || s.elapsed >= s.limit)) {
      if (lead.finish != null && s.elapsed - lead.finish < 2300) return;
      lead.finish = null;
      s.me.taps = 0;
      s.teams.forEach((t) => (t.d = 0));
      s.limit = s.elapsed + 120000;
      show("go");
    }
    if (
      !simple &&
      now - start > (mode === "bonus" ? 2050 : mode === "red" ? 3200 : 4500)
    )
      show(states[(states.indexOf(mode) + 1) % states.length]);
    s.signal = mode === "red" || mode === "bonus" ? "go" : mode;
    for (const t of s.teams) {
      t.ice = mode === "red" && t.i === 0 ? 1 : 0;
      t.gift = Math.min(9, Math.floor((now - start) / 460));
      if (!t.ice && !(simple && t === lead))
        t.d +=
          dt *
          (t.i ? 0.014 : 0.018) *
          (mode === "turbo" ? 2 : mode === "storm" ? 0.5 : 1);
    }
    if (showPlayer && lead.d >= s.target) {
      lead.d = s.target;
      lead.finish = s.elapsed;
    } else if (!showPlayer && s.teams.some((t) => t.d >= s.target)) {
      s.teams.forEach((t) => (t.d = 170 - 75 * t.i));
    }
    ranks(s.teams);
    if (showPlayer) {
      showPlayer(s);
    } else updateTrack(main.querySelector(".arena"), s);
    onSound?.(s);
  }, 100);
  return () => {
    const t = s.teams[0];
    if (!s.me || t.ice) return;
    s.me.taps++;
    t.d += mode === "turbo" ? 10 : mode === "storm" ? 2.5 : 5;
  };
}

// A self-contained exhibition with a rotating lead and challengers crossing
// the eighth-place cut. It never connects to the live room.
function previewStandings(main, onSound) {
  main.className = "course exhibition";
  main.innerHTML = `<div class="racebar"><div><i data-i="flag"></i> สนามจำลอง · 800 ม.</div>
    <div class="topLabel">${LANES} ทีมแรก จาก ${names.length} ทีม</div>
    <a href="/preview">กลับหน้าตัวอย่าง</a></div>
    <div class="arena" aria-label="อันดับสด"></div>
    <div class="bottom"><div>80 คน · ทีมละ ${TEAM_SIZE} คน</div><span>จัดอันดับตามระยะทาง</span><strong>ตัวอย่าง</strong></div>`;
  const root = main.querySelector(".arena");
  const s = {
    run: "showcase",
    phase: "race",
    target: 800,
    elapsed: 0,
    signal: "go",
    teams: names.map((name, i) => ({ i, name, count: TEAM_SIZE, d: 0 })),
  };
  let last = performance.now();
  function draw() {
    const now = performance.now();
    s.elapsed += Math.min(250, now - last);
    last = now;
    const time = s.elapsed / 1000;
    for (const t of s.teams) {
      const angle = (t.i * 7 * Math.PI) / 8;
      t.d =
        150 +
        18 * time +
        52 * Math.cos(time * 0.27 + angle) +
        11 * Math.sin(0.31 * time + t.i * 1.1);
    }
    ranks(s.teams);
    updateTrack(root, s);
    onSound?.(s);
    if (s.teams.some((t) => t.d >= 799)) s.elapsed = 0;
  }
  draw();
  setInterval(draw, 100);
}
