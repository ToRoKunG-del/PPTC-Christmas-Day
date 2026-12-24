const GAME = "https://pptc-christmas-day.onrender.com";
export const POLL_MS = 5000;
export const WAIT_MS = 120000;

// Known game routes only. Room codes never go to the health endpoint.
export function destination(search) {
  const params = new URLSearchParams(search);
  const view = params.get("view");
  const code = params.get("room");
  const url = new URL(
    view === "admin" ? "/admin" : view === "display" ? "/display" : "/play",
    GAME,
  );
  if (url.pathname === "/play" && /^\d{6}$/.test(code))
    url.searchParams.set("room", code);
  if (url.pathname === "/display" && params.get("fps") === "1")
    url.searchParams.set("fps", "1");
  return url;
}

export async function waitForGame(
  url,
  update,
  {
    request = fetch,
    now = () => performance.now(),
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = {},
) {
  const start = now();
  const remaining = () => WAIT_MS - (now() - start);
  async function read(address, type) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      Math.max(0, Math.min(10000, remaining())),
    );
    try {
      const res = await request(address, {
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      if (!res.ok) throw Error("Unavailable");
      return type === "json" ? await res.json() : await res.text();
    } finally {
      clearTimeout(timer);
    }
  }
  let attempt = 0;
  while (remaining() > 0) {
    let stage = 0;
    update(stage, attempt, false);
    try {
      const health = await read(GAME + "/healthz", "json");
      if (health?.ok !== true) throw Error("Not serving game yet");
      stage = 1;
      update(stage, attempt, false);
      if (health.storage !== "ready") throw Error("Storage pending");
      stage = 2;
      update(stage, attempt, false);
      // Render can also return a 200 HTML startup page while waking.
      const html = await read(GAME + url.pathname, "html");
      if (!html.includes('src="/app.js"') || !html.includes('id="main"'))
        throw Error("Game page pending");
      if (remaining() > 0) return true;
    } catch {
      update(stage, ++attempt, true);
    }
    await sleep(Math.max(0, Math.min(POLL_MS, remaining())));
  }
  return false;
}
