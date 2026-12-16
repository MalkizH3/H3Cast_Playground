import { $, esc, cmd } from "./dom.js";
import { unitName, key, sides } from "../core/units.js";
import { filename, pics, label } from "./assets.js";
import { position } from "./geometry.js";
import { findTurn } from "../core/turn.js";
function names(t, items) {
  return items == null
    ? "Brak danych"
    : items
        .filter((x) => x != null && x !== -1)
        .map(
          (x) =>
            esc(label(t, x.artifact ?? x.skill ?? x)) +
            (x.level ? " " + esc(x.level) + "/3" : ""),
        )
        .join(" · ") || "—";
}
function heroInfo(b, side, s) {
  let v = b.p[side],
    h = s.sides?.[side]?.hero || v.hero;
  if (!h) return "<p>Armia bez bohatera w zapisie.</p>";
  let H = b.heroes[side] || {},
    p = h.primarySkills || H.primarySkills || {};
  return (
    "<h3>" +
    esc(h.name) +
    " · poz. " +
    esc(H.level ?? "—") +
    '</h3><div class="stats">' +
    ["Atak", "Obrona", "Moc", "Wiedza", "Mana", "Morale", "Szczęście"]
      .map(
        (l, i) =>
          "<span>" +
          l +
          " <b>" +
          esc(
            [
              p.attack,
              p.defence ?? p.defense,
              p.spellPower,
              p.knowledge,
              h.mana,
              h.morale,
              h.luck,
            ][i] ?? "—",
          ) +
          "</b></span>",
      )
      .join("") +
    "</div>" +
    [
      ["Umiejętności", "ss", H.secondarySkills],
      ["Ekwipunek", "ar", H.artifacts ?? H.equipment],
      ["Plecak", "ar", H.backpack],
      ["Znane czary", "sp", H.spellsKnown],
      ["Z artefaktów", "sp", H.spellsFromArtifacts],
    ]
      .map(([l, t, o]) => "<h4>" + l + "</h4>" + names(t, o))
      .join("")
  );
}

export function render(b, i, chosen) {
  const nameOf = (s) => unitName(b, s),
    xy = (h) => position(b, h);
  const frame = b.frames[i];
  let { state: s, action: a } = frame,
    st = s.stacks,
    actor = st.find((x) => a?.actor && key(x) === key(a.actor)),
    sel =
      st.find((x) => key(x) === chosen) || st.find((x) => x.alive > 0) || st[0];
  chosen = sel && key(sel);
  $("heroes").innerHTML = sides
    .map((k, j) => {
      let h = s.sides?.[k]?.hero || b.p[k].hero;
      return (
        "<div><b class=" +
        (j ? "d" : "a") +
        ">" +
        esc(h?.name || (j ? "Obrońca" : "Atakujący")) +
        "</b><br><small>" +
        (h ? "Mana " + esc(h.mana) + " · " : "") +
        st.filter((x) => x.side === j && x.alive > 0).length +
        " oddz.</small></div>"
      );
    })
    .join(
      "<strong class=gold>" +
        (s.tacticsPhase ? "Taktyka" : "Runda " + esc((s.round ?? 0) + 1)) +
        "</strong>",
    );
  $("heroCards").innerHTML = sides
    .map((side) => "<div>" + heroInfo(b, side, s) + "</div>")
    .join("");
  let bg = pics.get(filename(b.p.battlefieldImage)),
    cells = "",
    tokens = "",
    figures = [],
    covered = new Set(),
    records = s.obstacleRecords || b.p.obstacleRecords || [];
  let image = (im, x, y, w, h, flip = false) =>
    '<image pointer-events="none" href="' +
    im.url +
    '" x="' +
    (flip ? -x - w : x) +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" ' +
    (flip ? 'transform="scale(-1 1)"' : "") +
    "/>";
  const hex = "0,-26 22,-14 22,14 0,26 -22,14 -22,-14";
  let scene = bg ? image(bg, 0, 0, 800, bg.h) : "";
  for (let o of records) {
    let im = pics.get(filename(o.sprite));
    if (!im || o.revealed === false) continue;
    let [x, y] = xy(o.anchor);
    for (let n of o.hexes || []) covered.add(n);
    figures.push([
      o.drawUnder ? -1 : y,
      image(im, x - 22, y + 21 - im.h, im.w, im.h),
    ]);
  }
  let reachNow = new Set(frame.reach?.move || []);
  let obs = new Set((s.obstacles || []).map((o) => o.hex));
  for (let h = 0; h < 187; h++) {
    let [x, y] = xy(h),
      block = obs.has(h) && !covered.has(h),
      selected = sel?.hex === h;
    if (h % 17 === 0 || h % 17 === 16) continue;
    if (
      $("grid").checked ||
      block ||
      selected ||
      ($("moves").checked && reachNow.has(h))
    )
      cells +=
        '<polygon transform="translate(' +
        x +
        " " +
        y +
        ')" points="' +
        hex +
        '" fill="' +
        (selected
          ? "#ffd96566"
          : block
            ? "#483e32bb"
            : $("moves").checked && reachNow.has(h)
              ? "#63e4b571"
              : bg
                ? "#0c182217"
                : "#274348") +
        '" stroke="' +
        (selected ? "#ffe387" : bg ? "#fff9de68" : "#456065") +
        '" stroke-width="' +
        (selected ? 2 : 1) +
        '"/>' +
        (block ? '<text x="' + x + '" y="' + (y + 5) + '">▧</text>' : "");
  }
  for (let u of [...st].sort((a, b) => a.alive - b.alive)) {
    if (!Number.isInteger(u.hex) || u.hex < 0 || u.hex >= 187) continue;
    let [x, y] = xy(u.hex),
      c = u.side ? "#70ceff" : "#ff9678",
      k = esc(key(u)),
      title = esc(nameOf(u) + " · " + u.alive + " · pole " + u.hex),
      im = pics.get(
        filename(
          b.frames[0].state.stacks.find((v) => v.creature === u.creature)
            ?.sprite,
        ),
      );
    let flip = u.facing ? u.facing === "left" : !!u.side,
      dx = u.traits?.doubleWide ? (u.side ? 22 : -22) : 0,
      hot = key(u) === chosen;
    let body = "";
    if (u.alive > 0 && im) {
      let scale = Math.min(1, 109 / im.h, (dx ? 90 : 76) / im.w),
        w = im.w * scale,
        h = im.h * scale;
      figures.push([
        y,
        '<g data-key="' +
          k +
          '"><title>' +
          title +
          "</title>" +
          image(im, x + dx - w / 2, y + 14 - h, w, h, flip).replace(
            'pointer-events="none"',
            'pointer-events="visiblePainted"',
          ) +
          "</g>",
      ]);
      body =
        '<polygon points="' +
        hex +
        '" fill="transparent"/><rect x="-16" y="6" width="32" height="17" rx="4" fill="#101825" stroke="' +
        (hot ? "#ffde84" : c) +
        '" stroke-width="' +
        (hot ? 2.5 : 1.5) +
        '"/><text y="19" font-size="12">' +
        esc(u.alive) +
        "</text>";
    } else if (u.alive > 0)
      body =
        '<polygon points="' +
        hex +
        '" fill="' +
        (u.side ? "#184d74" : "#853e35") +
        '" stroke="' +
        (hot ? "#ffda78" : c) +
        '" stroke-width="' +
        (hot ? 3 : 1.5) +
        '"/><text y="-4" font-size="11">' +
        esc(nameOf(u).slice(0, 4)) +
        '</text><text y="13" font-size="14">' +
        esc(u.alive) +
        "</text>";
    else if (!st.some((v) => v.alive && v.hex === u.hex))
      body =
        '<text stroke="#111" paint-order="stroke" font-size="22" y="6">†</text><circle r="10" fill="transparent"/>';
    tokens +=
      '<g data-key="' +
      k +
      '" transform="translate(' +
      x +
      " " +
      y +
      ')"><title>' +
      title +
      "</title>" +
      body +
      "</g>";
  }
  $("map").innerHTML =
    scene +
    cells +
    figures
      .sort((a, b) => a[0] - b[0])
      .map((x) => x[1])
      .join("") +
    tokens;

  $("jump").disabled = findTurn(b, i) < 0;
  $("pick").innerHTML = st
    .map(
      (u) =>
        '<option value="' +
        esc(key(u)) +
        '">' +
        (u.side ? "B" : "A") +
        (Number(u.slot) + 1) +
        " · " +
        esc(nameOf(u)) +
        " × " +
        esc(u.alive) +
        "</option>",
    )
    .join("");
  $("pick").value = chosen;
  let icon =
    sel &&
    pics.get(
      filename(
        b.frames[0].state.stacks.find((x) => x.creature === sel.creature)
          ?.sprite,
      ),
    );
  $("mini").hidden = !icon;
  if (icon) $("mini").src = icon.url;
  $("unit").textContent = sel ? nameOf(sel) : "—";
  $("unit").className = sel?.side ? "d" : "a";
  $("details").innerHTML = sel
    ? Object.entries({
        Pole: sel.hex,
        Liczebność: sel.alive,
        "HP ostatniej": sel.alive ? sel.maxHp - sel.healthLost : 0,
        "Maks. HP": sel.maxHp,
        Atak: sel.attack,
        Obrona: sel.defense,
        Szybkość: sel.speed,
        Kontrataki: sel.retaliations,
        Strzały: sel.shots,
      })
        .map(([k, v]) => "<div>" + k + "<b>" + esc(v ?? "—") + "</b></div>")
        .join("")
    : "";
  $("notes").textContent =
    (sel?.spells || [])
      .map((z) => label("sp", z.spell) + " · rundy: " + z.rounds)
      .join(", ") || "Brak aktywnych czarów";
  $("slider").value = i;
  $("step").textContent = "Akcja " + i + " / " + (b.frames.length - 1);
  $("log").textContent =
    (i
      ? (cmd[a?.command] || "Akcja") + (actor ? " · " + nameOf(actor) : "")
      : "Ustawienie początkowe") +
    (i === b.frames.length - 1
      ? b.result
        ? " · Koniec walki"
        : " · Koniec zapisu"
      : "");
  $("moves").disabled = !reachNow.size;
  $("moves").title = reachNow.size
    ? "Ruch według danych H3Cast"
    : "Brak danych o zasięgu dla tej tury";
  let upcoming = frame.next && st.find((x) => key(x) === key(frame.next));
  if (upcoming && i < b.frames.length - 1) {
    let small = document.createElement("small");
    small.textContent = "Następny: " + nameOf(upcoming);
    $("log").append(small);
  }
  for (let k of ["start", "prev"]) $(k).disabled = !i;
  for (let k of ["next", "end"]) $(k).disabled = i === b.frames.length - 1;
  $("play").disabled = b.frames.length < 2;

  return chosen;
}
