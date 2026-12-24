import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { destination, waitForGame, WAIT_MS, POLL_MS } from "./docs/connect.js";

test("launch only a known game route, keep room and display options isolated", () => {
  const game = "https://pptc-christmas-day.onrender.com";
  assert.equal(destination("").href, game + "/play");
  assert.equal(
    destination("?room=123456&view=play").href,
    game + "/play?room=123456",
  );
  assert.equal(
    destination("?view=admin&room=123456&pin=x").href,
    game + "/admin",
  );
  assert.equal(
    destination("?view=display&fps=1&room=111111").href,
    game + "/display?fps=1",
  );
  assert.equal(
    destination("?view=https://invalid.example&room=12a456").href,
    game + "/play",
  );
});

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const ready = JSON.stringify({ ok: true, storage: "ready" });
async function simulate(responses) {
  let time = 0;
  const requests = [],
    statuses = [];
  const result = await waitForGame(
    destination("?room=123456"),
    (...s) => statuses.push(s),
    {
      request: async (url, options) => {
        requests.push(url);
        assert.equal(options.credentials, "omit");
        assert.ok(!url.includes("123456"));
        const r = responses.shift() ?? 502;
        if (r instanceof Error) throw r;
        return typeof r === "number"
          ? new Response("gateway error", { status: r })
          : new Response(r);
      },
      now: () => time,
      sleep: async (ms) => {
        time += ms;
      },
    },
  );
  return { result, time, requests, statuses };
}
test("502, network error, Render startup HTML, database retry and page fallback recover", async () => {
  const out = await simulate([
    502,
    new TypeError("offline"),
    "<html>Waking</html>",
    '{"ok":true,"storage":"retry"}',
    ready,
    "Not the app",
    ready,
    503,
    ready,
    html,
  ]);
  assert.equal(out.result, true);
  assert.equal(out.time, 6 * POLL_MS);
  assert.ok(out.requests.at(-1).endsWith("/play"));
  assert.deepEqual(
    out.statuses.filter((s) => s[2]).map((s) => s[0]),
    [0, 0, 0, 1, 2, 2],
  );
});
test("do not forward on persistent failures or missing database; stop in two minutes", async () => {
  const out = await simulate([
    '{"ok":true,"storage":"memory"}',
    '{"ok":false,"storage":"ready"}',
  ]);
  assert.equal(out.result, false);
  assert.equal(out.time, WAIT_MS);
  assert.equal(out.requests.length, WAIT_MS / POLL_MS);
  assert.ok(out.requests.every((url) => url.endsWith("/healthz")));
});
