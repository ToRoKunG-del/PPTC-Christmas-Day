import { destination, waitForGame } from "./connect.js";

const url = destination(location.search);
const hold = new URLSearchParams(location.search).get("preview") === "1";
const byId = (id) => document.getElementById(id);
const status = byId("status"),
  detail = byId("detail"),
  retry = byId("retry"),
  enter = byId("enter"),
  elapsed = byId("elapsed");
const steps = [...document.querySelectorAll(".steps span")];
const bars = [...document.querySelectorAll(".steps b")];
const room = url.searchParams.get("room");
const target =
  url.pathname === "/display"
    ? "จอสนามแข่ง"
    : url.pathname === "/admin"
      ? "หน้าควบคุมสำหรับครู"
      : "ทางเข้านักเรียน";
byId("target").textContent = target + (room ? "  •  ห้อง " + room : "");
enter.href = url.href;
enter.textContent =
  url.pathname === "/display"
    ? "เปิดจอสนามเลย"
    : url.pathname === "/admin"
      ? "เข้าหน้าครูเลย"
      : "เข้าเกมเลย";
const labels = ["กำลังปลุกสนามแข่ง…", "กำลังตรวจสอบฐานข้อมูล…", "กำลังเปิดสนามแข่ง…"];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function paint(n) {
  steps.forEach(
    (node, i) => (node.className = i < n ? "done" : i === n ? "active" : ""),
  );
  bars.forEach(
    (node, i) =>
      (node.className = i + 1 < n ? "done" : i + 1 === n ? "active" : ""),
  );
}
function update(n, attempt, waiting) {
  paint(n);
  status.textContent = labels[n];
  detail.textContent = !navigator.onLine
    ? "ตรวจสอบอินเทอร์เน็ต ระบบจะลองให้อีกครั้ง"
    : waiting
      ? "กำลังรอระบบพร้อม จะลองใหม่ใน 5 วินาที"
      : attempt
        ? "กำลังเชื่อมต่ออีกครั้ง ไม่ต้องรีเฟรชหน้า"
        : "รอสักครู่ เราจะพาเข้าเกมอัตโนมัติ";
}
async function boot() {
  retry.hidden = enter.hidden = true;
  const start = performance.now();
  elapsed.hidden = false;
  function tick() {
    const seconds = Math.floor((performance.now() - start) / 1000);
    elapsed.textContent =
      seconds < 5 ? "กำลังเชื่อมต่อ" : "รอแล้ว " + seconds + " วินาที";
  }
  tick();
  const timer = setInterval(tick, 1000);
  const ready = await waitForGame(url, update);
  clearInterval(timer);
  elapsed.hidden = true;
  if (!ready) {
    status.textContent = "สนามยังไม่พร้อม";
    detail.textContent = "ตรวจสอบอินเทอร์เน็ตหรือลองใหม่อีกครั้ง";
    retry.hidden = false;
    return;
  }
  paint(3);
  status.textContent = "สนามพร้อมแล้ว!";
  detail.textContent = hold
    ? "กดปุ่มด้านล่างเมื่อพร้อม"
    : url.pathname === "/play"
      ? "กำลังพาไปหน้ากรอกชื่อ"
      : "กำลังพาไปยัง" + target;
  enter.hidden = false;
  if (!hold) {
    await sleep(2200);
    location.replace(url.href);
  }
}
retry.addEventListener("click", boot);
boot();
