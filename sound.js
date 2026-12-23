// English cue offsets and lengths at 22,050 Hz in announcer.wav.
const clips = {
  ready: [0, 10054],
  three: [10954, 13345],
  two: [25199, 9719],
  one: [35818, 14031],
  go: [50749, 8427],
  warn: [60076, 14803],
  stop: [75779, 18020],
  freeze: [94699, 18630],
  turbo: [114229, 11651],
  gift: [126780, 20974],
  bonus: [148654, 14237],
  storm: [163791, 21579],
  finish: [186270, 15542],
  win: [202712, 30903],
  time: [234515, 15919],
  resume: [251334, 13284],
  last: [265518, 26386],
  welcome: [292804, 31631],
  pause: [325335, 14006],
};

// Instruments for the four original music cues and the race effects.
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
function instruments(ctx, out, noise) {
  function tone(
    at,
    pitch,
    duration,
    level,
    type = "sine",
    end = pitch,
    attack = 0.006,
  ) {
    const node = ctx.createOscillator(),
      env = ctx.createGain();
    node.type = type;
    node.frequency.setValueAtTime(pitch, at);
    node.frequency.exponentialRampToValueAtTime(end, at + duration);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    node.connect(env).connect(out);
    node.start(at);
    node.stop(at + duration + 0.01);
  }
  function air(
    at,
    duration,
    level,
    frequency,
    end = frequency,
    q = 0.8,
    attack = 0.008,
  ) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      env = ctx.createGain();
    src.buffer = noise;
    src.loop = true;
    filter.type = "bandpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, at);
    filter.frequency.exponentialRampToValueAtTime(end, at + duration);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    src.connect(filter).connect(env).connect(out);
    src.start(at, Math.random() * 0.7);
    src.stop(at + duration);
  }
  function bell(at, n, level = 0.12, d = 0.75) {
    const f = hz(n);
    tone(at, f, d, level);
    tone(at, f * 2.006, d * 0.75, level * 0.42);
    tone(at, f * 3.01, d * 0.36, level * 0.16);
    tone(at, f * 4.17, d * 0.19, level * 0.09);
  }
  function jingle(at, level) {
    air(at, 0.17, level, 6900, 4900, 1.6);
    for (const f of [3380, 4420, 5250, 6375]) tone(at, f, 0.18, level * 0.16);
  }
  return { tone, air, bell, jingle };
}
function whiteNoise(ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const a = b.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  return b;
}

// Render once off the main audio thread. Buffer loops stay on the audio clock
// even when the projector tab's JS timers are throttled.
export async function compose(part) {
  const calm = part === "lobby",
    win = part === "victory",
    fast = part === "sprint";
  const beat = 60 / (calm ? 98 : fast ? 168 : win ? 124 : 136);
  const bars = win ? 4 : fast ? 8 : 16;
  const length = bars * 4 * beat;
  const rate = 24000;
  const ctx = new OfflineAudioContext(
    1,
    Math.ceil((length + 1.8) * rate),
    rate,
  );
  const { tone, bell, jingle, air } = instruments(
    ctx,
    ctx.destination,
    whiteNoise(ctx),
  );
  // Each row holds a bass root, three harmony notes, and an eighth-note melody.
  const chords = [
    [48, 60, 64, 67],
    [43, 59, 62, 67],
    [45, 60, 64, 69],
    [41, 60, 65, 69],
    [50, 62, 65, 69],
    [40, 59, 64, 67],
    [43, 59, 62, 65],
    [48, 60, 64, 67],
  ];
  const carol = [
    [76, 79, 84, 0, 83, 0, 79, 0],
    [74, 0, 79, 0, 77, 76, 74, 0],
    [72, 76, 81, 0, 84, 0, 81, 79],
    [77, 0, 76, 0, 72, 0, 0, 0],
    [74, 77, 81, 0, 84, 0, 81, 0],
    [83, 0, 79, 0, 76, 0, 74, 76],
    [77, 76, 74, 0, 71, 74, 79, 0],
    [76, 0, 72, 0, 0, 0, 67, 0],
  ];
  const dash = [
    [72, 0, 76, 79, 84, 0, 79, 76],
    [74, 79, 83, 0, 86, 83, 79, 0],
    [81, 0, 81, 84, 88, 84, 81, 79],
    [77, 81, 84, 0, 81, 0, 79, 77],
    [74, 77, 81, 84, 86, 0, 81, 77],
    [76, 79, 83, 86, 88, 0, 83, 79],
    [77, 0, 74, 77, 79, 83, 86, 0],
    [84, 0, 79, 76, 72, 0, 67, 71],
  ];
  const fanfare = [
    [72, 76, 79, 84, 0, 79, 84, 0],
    [86, 0, 83, 79, 74, 0, 79, 0],
    [81, 84, 88, 0, 86, 84, 81, 0],
    [84, 0, 79, 0, 84, 0, 0, 0],
  ];
  for (let bar = 0; bar < bars; bar++) {
    const index = win ? [0, 1, 2, 7][bar] : bar % 8;
    const [bass, ...chord] = chords[index];
    const melody = win ? fanfare[bar] : (calm ? carol : dash)[index];
    for (let step = 0; step < 8; step++) {
      const t = (bar * 4 + step * 0.5) * beat;
      const n = melody[step];
      if (n) {
        bell(t, n, calm ? 0.105 : 0.125, calm ? 1.25 : 0.64);
        if (!calm) tone(t, hz(n - 12), beat * 0.88, 0.105, "triangle");
        if (bar >= 8 || win) bell(t + beat * 0.76, n - 12, 0.032, 0.63);
      }
      if (step % 4 === 0) {
        tone(
          t,
          hz(bass + (step === 4 && !win ? 7 : 0)),
          beat * 2,
          0.21,
          "triangle",
        );
        if (!calm) tone(t, 148, 0.24, 0.29, "sine", 41);
      }
      if (calm) {
        if (step % 2 === 0)
          tone(
            t,
            hz(chord[[0, 1, 2, 1][step / 2]]),
            beat * 1.88,
            0.084,
            "triangle",
            undefined,
            0.04,
          );
      } else if (step % 4 === 2) {
        chord.forEach((m) => tone(t, hz(m), beat * 0.93, 0.074, "triangle"));
        air(t, 0.21, 0.145, 2400, 1400);
        tone(t, 225, 0.14, 0.075, "sine", 135);
      } else if (step % 2 === 1) {
        tone(t, hz(bass + 12), beat * 0.48, 0.085, "triangle");
        if (fast || bar >= 8) bell(t, chord[bar % 3] + 12, 0.047, 0.27);
      }
      if (step % (calm ? 4 : 2) === 0) jingle(t + 0.009, calm ? 0.043 : 0.073);
      if (!calm && step % 2 === 1) air(t, 0.095, 0.067, 7500, 5500);
    }
  }
  const rendered = await ctx.startRendering();
  const cut = Math.round(rate * length),
    data = rendered.getChannelData(0);
  // Wrap the previous bar's ringing tails into the downbeat for seamless loops.
  for (let i = cut; i < data.length; i++) data[i - cut] += data[i];
  return { buffer: rendered, seconds: cut / rate };
}
export function playEffect(fx, name, at) {
  const { tone, air, bell, jingle } = fx;
  const chime = (notes, step, volume = 0.145) =>
    notes.forEach((n, i) => bell(at + i * step, n, volume));
  switch (name) {
    case "tap":
      tone(at, 430, 0.085, 0.135, "sine", 880);
      tone(at, 1050, 0.055, 0.04);
      break;
    case "tick":
      tone(at, 695, 0.18, 0.13);
      break;
    case "go":
      chime([72, 79, 84], 0.068);
      break;
    case "warn":
      tone(at, 880, 0.16, 0.14, "triangle");
      tone(at + 0.22, 880, 0.16, 0.14, "triangle");
      break;
    case "stop":
      tone(at, 310, 0.42, 0.21, "triangle", 120);
      tone(at, 318, 0.36, 0.124, "triangle", 128);
      break;
    case "freeze":
      air(at, 0.49, 0.32, 7100, 2800);
      chime([96, 91, 88, 81], 0.045, 0.095);
      break;
    case "thaw":
      air(at, 0.27, 0.26, 3700, 840);
      for (let i = 0; i < 11; i++)
        tone(
          at + i * 0.026,
          1700 + Math.random() * 2300,
          0.19,
          0.055,
          "sine",
          620 + i * 125,
        );
      break;
    case "turbo":
      air(at, 1.15, 0.36, 360, 7200, 1.2, 0.26);
      tone(at, 99, 0.96, 0.155, "triangle", 750, 0.14);
      tone(at + 0.08, 154, 0.83, 0.09, "triangle", 990, 0.11);
      break;
    case "gift":
      chime([76, 79, 83, 88], 0.1);
      break;
    case "bonus":
      chime([79, 84, 88, 91, 96], 0.073);
      jingle(at + 0.3, 0.12);
      break;
    case "storm":
      air(at, 2.2, 0.31, 390, 2750, 2, 0.45);
      air(at + 0.35, 1.93, 0.23, 1520, 420, 4, 0.23);
      break;
    case "finish":
      chime([72, 76, 79, 84], 0.095);
      break;
    case "victory":
      chime([72, 76, 79, 84, 88, 91], 0.11);
      // Overlapping handclaps, rising crowd vowels and a whistle.
      for (let i = 0; i < 84; i++) {
        const t = at + 0.14 + Math.random() * 2.15;
        air(
          t,
          0.085 + Math.random() * 0.075,
          0.04 + Math.random() * 0.123,
          850 + Math.random() * 1800,
          700,
          1.6,
          0.002,
        );
        air(t + 0.012, 0.064, 0.052, 4800, 1500);
      }
      for (const f of [440, 565, 770, 970, 1290])
        air(at, 3, 0.24, f, f * 1.45, 6, 0.52);
      tone(at + 0.27, 1150, 1.22, 0.038, "sine", 2060, 0.28);
      break;
    case "hoof":
      for (const d of [0, 0.095, 0.235]) {
        const f = d === 0 ? 242 : 185;
        tone(at + d, f, 0.105, 0.104, "triangle", 79);
        air(at + d, 0.085, 0.082, 1290, 360);
      }
      jingle(at + 0.04, 0.06);
      break;
    case "last":
      chime([86, 86, 91], 0.14, 0.106);
      break;
    case "pause":
      chime([76, 72], 0.085, 0.08);
      break;
  }
}

// Keep independent snapshots: preview mutates its scene and online frames are
// repeated even when no event occurred. Students hear only their own team.
export function soundFrame(s) {
  const teams = s.me ? [s.teams[s.me.team]] : s.teams || [];
  const race = s.phase === "race";
  const active = race && s.elapsed >= 0;
  const countdown = race && s.elapsed < 0 ? Math.ceil(-s.elapsed / 1000) : 0;
  const frozen =
    active &&
    (s.me
      ? s.me.penalty || s.me.frozen > s.elapsed
      : teams.some((t) => t.ice > 0));
  const ids = (choose) =>
    teams
      .filter(choose)
      .map((t) => t.i)
      .join(",");
  const left = (s.limit ?? Infinity) - s.elapsed;
  const sprint = active && left > 0 && left <= 10000;
  const done = !!s.me && teams[0].finish != null;
  return {
    run: s.run,
    phase: s.phase,
    signal: s.signal,
    countdown,
    active,
    sprint,
    done,
    frozen: !!frozen,
    personal: !!s.me,
    bonus: ids(
      (t) =>
        t.bonusAt != null &&
        s.elapsed >= t.bonusAt &&
        s.elapsed - t.bonusAt < 1950,
    ),
    finish: ids((t) => t.finish != null),
    timeUp: left <= 0,
    distance: teams.reduce((total, t) => total + t.d, 0),
    music:
      s.phase === "lobby" || s.phase === "empty"
        ? "lobby"
        : s.phase === "results"
          ? "victory"
          : active && !done
            ? sprint
              ? "sprint"
              : "race"
            : null,
  };
}
export function changes(old, f) {
  const fx = [];
  let call, extra;
  const newRound = !old || old.run !== f.run;
  if (f.phase === "paused") {
    if (old?.phase !== "paused") {
      fx.push("pause");
      call = "pause";
    }
  } else if (f.phase === "results") {
    if (newRound || old.phase !== "results") {
      fx.push("victory");
      call = f.timeUp ? "time" : "finish";
      extra = "win";
    }
  } else if (f.phase === "lobby" && old?.phase === "race") {
    fx.push("finish");
    call = "finish";
  } else if (f.countdown) {
    if (newRound || old.countdown !== f.countdown) {
      fx.push("tick");
      call = ["", "one", "two", "three"][f.countdown];
      if (f.countdown === 3) {
        extra = call;
        call = "ready";
      }
    }
  } else if (f.active) {
    const previous = newRound ? null : old;
    const resume = previous?.phase === "paused";
    const signalChanged = previous?.signal !== f.signal || resume;
    if (signalChanged && f.signal !== "ready" && !f.done) {
      if (f.signal === "go") {
        if (!f.personal || !f.frozen) {
          fx.push("go");
          call = resume ? "resume" : "go";
        }
      } else {
        call = f.signal === "red" ? "stop" : f.signal;
        fx.push(call);
      }
    }
    if (f.sprint && !previous?.sprint && previous?.active && !f.done) {
      fx.push("last");
      call ??= "last";
    }
    if (!resume) {
      if (f.frozen && !previous?.frozen) {
        fx.push("freeze");
        call = "freeze";
      }
      if (!f.frozen && previous?.frozen) {
        fx.push("thaw");
        if (f.personal && f.signal === "go") call = "resume";
      }
      // Expiring one team's bonus must not replay another team's chime.
      if (
        f.bonus &&
        f.bonus
          .split(",")
          .some((id) => !previous?.bonus.split(",").includes(id))
      ) {
        fx.push("bonus");
        if (!f.frozen) call = "bonus";
      }
      if (f.finish && f.finish !== previous?.finish) {
        fx.push("finish");
        call = "finish";
      }
    }
    if (signalChanged && ["red", "warn"].includes(f.signal))
      call = f.signal === "red" ? "stop" : "warn";
    if (f.done && previous?.done) call = null;
  }
  return { fx, call, extra };
}

export function createSound({ role, preview, toast }) {
  const projector = role === "display";
  const toggle = document.querySelector("#sound");
  const settings = document.createElement("button");
  settings.id = "mixButton";
  settings.title = "ตั้งค่าเสียง";
  settings.setAttribute("aria-label", settings.title);
  settings.innerHTML = '<i data-i="sliders-horizontal"></i>';
  toggle.after(settings);
  const panel = document.createElement("dialog");
  panel.className = "soundPanel";
  panel.setAttribute("aria-labelledby", "mixTitle");
  const channels = projector
    ? ["music", "effects", "voice"]
    : ["effects", "voice"];
  const names = {
    music: "เพลงประกอบ",
    effects: "เสียงเอฟเฟกต์",
    voice: "เสียงพูดภาษาอังกฤษ",
  };
  const defaults = { music: 42, effects: 60, voice: 85 };
  const levels = {};
  for (const channel of channels) {
    const saved = localStorage.getItem("mix." + role + "." + channel);
    levels[channel] =
      saved === null
        ? defaults[channel]
        : Math.min(100, Math.max(0, Number(saved) || 0));
  }
  panel.innerHTML = `<div class="row"><h2 id="mixTitle"><i data-i="volume-2"></i> ตั้งค่าเสียง</h2><button class="closeMix" aria-label="ปิดหน้าต่าง">×</button></div>
    <p>${preview ? "สนามตัวอย่าง · " : ""}${{ display: "จอสนามแข่ง", admin: "จอครู", student: "จอนักเรียน" }[role]}${projector ? "" : " • เพลงเล่นที่จอสนามเท่านั้น"}</p>
    ${channels
      .map(
        (
          ch,
        ) => `<label><span class="row">${names[ch]}<output>${levels[ch]}%</output></span>
    <input type="range" min="0" max="100" value="${levels[ch]}" data-bus="${ch}" aria-label="${names[ch]}">
    <span class="mixMeter" aria-hidden="true"><span></span></span></label>`,
      )
      .join("")}
    <div class="row mixButtons"><button class="toggleMix"></button><button class="listenMix">ลองฟังเสียง</button></div>
    <small role="status"></small>`;
  document.body.append(panel);
  const item = (sel) => panel.querySelector(sel);
  let ctx, master, bus, duck, fx, voicePack, voiceLoad, song, songName;
  let enabled = false,
    frame,
    previous,
    testing = false,
    voiceId = 0,
    hoofAt = 0,
    staleAt = 0;
  const musicCache = new Map(),
    voices = new Set(),
    timers = [];
  const meters = [];
  let meterTimer;
  function meterUpdate() {
    for (const meter of meters) {
      let peak = 0;
      if (enabled) {
        meter.analyser.getFloatTimeDomainData(meter.values);
        for (const value of meter.values)
          peak = Math.max(peak, Math.abs(value));
      }
      meter.peak = enabled ? Math.max(peak, meter.peak * 0.82) : 0;
      meter.bar.style.width =
        Math.min(100, Math.sqrt(meter.peak) * 115).toFixed(1) + "%";
    }
  }
  function openMix() {
    panel.showModal();
    meterUpdate();
    meterTimer = setInterval(meterUpdate, 65);
  }
  function refresh() {
    toggle.title = enabled ? "ปิดเสียง" : "เปิดเสียง";
    toggle.setAttribute("aria-label", toggle.title);
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.innerHTML = `<i data-i="${enabled ? "volume-2" : "volume-x"}"></i>`;
    item(".toggleMix").textContent = toggle.title;
    item(".listenMix").textContent = testing ? "หยุดตัวอย่าง" : "ลองฟังเสียง";
    item("small").textContent = testing
      ? "กำลังเล่นตัวอย่าง • ไม่มีผลต่อเกม"
      : !enabled
        ? "กดเปิดเสียงเพื่อเริ่มฟัง"
        : !voicePack && levels.voice
          ? voiceLoad
            ? "กำลังโหลดเสียงพูด…"
            : "เสียงพูดโหลดไม่สำเร็จ ลองปิดแล้วเปิดเสียงอีกครั้ง"
          : "เปิดเสียงแล้ว • เลื่อนเป็น 0% เพื่อปิดแต่ละเสียง";
  }
  function createGraph() {
    ctx = new AudioContext();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 8;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.16;
    master = ctx.createGain();
    master.connect(limiter).connect(ctx.destination);
    bus = {};
    duck = ctx.createGain();
    for (const ch of channels) {
      const g = ctx.createGain();
      bus[ch] = g;
      g.gain.value = levels[ch] / 100;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      g.connect(analyser).connect(master);
      const bar = item(`[data-bus="${ch}"]`).parentElement.querySelector(
        ".mixMeter span",
      );
      meters.push({
        analyser,
        bar,
        values: new Float32Array(analyser.fftSize),
        peak: 0,
      });
    }
    if (projector) duck.connect(bus.music);
    fx = instruments(ctx, bus.effects, whiteNoise(ctx));
  }
  async function loadVoice() {
    const res = await fetch("/announcer.wav");
    if (!res.ok) throw Error("Voice unavailable");
    voicePack = await ctx.decodeAudioData(await res.arrayBuffer());
  }
  function stopVoice() {
    voiceId++;
    for (const source of voices) source.stop();
    voices.clear();
    if (ctx) {
      duck.gain.cancelScheduledValues(ctx.currentTime);
      duck.gain.setTargetAtTime(1, ctx.currentTime, 0.08);
    }
  }
  async function announce(key, extra) {
    if (!key || !enabled || !levels.voice) return;
    stopVoice();
    const id = voiceId,
      requested = ctx.currentTime;
    if (!voicePack) await voiceLoad;
    if (
      !enabled ||
      !voicePack ||
      id !== voiceId ||
      ctx.state !== "running" ||
      !levels.voice
    )
      return;
    if (ctx.currentTime - requested > 0.5 && key !== "welcome") return;
    let at = ctx.currentTime + 0.006;
    if (projector) duck.gain.setTargetAtTime(0.38, at, 0.025);
    for (const word of extra ? [key, extra] : [key]) {
      const [offset, size] = clips[word];
      const source = ctx.createBufferSource();
      source.buffer = voicePack;
      const speed = key === "ready" ? 1.22 : 1.07;
      source.playbackRate.value = speed;
      source.connect(bus.voice);
      voices.add(source);
      source.onended = () => voices.delete(source);
      source.start(at, offset / 22050);
      at += size / (22050 * speed);
      source.stop(at);
      at += key === "ready" ? 0.025 : 0.11;
    }
    if (projector) duck.gain.setTargetAtTime(1, at, 0.16);
  }
  function music(name) {
    if (!projector || !ctx) return;
    if (!enabled || !levels.music) name = null;
    if (name === songName) return;
    songName = name;
    if (song) {
      const now = ctx.currentTime;
      song.fade.gain.setTargetAtTime(0, now, 0.04);
      song.source.stop(now + 0.2);
      song = null;
    }
    if (!name) return;
    if (!musicCache.has(name)) musicCache.set(name, compose(name));
    musicCache
      .get(name)
      .then(({ buffer, seconds }) => {
        if (!enabled || songName !== name || song) return;
        const source = ctx.createBufferSource(),
          fade = ctx.createGain();
        source.buffer = buffer;
        source.loop = name !== "victory";
        source.loopEnd = seconds;
        fade.gain.value = 0;
        fade.gain.setTargetAtTime(1, ctx.currentTime, 0.045);
        source.connect(fade).connect(duck);
        source.start();
        song = { source, fade };
      })
      .catch(() => {
        musicCache.delete(name);
        // Do not keep attempting to render on every server frame.
        if (songName === name) toast("เล่นเพลงไม่ได้ ลองปิดแล้วเปิดเสียงอีกครั้ง");
      });
  }
  function play(name) {
    if (enabled && ctx.state === "running" && levels.effects)
      playEffect(fx, name, ctx.currentTime + 0.004);
  }
  function update(f) {
    music(f?.music);
    if (!f) {
      previous = null;
      stopVoice();
      return;
    }
    const cues = changes(previous, f);
    const now = ctx.currentTime;
    if (f.active && previous?.run === f.run && f.distance > previous.distance)
      staleAt = now + 0.75;
    if (
      projector &&
      f.active &&
      now < staleAt &&
      now >= hoofAt &&
      !["red", "warn"].includes(f.signal)
    ) {
      play("hoof");
      hoofAt = now + (f.signal === "turbo" ? 0.4 : 0.54);
    }
    previous = f;
    for (const effect of cues.fx) play(effect);
    if (cues.call) announce(cues.call, cues.extra);
  }
  function endTest() {
    while (timers.length) clearTimeout(timers.pop());
    testing = false;
    stopVoice();
    music(frame?.music);
    previous = frame;
    refresh();
  }
  async function setEnabled(on, sample = false) {
    try {
      if (on) {
        if (!ctx) createGraph();
        if (ctx.state !== "running") await ctx.resume();
        if (!voicePack && !voiceLoad)
          voiceLoad = loadVoice()
            .catch(() => {})
            .finally(() => {
              voiceLoad = null;
              refresh();
            });
      }
      enabled = on;
      refresh();
      if (!ctx) return;
      master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.01);
      if (!on) {
        endTest();
        previous = null;
        // Let short effects drain silently, so they do not resume on unmute.
        return;
      }
      previous = null;
      if (sample) {
        previous = frame;
        return;
      }
      update(frame);
      if (!frame || ["lobby", "empty"].includes(frame.phase)) {
        play("gift");
        announce("welcome");
      }
    } catch {
      enabled = false;
      refresh();
      toast("เปิดเสียงไม่ได้ กรุณาลองอีกครั้ง");
    }
  }
  toggle.onclick = item(".toggleMix").onclick = () => setEnabled(!enabled);
  settings.onclick = openMix;
  item(".closeMix").onclick = () => panel.close();
  panel.onclose = () => {
    clearInterval(meterTimer);
    if (testing) endTest();
  };
  for (const input of panel.querySelectorAll("input")) {
    input.oninput = () => {
      const ch = input.dataset.bus;
      levels[ch] = Number(input.value);
      localStorage.setItem("mix." + role + "." + ch, input.value);
      input.parentElement.querySelector("output").textContent =
        input.value + "%";
      if (ctx) {
        bus[ch].gain.setTargetAtTime(levels[ch] / 100, ctx.currentTime, 0.017);
        if (ch === "music" && !testing) music(frame?.music);
      }
      refresh();
    };
  }
  item(".listenMix").onclick = async () => {
    if (testing) return endTest();
    if (!enabled) await setEnabled(true, true);
    if (!enabled || !panel.open) return;
    testing = true;
    refresh();
    if (!voicePack) await voiceLoad;
    if (!testing) return;
    const tour = [
      [0, "gift", "welcome", "lobby"],
      [2, "tick", "ready", "silence"],
      [2.5, "tick", "three"],
      [3.5, "tick", "two"],
      [4.5, "tick", "one"],
      [5.5, "go", "go", "race"],
      [6.25, role === "student" ? "tap" : "hoof"],
      [6.85, "warn", "warn"],
      [7.75, "stop", "stop"],
      [8.65, "freeze", "freeze"],
      [9.6, "thaw", "resume"],
      [10.5, "turbo", "turbo"],
      [11.65, "gift", "gift"],
      [12.8, "bonus", "bonus"],
      [13.75, "storm", "storm"],
      [15, "last", "last", "sprint"],
      [16.65, "finish", "finish"],
      [17.5, "victory", "win", "victory"],
    ];
    for (const [sec, effect, word, song] of tour) {
      timers.push(
        setTimeout(() => {
          if (song) music(song === "silence" ? null : song);
          play(effect);
          if (word) announce(word);
        }, sec * 1000),
      );
    }
    timers.push(setTimeout(endTest, 24600));
  };
  refresh();
  return {
    tap: () => {
      if (role === "student") play("tap");
    },
    state(s) {
      frame = s ? soundFrame(s) : null;
      const inRace = !preview && ["race", "paused"].includes(frame?.phase);
      if (item(".listenMix").disabled !== inRace)
        item(".listenMix").disabled = inRace;
      if (!enabled) return;
      if (testing) {
        if (preview || (!inRace && frame?.phase === previous?.phase)) return;
        endTest();
        previous = null;
      }
      update(frame);
    },
  };
}
