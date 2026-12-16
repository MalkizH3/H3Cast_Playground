import { $, esc, cmd } from "./dom.js";
import { parse, unzip, readReplay } from "../core/replay.js";
import { findTurn } from "../core/turn.js";
import { mount, loadBattle } from "./assets.js";
import { buildScene } from "./animation.js";
import { render } from "./render.js";
import { connect } from "./bridge.js";
import { local, installedFiles } from "./installation.js";
const embedded = __LOCAL_REPLAYS__;
let games = [],
  bs = [],
  b,
  i = 0,
  chosen,
  frame;
function draw() {
  frame = b.frames[i];
  chosen = render(b, i, chosen);
}
connect(() => ({ battle: b, index: i }), stop);
function findNext() {
  return findTurn(b, i);
}
async function prepare() {
  const result = await loadBattle(b);
  if (!result) return;
  stop();
  const { skipped, total } = result;
  $("status").textContent =
    "Grafiki walki: " +
    (total - skipped.length) +
    " / " +
    total +
    (skipped.length
      ? " · brakujące: " + skipped.join(", ")
      : result.fallback
        ? ""
        : " · komplet") +
    (result.fallback ? " · tło zastępcze według terenu" : "");
  $("status").title = $("status").textContent;
  draw();
}
function game(n) {
  document
    .querySelectorAll("main button,main select,main input,#take,#save")
    .forEach((el) => (el.disabled = false));
  bs = games[n];
  $("match").value = n;
  $("count").textContent = "WALKI  /  " + bs.length;
  $("list").innerHTML = bs
    .map(
      ({ p, frames, result }, j) =>
        "<button><small>" +
        String(j + 1).padStart(2, "0") +
        " · " +
        (frames.length - 1) +
        " akcji " +
        (p.siege && p.siege !== "none" ? "· Oblężenie " : "") +
        (!result ? "· niepełna" : "") +
        "</small>" +
        esc(p.attacker.hero?.name || "Armia") +
        " <span class=gold>›</span> " +
        esc(p.defender.hero?.name || p.defender.stacks[0]?.name || "Obrona") +
        "</button>",
    )
    .join("");
  Array.from($("list").children).forEach(
    (el, j) => (el.onclick = () => battle(j)),
  );
  battle(0);
}
function battle(j) {
  b = bs[j];
  chosen = null;
  Array.from($("list").children).forEach(
    (el, k) => (el.className = j === k ? "on" : ""),
  );
  $("slider").max = b.frames.length - 1;
  go(0);
  prepare();
}
function go(n, auto = false) {
  if (!auto) stop();
  i = Math.max(0, Math.min(n, b.frames.length - 1));
  if (i === b.frames.length - 1) stop();
  draw();
}
$("map").onclick = (e) => {
  let g = e.target.closest("g[data-key]");
  if (g) {
    stop();
    chosen = g.dataset.key;
    draw();
  }
};
$("pick").onchange = (e) => {
  stop();
  chosen = e.target.value;
  draw();
};
$("match").onchange = (e) => game(+e.target.value);
$("slider").oninput = (e) => go(+e.target.value);
$("start").onclick = () => go(0);
$("end").onclick = () => go(b.frames.length - 1);
$("prev").onclick = () => go(i - 1);
let active = null,
  runId = 0,
  playing = false,
  paused = false;
function control() {
  $("play").textContent = paused
    ? "▶ Wznów"
    : playing || active
      ? "Ⅱ Pauza"
      : "▶ Odtwórz";
}
function stop() {
  ++runId;
  playing = false;
  paused = false;
  let stale = active;
  active = null;
  control();
  if (stale && b && b.frames[i]) draw();
}
function advance() {
  if (i >= b.frames.length - 1) {
    stop();
    return;
  }
  let prev = b.frames[i],
    next = b.frames[i + 1];
  if (!$("animated").checked && !playing) {
    go(i + 1);
    return;
  }
  let id = ++runId,
    scene = $("animated").checked
      ? buildScene(b, prev, next)
      : { parts: [], dur: 700, idx: 0 };
  active = scene;
  control();
  let last = null,
    elapsed = 0;
  $("log").textContent =
    (cmd[next.action?.command] || "Akcja") + " · " + (i + 1);
  function tick(now) {
    if (id !== runId) return;
    if (!paused && last !== null)
      elapsed += Math.min(100, now - last) * parseFloat($("speed").value);
    last = now;
    if (!paused) {
      while (scene.idx < scene.parts.length) {
        let part = scene.parts[scene.idx],
          t = Math.min(1, Math.max(0, (elapsed - part.from) / part.len));
        part.fn(t);
        if (t < 1) break;
        scene.idx++;
      }
      if (elapsed >= scene.dur) {
        active = null;
        i++;
        draw();
        if (!playing || i === b.frames.length - 1) {
          playing = false;
          control();
          return;
        }
        window.setTimeout(
          () => {
            if (id === runId && playing && !paused) advance();
          },
          120 / parseFloat($("speed").value),
        );
        return;
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
function stepOnce() {
  if (active) {
    go(i + 1);
    return;
  }
  stop();
  advance();
}
$("next").onclick = stepOnce;
$("play").onclick = () => {
  if (active) {
    paused = !paused;
    control();
    return;
  }
  if (playing) {
    stop();
    return;
  }
  if (i === b.frames.length - 1) go(0);
  playing = true;
  advance();
};
$("animated").onchange = stop;

document.onkeydown = (e) => {
  if (
    $("training").open ||
    !b ||
    e.target.tagName === "SELECT" ||
    e.target.type === "file"
  )
    return;
  if (["ArrowLeft", "ArrowRight", " "].includes(e.key)) {
    e.preventDefault();
    if (e.key === " ") $("play").click();
    else if (e.key === "ArrowRight") stepOnce();
    else go(i - 1);
  }
};
function snapshot() {
  return JSON.stringify(
    {
      battle: b.p.id,
      source: b.source,
      index: i,
      initial: b.p,
      heroes: b.heroes,
      ...frame,
    },
    null,
    2,
  );
}
$("save").onclick = () => {
  let el = document.createElement("a");
  el.href = URL.createObjectURL(
    new Blob([snapshot()], { type: "application/json" }),
  );
  el.download =
    "H3Cast-M" +
    (+$("match").value + 1) +
    "-W" +
    (bs.indexOf(b) + 1) +
    "-A" +
    i +
    ".json";
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 5000);
};
function add(entries, label) {
  let data = parse(entries);
  games.push(data);
  $("match").add(new Option(label, games.length - 1));
}
$("openFile").onclick = () => {
  stop();
  $("file").click();
};
$("file").onchange = async (e) => {
  try {
    const f = e.target.files[0];
    if (!f) return;
    add(await readReplay(f), f.name.slice(0, 20));
    game(games.length - 1);
    $("err").textContent = "";
  } catch (x) {
    $("err").textContent = "Nie można otworzyć powtórki. " + x.message;
  } finally {
    e.target.value = "";
  }
};
$("choose").onclick = () => {
  stop();
  $("folder").click();
};
$("folder").onchange = async (e) => {
  try {
    let files = [...e.target.files];
    if (!files.length) return;
    $("status").textContent = "Odczytuję indeksy archiwów…";
    let used = await mount(files);
    $("choose").textContent = "Zmień folder Data";
    $("status").title = used.join(", ");
    await prepare();
  } catch (x) {
    $("status").textContent = x.message;
  } finally {
    e.target.value = "";
  }
};
$("moves").onchange = $("grid").onchange = () => {
  stop();
  draw();
};
$("cardBtn").onclick = () => {
  $("cards").open = true;
  $("cards").scrollIntoView({ behavior: "smooth" });
};
async function init() {
  document
    .querySelectorAll("main button,main select,main input,#take,#save")
    .forEach((el) => (el.disabled = true));
  for (let [n, bytes] of embedded.entries())
    add(
      await unzip(Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))),
      "Mecz " + (n + 1),
    );
  if (local) {
    try {
      $("choose").disabled = true;
      const files = await installedFiles();
      if (files.length) {
        await mount(files);
        $("choose").textContent = "Zmień folder Data";
        $("status").textContent = "Podłączono grafiki HotA";
      }
    } catch {
      $("status").textContent = "Wybierz folder Data ręcznie.";
    } finally {
      $("choose").disabled = false;
    }
  }
  if (games.length) game(0);
  else $("err").textContent = "Otwórz powtórkę .h3cast";
}
$("jump").onclick = () => {
  let j = findNext();
  if (j >= 0) go(j);
};
init().catch((x) => ($("err").textContent = x.message));
