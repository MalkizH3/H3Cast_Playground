import { $ } from "./dom.js";
import { unitName, key, spriteName } from "../core/units.js";
import { filename, pics, sequences } from "./assets.js";
import { position, centerOffset } from "./geometry.js";
export function buildScene(b, prev, next) {
  const pos = (h) => position(b, h),
    nameOf = (s) => unitName(b, s);
  let a = next.action || {},
    units = new Map(),
    layers = [],
    dur = 0,
    parts = [];
  for (let el of $("map").querySelectorAll("g[data-key]")) {
    let k = el.dataset.key,
      s = prev.state.stacks.find((x) => key(x) === k);
    if (!s || !s.alive) continue;
    let unit = units.get(k);
    if (!unit) {
      let file = filename(spriteName(b, s));
      let [x, y] = pos(s.hex),
        base = pics.get(file);
      unit = {
        x,
        y,
        s,
        file,
        base,
        flip: s.facing ? s.facing === "left" : !!s.side,
      };
      units.set(k, unit);
    }
    let im = el.querySelector("image");
    if (im) unit.img = im;
    else unit.badge = el;
  }
  function paint(u, x, y, group = 2, phase = 0, flip = u.flip) {
    u.x = x;
    u.y = y;
    let shift = centerOffset(u.s);
    u.badge?.setAttribute(
      "transform",
      "translate(" + (x + shift) + " " + y + ")",
    );
    if (!u.img || !u.base) return;
    let m = u.base,
      q =
        (group === 2
          ? null
          : sequences.get(u.file)?.(group, phase, group === 0)) || m;
    let scale = Math.min(1, 109 / m.h, (shift ? 90 : 76) / m.w);
    let tx = (q.left - m.left - m.w / 2) * scale,
      ty = (q.top - m.top - m.h) * scale;
    let im = u.img;
    if (u.last !== q) {
      im.setAttribute("href", q.url);
      im.setAttribute("width", q.w * scale);
      im.setAttribute("height", q.h * scale);
      im.setAttribute("x", tx);
      im.setAttribute("y", ty);
      u.last = q;
    }
    im.setAttribute(
      "transform",
      "translate(" +
        (x + shift) +
        " " +
        (y + 14) +
        ") scale(" +
        (flip ? -1 : 1) +
        " 1)",
    );
  }
  function effect(tag, attrs) {
    let el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    $("map").append(el);
    layers.push(el);
    return el;
  }
  function add(len, fn) {
    parts.push({ from: dur, len, fn });
    dur += len;
  }
  let mover = a.actor && units.get(key(a.actor)),
    walk = next.walk,
    after = mover && next.state.stacks.find((v) => key(v) === key(a.actor));
  if (mover && after && ["walk", "walkAttack"].includes(a.command)) {
    let path = [
      mover.s.hex,
      ...(walk?.path || a.path || []),
      after.hex ?? walk?.hex ?? a.from,
    ].filter(
      (h, j, v) =>
        Number.isInteger(h) && h >= 0 && h < 187 && (!j || h !== v[j - 1]),
    );
    let fly = a.flight || mover.s.traits?.flyer;
    if (fly) path = [path[0], path.at(-1)];
    let points = path.map(pos),
      total = 0,
      segments = [];
    for (let j = 1; j < points.length; j++) {
      let [x, y] = points[j - 1],
        [xx, yy] = points[j],
        dx = xx - x,
        dy = yy - y,
        len = Math.hypot(dx, dy);
      if (len) segments.push({ x, y, dx, dy, len, from: total });
      total += len;
    }
    if (total) {
      let len = Math.max(300, Math.min(1700, total * (fly ? 2.3 : 3.8)));
      add(len, (t) => {
        let d = t * total,
          p = segments.find((z) => d < z.from + z.len) || segments.at(-1),
          f = (d - p.from) / p.len;
        let x = p.x + p.dx * f,
          y =
            p.y +
            p.dy * f -
            (fly
              ? Math.sin(t * Math.PI) *
                Math.min(52, total / 5, p.y - 48, p.y + p.dy - 48)
              : 0);
        paint(
          mover,
          x,
          y,
          t === 1 ? 2 : 0,
          (t * len) / 540,
          p.dx ? p.dx < 0 : mover.flip,
        );
      });
    }
  }
  for (let blow of next.blows || []) {
    let attacker = blow.by && units.get(key(blow.by)),
      victims = (blow.hits || [])
        .map((h) => ({ u: h.stack && units.get(key(h.stack)), h }))
        .filter((v) => v.u),
      target = victims[0]?.u;
    if (!attacker || !target || blow.kind === "spell") continue;
    let shot = blow.kind === "shot",
      orb,
      nums = [],
      started = false;
    add(shot ? 855 : 690, (t) => {
      let dx =
          target.x +
          centerOffset(target.s) -
          attacker.x -
          centerOffset(attacker.s),
        dy = target.y - attacker.y,
        flip = dx ? dx < 0 : attacker.flip,
        dir = dy < -16 ? -1 : dy > 16 ? 1 : 0;
      if (!started) {
        started = true;
        $("log").textContent =
          (blow.kind === "retaliation"
            ? "Kontratak"
            : shot
              ? "Strzał"
              : "Atak") +
          " · " +
          nameOf(attacker.s) +
          " → " +
          nameOf(target.s);
        if (shot)
          orb = effect("circle", {
            r: 5,
            fill: "#fff6cb",
            stroke: "#ffa84d",
            "stroke-width": 2,
            opacity: 0,
          });
        nums = victims.map(({ u, h }) => {
          let el = effect("text", {
            x: u.x + centerOffset(u.s),
            "font-size": 18,
            stroke: "#391414",
            "stroke-width": 4,
            "paint-order": "stroke",
            opacity: 0,
          });
          el.textContent = "−" + h.damage;
          return el;
        });
      }
      paint(
        attacker,
        attacker.x,
        attacker.y,
        t >= 0.94 ? 2 : (shot ? 15 : 12) + dir,
        Math.min(1, t / 0.91),
        flip,
      );
      if (orb) {
        let f = Math.max(0, Math.min(1, (t - 0.3) / 0.32));
        orb.setAttribute("opacity", f > 0 && f < 1 ? 1 : 0);
        orb.setAttribute("cx", attacker.x + centerOffset(attacker.s) + dx * f);
        orb.setAttribute(
          "cy",
          attacker.y - 25 + dy * f - 12 * Math.sin(Math.PI * f),
        );
      }
      let impact = shot ? 0.62 : 0.5,
        v = (t - impact) / (1 - impact);
      if (v >= 0)
        victims.forEach(({ u, h }, j) => {
          let dead = h.after?.alive === 0;
          paint(u, u.x, u.y, v === 1 && !dead ? 2 : dead ? 5 : 3, v);
          nums[j].setAttribute("y", Math.max(20, u.y - 42 - 34 * v));
          nums[j].setAttribute("opacity", Math.min(1, 4 * (1 - v)));
          if (v > 0.25 && u.badge) {
            let txt = u.badge.querySelectorAll("text");
            if (h.after && txt.length)
              txt[txt.length - 1].textContent = h.after.alive;
          }
        });
    });
  }
  return { dur: dur || 440, parts, idx: 0 };
}
