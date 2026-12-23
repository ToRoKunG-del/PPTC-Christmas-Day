import { colors, LANES } from "./teams.js";

// Keep rank and distance interpolation independent of network and frame rate.
export function slide(from, to, age, duration = 230) {
  return to + (from - to) * Math.max(0, 1 - Math.max(0, age) / duration) ** 3;
}
export function laneState(old, t, now, animate) {
  const slot = Math.min(t.slot ?? t.i, LANES);
  const snap = !old || !animate;
  const row = old ?? {};
  if (snap || row.slot !== slot) {
    row.from = snap ? slot : slide(row.from, row.slot, now - row.changed);
    row.slot = slot;
    row.changed = now;
  }
  if (snap || row.meters !== t.d) {
    if (t.d > (row.meters ?? 0)) row.lastMove = now;
    row.start =
      snap || t.d < row.meters || t.finish != null ? t.d : position(row, now);
    row.meters = t.d;
    row.sent = now;
  }
  row.t = t;
  return row;
}
export function position(r, now) {
  return (
    r.start +
    (r.meters - r.start) * Math.min(1, Math.max(0, (now - r.sent) / 130))
  );
}

let textures;
function image(url) {
  const img = new Image();
  img.src = url;
  return img;
}
function vector(text) {
  const svg = text.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
  return image("data:image/svg+xml," + encodeURIComponent(svg));
}
export function warmField(art) {
  if (textures) return;
  textures = {
    racers: image("/racers.webp"),
    scene: image("data:image/svg+xml," + encodeURIComponent(art.scene)),
    ice: vector(art.ice),
    gift: vector(art.present),
    fire: vector(art.fire),
  };
  for (const img of Object.values(textures)) img.decode().catch(() => {});
}
function ready(img) {
  return img.complete && img.naturalWidth > 0;
}
function box(c, x, y, w, h, r, color) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}
function text(
  c,
  value,
  x,
  y,
  size,
  color,
  max,
  face = "L, K, KL, sans-serif",
  align = "left",
) {
  c.fillStyle = color;
  c.font = `${size}px ${face}`;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(value, x, y, max);
}
function roadTile(h, scale) {
  const tile = document.createElement("canvas");
  tile.height = Math.max(1, Math.round(h * scale));
  tile.width = tile.height * 6;
  const c = tile.getContext("2d");
  const sky = c.createLinearGradient(0, 0, 0, tile.height);
  sky.addColorStop(0, "#113469");
  sky.addColorStop(0.68, "#64bde4");
  sky.addColorStop(1, "#bcf6ff");
  c.fillStyle = sky;
  c.fillRect(0, 0, tile.width, tile.height);
  if (ready(textures.scene))
    c.drawImage(textures.scene, 0, 0, tile.width, tile.height);
  return tile;
}

function meter() {
  const el = document.querySelector("#frameMeter");
  if (!el) return;
  let last = 0,
    start = 0,
    frames = 0,
    windowStart = 0,
    windowFrames = 0,
    min = Infinity,
    slow = 0,
    worst = 0;
  let visible = true,
    previous = -1,
    changed = 0,
    landed = true,
    changes = 0,
    hits = 0,
    delay = 0;
  return (now, s, leader, y) => {
    if (s.elapsed < 0 || s.phase !== "race") {
      last = 0;
      return;
    }
    if (!start) {
      start = windowStart = now;
      el.textContent = "กำลังวัด FPS";
    }
    if (document.hidden) visible = false;
    if (last) {
      const gap = now - last;
      worst = Math.max(worst, gap);
      if (gap > 50.5) slow++;
    }
    last = now;
    frames++;
    windowFrames++;
    if (leader !== previous) {
      if (previous !== -1) {
        changes++;
        changed = now;
        landed = false;
      }
      previous = leader;
    }
    if (!landed && y < 2) {
      hits++;
      delay = Math.max(delay, now - changed);
      landed = true;
    }
    const dt = now - windowStart;
    if (dt >= 1000) {
      const fps =
        (1000 * (windowFrames - (windowStart === start ? 1 : 0))) / dt;
      min = Math.min(min, fps);
      el.textContent = `${fps.toFixed(1)} FPS · เฉลี่ย ${((1000 * (frames - 1)) / (now - start)).toFixed(1)} · ต่ำสุด 1 วิ ${min.toFixed(1)} · >50ms ${slow} · สูงสุด ${Math.round(worst)}ms · ผู้นำ ${hits}/${changes} ≤${Math.round(delay)}ms · ${((now - start) / 1000).toFixed(1)}s${visible ? "" : " • ซ่อนจอ"}`;
      windowStart = now;
      windowFrames = 0;
    }
  };
}

function paintRow(c, row, y, g, s, now, desc) {
  const { w, h, left, right, road, step, tile, lite, still, scale } = g;
  const t = row.t,
    color = colors[t.i],
    lead = row.slot === 0 && t.d > 0;
  const { sig, status, moving, bonus, finished, iceCount } = desc;
  const running = !still && moving && now - (row.lastMove ?? -1000) < 820;
  const turbo = sig === "turbo",
    storm = sig === "storm";
  const time = running ? now : 0;
  const pct = Math.min(1, (still ? t.d : position(row, now)) / s.target);

  const size = Math.min(1.54 * h, road * 0.35);
  const x = left + (road - size) * pct;
  const iconH = (size * 120) / 192;
  const mid = y + h / 2;
  const radius = Math.min(14, h * 0.23);
  box(c, 0, y, w, h, radius, "#091f41");
  c.fillStyle = color;
  c.fillRect(0, y + radius, 5, h - 2 * radius);
  c.fillStyle = color + "1c";
  c.fillRect(5, y + 2, left - 5, h - 4);
  const side = Math.min(h * 0.58, left * 0.2);
  const numberX = side * 0.65 + 5;
  const nameX = numberX + side * 0.66;
  box(
    c,
    numberX - side / 2,
    mid - side / 2,
    side,
    side,
    side * 0.35,
    lead ? "#ffdc69" : "#27466c",
  );
  text(
    c,
    String(t.rank || "–"),
    numberX,
    mid,
    side * 0.66,
    lead ? "#36230c" : "white",
    side * 0.9,
    "L",
    "center",
  );
  const nameSize = Math.min(h * 0.36, left * 0.103, 34);
  const meta = h > 39 && w > 470;
  const spacing = Math.min(h * 0.18, nameSize * 0.65);
  text(
    c,
    t.name,
    nameX,
    mid - (meta ? spacing : 0),
    Math.max(11, nameSize),
    color,
    left - nameX - 6,
  );
  if (meta)
    text(
      c,
      status,
      nameX,
      mid + spacing,
      Math.min(h * 0.234, left * 0.075, 22),
      bonus || turbo ? "#ffe274" : "#d1edff",
      left - nameX - 7,
      "K, KL",
    );
  const tileW = tile.width / scale;
  let offset = lite
    ? 0
    : (time * (turbo ? 0.44 : storm ? 0.11 : 0.215) + t.i * 37) % tileW;
  // Cropped source rectangles keep the scrolling scenery within the road.
  let start = left;
  while (start < left + road - 0.001) {
    const span = Math.min(tileW - offset, left + road - start);
    c.drawImage(
      tile,
      offset * scale,
      0,
      span * scale,
      tile.height,
      start,
      y,
      span + 0.5,
      h,
    );
    offset = 0;
    start += span;
  }
  if (turbo || storm || sig === "red" || sig === "warn") {
    c.fillStyle = turbo ? "#ff8a2544" : storm ? "#deffff66" : "#fa314e55";
    c.fillRect(left, y, road, h);
  }
  const flag = Math.min(h * 0.1, road * 0.025);
  const finish = left + road - size * 0.09 - flag;
  for (let j = 0; j < 8; j++) {
    c.fillStyle = j % 2 ? "#112343" : "#fff";
    c.fillRect(finish, y + h * 0.07 + j * flag, flag, flag + 0.5);
    c.fillStyle = j % 2 ? "#fff" : "#112343";
    c.fillRect(finish + flag, y + h * 0.07 + j * flag, flag, flag + 0.5);
  }
  const band = Math.max(3, h * 0.07);
  c.fillStyle = "#11294a88";
  c.fillRect(left, y + h - band, road, band);
  c.fillStyle = color;
  c.fillRect(left, y + h - band, road * pct, band);
  if (!lite && running) {
    c.fillStyle = "#fff";
    for (let j = 0; j < (storm ? 24 : 7); j++) {
      const p = (time / 460 + j * 0.31) % 1;
      const px = storm ? left + (1 - p) * road : x + size * (0.15 - p * 0.48);
      if (px > left + 2)
        c.fillRect(
          px,
          y +
            h *
              (storm
                ? (j * 0.87 + p * 0.2) % 1
                : 0.84 - p * (0.09 + j * 0.032)),
          storm ? 6 : 3,
          2.5,
        );
    }
  }
  if (turbo && ready(textures.fire)) {
    const len = Math.min(
      x - left + size * 0.1,
      size * (0.89 + Math.sin(time * 0.05) * 0.08),
    );
    c.drawImage(
      textures.fire,
      x + size * 0.1 - len,
      mid + 0.02 * h,
      len,
      h * 0.33,
    );
  }
  c.fillStyle = "#142d6055";
  c.beginPath();
  c.ellipse(
    x + size * 0.51,
    y + h * 0.87,
    size * 0.42,
    h * 0.046,
    0,
    0,
    2 * Math.PI,
  );
  c.fill();
  if (ready(textures.racers)) {
    const frame = running
      ? Math.floor(((time / (turbo ? 350 : 580)) * 20 + t.i * 3) % 20)
      : 20;
    c.drawImage(
      textures.racers,
      frame * 192,
      t.i * 120,
      192,
      120,
      x,
      mid - iconH / 2,
      size,
      iconH,
    );
  } else {
    box(c, x + size * 0.1, mid - h * 0.14, size * 0.72, h * 0.34, 5, color);
  }
  if (iceCount && !finished && ready(textures.ice)) {
    c.drawImage(textures.ice, x, mid - iconH / 2, size, iconH);
  }
  if (((sig === "gift" && !t.won) || bonus) && ready(textures.gift)) {
    const sz = Math.min(h * 0.55, road * 0.17);
    const px = x + size + sz < left + road ? x + size : x - sz;
    c.drawImage(
      textures.gift,
      px,
      mid - sz * 0.53 + Math.sin(time * 0.009) * sz * 0.09,
      sz,
      sz,
    );
    if (bonus && !lite) {
      c.fillStyle = "#ffde58";
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI * 0.25 + time * 0.005;
        c.fillRect(
          px + sz * (0.5 + 0.62 * Math.cos(a)),
          mid + 0.62 * sz * Math.sin(a),
          4,
          4,
        );
      }
    }
  }
  const cx = w - right * 0.5;
  text(
    c,
    Math.floor(t.d) + " ม.",
    cx,
    mid - (meta ? spacing : 0),
    Math.min(right * 0.23, h * 0.37, 34),
    "#fff",
    right * 0.92,
    "L, K",
    "center",
  );
  if (meta)
    text(
      c,
      finished
        ? (t.finish / 1000).toFixed(1) + " วิ"
        : Math.floor((100 * t.d) / s.target) + "%  /  " + s.target + " ม.",
      cx,
      mid + spacing,
      Math.min(right * 0.124, h * 0.21, 21),
      "#bcdeff",
      right * 0.91,
      "L, K",
      "center",
    );
  c.beginPath();
  c.roundRect(1.1, y + 1.1, w - 2.2, h - 2.2, radius);
  c.strokeStyle = lead ? "#ffdf78" : "#90cdfa55";
  c.lineWidth = lead ? 2.2 : 1;
  c.stroke();
}

const fields = new WeakMap();
export function updateField(root, s, describe) {
  let field = fields.get(root);
  if (!field || field.run !== s.run) {
    field = createField(root, s.run);
    fields.set(root, field);
  }
  field.update(s, describe);
}
function createField(root, run) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("role", "img");
  root.classList.add("board");
  root.replaceChildren(canvas);
  const ctx = canvas.getContext("2d");
  const rows = [],
    sample = meter();
  let state,
    stateRows,
    visible = [],
    geometry,
    request = 0,
    lastFrame = 0;
  const observer = new ResizeObserver(() => {
    if (!canvas.isConnected) {
      observer.disconnect();
      return;
    }
    geometry = null;
    wake();
  });
  observer.observe(root);
  function wake() {
    if (!request) request = requestAnimationFrame(draw);
  }
  function resize(lite) {
    const w = root.clientWidth,
      hAll = root.clientHeight,
      n = Math.min(state.teams.length, LANES);
    if (w < 64 || hAll < 32) return;
    const gap = Math.min(9, Math.max(4, hAll * 0.012)),
      step = (hAll + gap) / n,
      h = step - gap;
    const scale = Math.min(
      devicePixelRatio,
      lite ? 1 : 1.35,
      (lite ? 1220 : 1920) / w,
    );
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(hAll * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const left = Math.min(310, Math.max(Math.min(114, w * 0.32), w * 0.175)),
      right = Math.min(190, Math.max(Math.min(65, w * 0.18), w * 0.102));
    geometry = {
      w,
      hAll,
      h,
      left,
      right,
      step,
      road: w - left - right,
      scale,
      lite,
      tile: roadTile(h, scale),
      loaded: ready(textures.scene),
    };
  }
  function draw() {
    request = 0;
    lastFrame = performance.now();
    paint(lastFrame, false);
  }
  function paint(now, fallback) {
    if (!canvas.isConnected) {
      observer.disconnect();
      return;
    }
    const lite = document.body.classList.contains("economy");
    const still =
      fallback ||
      state.phase !== "race" ||
      document.body.classList.contains("staticRace");
    if (
      !geometry ||
      geometry.lite !== lite ||
      (!geometry.loaded && ready(textures.scene))
    )
      resize(lite);
    if (!geometry) return;
    geometry.still = still;
    ctx.clearRect(0, 0, geometry.w, geometry.hAll);
    let leaderY = 0;
    for (let i = visible.length - 1; i >= 0; i--) {
      const r = visible[i];
      if (r.slot === LANES && (still || now - r.changed >= 230)) continue;
      const lane = still ? r.slot : slide(r.from, r.slot, now - r.changed);
      const y = lane * geometry.step;
      if (r.slot === 0) leaderY = y;
      paintRow(ctx, r, y, geometry, state, now, r.desc);
    }
    if (!still) {
      sample?.(now, state, visible[0].t.i, leaderY);
      wake();
    }
  }
  return {
    run,
    update(s, describe) {
      state = s;
      const now = performance.now();
      const animate =
        s.phase === "race" && !document.body.classList.contains("staticRace");
      if (!stateRows) {
        stateRows = Math.min(LANES, s.teams.length);
        root.style.setProperty("--rows", stateRows);
      }
      visible = [];
      for (const t of s.teams) {
        const r = (rows[t.i] = laneState(rows[t.i], t, now, animate));
        if (
          r.slot < LANES ||
          (animate && now - r.changed < 230 && r.from < LANES)
        ) {
          r.desc = describe(t, s);
          visible.push(r);
        }
      }
      visible.sort((a, b) => a.slot - b.slot);
      const names = visible
        .filter((r) => r.slot < LANES)
        .map(
          ({ t, desc }) =>
            `อันดับ ${t.rank} ${t.name} ${Math.floor(t.d)} ม. ${desc.status}`,
        )
        .join(" • ");
      if (canvas.getAttribute("aria-label") !== names)
        canvas.setAttribute("aria-label", names);
      // Some projectors and background windows throttle animation callbacks.
      // Show current values on the network tick in that case. These emergency
      // paints are deliberately excluded from the refresh-rate measurement.
      if (request && now - lastFrame > 80 && lastFrame && !document.hidden)
        paint(now, true);
      wake();
    },
  };
}
