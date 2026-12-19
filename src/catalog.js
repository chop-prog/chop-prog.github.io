const work = document.querySelector("#work");
const search = work.querySelector("input");
const buttons = work.querySelectorAll(".filters button");
const entries = [...work.querySelectorAll("li")];
const normalize = (s) => s.toLowerCase().replaceAll("ё", "е");
const params = new URLSearchParams(location.search);
search.value = params.get("q") || "";
const initial = [...buttons].find((b) => b.textContent === params.get("role"));
if (initial)
  buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === initial)));
function update(sync = true) {
  const category = work.querySelector("[aria-pressed=true]").textContent;
  const terms = normalize(search.value).trim().split(/\s+/);
  if (sync) {
    const url = new URL(location.href);
    url.hash = "work";
    if (category === "Все") url.searchParams.delete("role");
    else url.searchParams.set("role", category);
    if (search.value.trim()) url.searchParams.set("q", search.value.trim());
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
  }
  let count = 0;
  for (const entry of entries) {
    const text = normalize(
      [
        entry.querySelector("h3").textContent,
        entry.querySelector("p").textContent,
        entry.querySelector("small:last-of-type").textContent,
        entry.dataset.cat,
      ].join(" "),
    );
    entry.hidden =
      !(
        category === "Все" || entry.dataset.cat.split(" ").includes(category)
      ) ||
      !terms.every((term) =>
        term === "java" ? /\bjava\b/.test(text) : text.includes(term),
      );
    if (!entry.hidden) count++;
  }
  document.querySelector("#total").textContent = count;
  document.querySelector("#empty").hidden = count > 0;
}
buttons.forEach(
  (b) =>
    (b.onclick = () => {
      buttons.forEach((other) =>
        other.setAttribute("aria-pressed", String(other === b)),
      );
      update();
    }),
);
search.oninput = () => update();
document.querySelector("#empty button").onclick = () => {
  search.value = "";
  buttons[0].click();
};
update(false);

// Depth-sorted cross sections along a trefoil curve.
const canvas = document.querySelector("#knot");
const ctx = canvas.getContext("2d");
const { sin, cos, PI } = Math;
function draw(yaw, pitch) {
  function point(t) {
    const x = sin(t) + 2 * sin(2 * t),
      y = cos(t) - 2 * cos(2 * t),
      z = -sin(3 * t);
    const a = x * cos(yaw) + z * sin(yaw),
      b = z * cos(yaw) - x * sin(yaw);
    return [
      a,
      y * cos(pitch) - b * sin(pitch),
      y * sin(pitch) + b * cos(pitch),
    ];
  }
  const rings = [];
  for (let i = 0; i < 248; i++) {
    const t = (i * 2 * PI) / 248;
    const [x, y, z] = point(t);
    const [u, v, w] = point(t + 0.001);
    rings.push({
      x,
      y,
      z,
      angle: Math.atan2(v - y, u - x),
      ratio: Math.abs(w - z) / Math.hypot(u - x, v - y, w - z),
    });
  }
  ctx.clearRect(0, 0, 960, 800);
  for (const { x, y, z, angle, ratio } of rings.sort((a, b) => a.z - b.z)) {
    ctx.beginPath();
    ctx.ellipse(
      480 + x * 112,
      425 + y * 112,
      76 * ratio + 0.3,
      76,
      angle,
      0,
      2 * PI,
    );
    ctx.fillStyle = "hsl(212 67% " + (30 + z * 8) + "%)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "hsl(167 90% " + (69 + z * 13) + "%)";
    ctx.stroke();
  }
}
draw(0.38, 0.41);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let yaw = 0.38,
  pitch = 0.41,
  targetYaw = yaw,
  targetPitch = pitch;
let frame = 0,
  last = 0;
function animate(now) {
  frame = 0;
  const factor = 1 - Math.exp(-Math.min(32, last ? now - last : 16) / 78);
  last = now;
  yaw += (targetYaw - yaw) * factor;
  pitch += (targetPitch - pitch) * factor;
  const done = Math.hypot(targetYaw - yaw, targetPitch - pitch) < 0.001;
  if (done) {
    yaw = targetYaw;
    pitch = targetPitch;
    last = 0;
  } else frame = requestAnimationFrame(animate);
  draw(yaw, pitch);
}
function aim(x = 0.38, y = 0.41) {
  targetYaw = x;
  targetPitch = y;
  if (!frame && (yaw !== x || pitch !== y))
    frame = requestAnimationFrame(animate);
}
function reset() {
  if (!reduced.matches && !document.hidden) return aim();
  cancelAnimationFrame(frame);
  frame = last = 0;
  yaw = targetYaw = 0.38;
  pitch = targetPitch = 0.41;
  draw(yaw, pitch);
}
canvas.onpointermove = (e) => {
  if (reduced.matches || e.pointerType === "touch") return;
  const box = canvas.getBoundingClientRect();
  aim(
    0.38 + ((e.clientX - box.left) / box.width - 0.5) * 0.8,
    0.41 + ((e.clientY - box.top) / box.height - 0.5) * 0.65,
  );
};
canvas.onpointerleave = canvas.onpointercancel = reset;
window.addEventListener("blur", reset);
document.addEventListener("visibilitychange", reset);
reduced.addEventListener("change", reset);
