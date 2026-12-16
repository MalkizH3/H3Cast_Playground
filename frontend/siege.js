// Top-left positions of H3Cast wall pieces 0–17 in the 800px combat view.
// prettier-ignore
const layouts = {
  cs: [[400, 276], [400, 276], [410, 90], [403, 80], [600, 49], [569, 35], [524, 32], [489, 79], [470, 127], [477, 238], [469, 291], [512, 347], [528, 350], [602, 500], [720, 158], [720, 158], [602, 500], [557, 24]],
  rm: [[404, 271], [404, 271], [410, 77], [410, 97], [608, 46], [565, 31], [530, 57], [492, 103], [469, 186], [460, 220], [469, 309], [510, 364], [549, 451], [594, 511], [724, 189], [724, 189], [594, 511], [566, 31]],
  tw: [[401, 253], [401, 253], [410, 90], [403, 80], [615, 57], [580, 36], [547, 66], [514, 79], [488, 190], [471, 187], [475, 298], [517, 365], [547, 452], [592, 516], [726, 148], [726, 148], [592, 516], [580, 36]],
  in: [[409, 254], [409, 254], [403, 68], [403, 68], [606, 52], [569, 27], [532, 71], [502, 92], [480, 151], [477, 221], [485, 316], [522, 376], [561, 451], [595, 514], [730, 179], [730, 179], [595, 514], [569, 27]],
  nc: [[402, 262], [402, 262], [406, 77], [474, 109], [604, 58], [561, 26], [543, 66], [504, 97], [487, 164], [474, 240], [478, 323], [509, 372], [536, 445], [592, 512], [730, 164], [730, 164], [592, 512], [561, 26]],
  dn: [[396, 260], [396, 260], [283, 94], [283, 94], [608, 50], [565, 15], [523, 56], [494, 53], [477, 180], [471, 164], [471, 296], [522, 305], [559, 448], [600, 495], [732, 162], [732, 162], [600, 495], [565, 15]],
  st: [[408, 267], [408, 267], [410, 90], [410, 91], [617, 62], [568, 30], [534, 69], [499, 107], [476, 189], [478, 235], [483, 304], [511, 380], [553, 440], [586, 508], [731, 168], [731, 168], [586, 508], [568, 30]],
  fr: [[393, 253], [393, 253], [383, 95], [376, 70], [599, 62], [548, 27], [526, 80], [508, 130], [498, 184], [483, 236], [487, 306], [522, 382], [546, 441], [599, 505], [721, 178], [721, 178], [599, 505], [548, 27]],
  el: [[409, 254], [409, 254], [407, 80], [407, 80], [600, 50], [576, 28], [521, 41], [490, 97], [471, 147], [486, 232], [468, 299], [509, 346], [509, 346], [608, 505], [736, 159], [736, 159], [608, 505], [576, 28]],
  cv: [[433, 284], [433, 284], [434, 99], [414, 79], [582, 48], [575, 35], [532, 72], [491, 112], [481, 149], [477, 228], [491, 321], [521, 356], [542, 401], [630, 516], [727, 180], [727, 180], [630, 516], [575, 35]],
  fa: [[427, 281], [427, 281], [415, 80], [415, 80], [631, 56], [584, 14], [557, 65], [511, 88], [496, 185], [481, 212], [507, 318], [530, 368], [580, 459], [613, 508], [715, 156], [715, 156], [613, 508], [584, 14]],
  bu: [[406, 268], [406, 268], [415, 80], [441, 294], [629, 58], [576, 31], [550, 73], [493, 90], [484, 194], [453, 249], [471, 319], [501, 359], [571, 473], [608, 510], [703, 164], [747, 232], [616, 521], [585, 43]],
};

const levels = { fort: "Fort", citadel: "Cytadela", castle: "Zamek" };
const towns = {
  cs: "Zamek",
  rm: "Bastion",
  tw: "Forteca",
  in: "Inferno",
  nc: "Nekropolia",
  dn: "Loch",
  st: "Twierdza",
  fr: "Cytadela",
  el: "Wrota Żywiołów",
  cv: "Przystań",
  fa: "Fabryka",
  bu: "Bulwark",
};
const parts = [
  "drw1",
  "drwc",
  "moat",
  "mlip",
  "tpwl",
  "tw21",
  "wa61",
  "wa5",
  "wa41",
  "arch",
  "wa31",
  "wa2",
  "wa11",
  "tw11",
  "man1",
  "manc",
  "tw1c",
  "tw2c",
];
const depth = [
  318, 319, -3, -2, 60, 98, 145, 185, 235, 310, 365, 405, 455, 530, 320, 321,
  531, 99,
];
const segments = [6, 8, 10, 12];
export function siegeType(p) {
  const town = /^sg([a-z]{2})back\.pcx$/i
    .exec(p.battlefieldImage)?.[1]
    .toLowerCase();
  if (!layouts[town] || !Object.hasOwn(levels, p.siege)) return null;
  return { town, label: towns[town] + " · " + levels[p.siege] };
}
function hp(p, s, i) {
  return (
    s.walls?.find((w) => w.piece === i)?.hitPoints ??
    p.walls?.find((w) => w.piece === i)?.hitPoints ??
    2
  );
}
function gate(p, s) {
  if (hp(p, s, 9) === 0) return "destroyed";
  return s.gate ?? p.gate ?? "closed";
}
export function siegeStatus(p, s) {
  const type = siegeType(p);
  if (!type) return "";
  const g = gate(p, s);
  const segmentsHP = segments.map((i) => hp(p, s, i));
  return (
    type.label +
    " · Brama " +
    (g === "destroyed"
      ? "zniszczona"
      : g === "open"
        ? "otwarta"
        : g === "closed"
          ? "zamknięta"
          : "—") +
    " · Mury od góry (HP) " +
    segmentsHP.join(" / ")
  );
}
export function siegeSprites(p, s) {
  const type = siegeType(p);
  if (!type) return [];
  const { town } = type;
  const g = gate(p, s);
  const pieces = [];
  for (const [piece, base] of parts.entries()) {
    let suffix = base;
    const health = hp(p, s, piece);
    if (piece <= 3 && p.siege === "fort") continue;
    if (piece === 0 && (g === "open" || g === "destroyed")) suffix = "drw3";
    if (piece === 1 && g !== "closed") continue;
    if (segments.includes(piece) && health < 2) {
      if (health === 0 && ["fa", "bu"].includes(town)) continue;
      suffix = base.slice(0, -1) + (health === 0 ? "3" : "2");
    }
    if ([5, 13, 14].includes(piece) && health === 0)
      suffix = base.slice(0, -1) + "2";
    if (
      piece >= 15 &&
      (health === 0 || hp(p, s, [14, 13, 5][piece - 15]) === 0)
    )
      continue;
    const [x, y] = layouts[town][piece];
    pieces.push({
      piece,
      name: "sg" + town + suffix + ".pcx",
      x,
      y,
      depth: depth[piece],
      health,
    });
  }
  return pieces;
}
