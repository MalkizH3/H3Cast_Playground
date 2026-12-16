import { slots } from "./hota-assets.js";
import { siegeSprites } from "./siege.js";
import { spriteName } from "../core/units.js";
const library = new Map(),
  pics = new Map(),
  labels = {},
  missing = new Set();
const filename = (x) => String(x || "").toLowerCase();
const decoder = new TextDecoder("windows-1252");
export const baseHp = [];
async function mount(files) {
  let ordered = [
      "h3bitmap.lod",
      "h3sprite.lod",
      "h3ab_bmp.lod",
      "h3ab_spr.lod",
      "hota.lod",
      "hota_lng.lod",
    ],
    next = new Map(),
    used = [];
  for (let name of ordered) {
    let f = files.find((v) => filename(v.name) === name);
    if (!f) continue;
    const head = new DataView(await f.slice(0, 92).arrayBuffer());
    if (head.byteLength < 92 || head.getUint32(0) !== 0x4c4f4400) continue;
    let n = head.getUint32(8, true);
    if (n > 80000 || 92 + 32 * n > f.size) continue;
    if (
      name === "hota.lod" &&
      head.getUint32(12, true) &&
      (await hotIndex(f, head, n, next))
    ) {
      used.push(f.name);
      continue;
    }
    let idx = new DataView(await f.slice(92, 92 + 32 * n).arrayBuffer()),
      cnt = 0;
    for (let j = 0; j < n; j++) {
      let at = j * 32,
        k = filename(
          decoder.decode(new Uint8Array(idx.buffer, at, 16)).split("\0")[0],
        );
      let offset = idx.getUint32(at + 16, true),
        size = idx.getUint32(at + 20, true),
        z = idx.getUint32(at + 28, true);
      if (
        !/^[a-z0-9_ .-]+\.(def|pcx|txt)$/.test(k) ||
        offset + (z || size) > f.size ||
        size > 20000000
      )
        continue;
      cnt++;
      next.set(k, { f: f.slice(offset, offset + (z || size)), z, size });
    }
    if (cnt) used.push(f.name);
  }
  if (!used.length)
    throw Error("Wskaż katalog Data zawierający H3sprite.lod i H3bitmap.lod.");
  library.clear();
  sequences.clear();
  pics.clear();
  missing.clear();
  next.forEach((v, k) => library.set(k, v));
  baseHp.length = 0;
  try {
    const rows = decoder
      .decode(await bytes("crtraits.txt"))
      .split(/\r?\n/)
      .slice(2);
    for (const row of rows) {
      const fields = row.split("\t");
      if (fields[0] && /^\d+$/.test(fields[13]))
        baseHp.push(Number(fields[13]));
    }
  } catch {
    /* Optional. No HP-based equipment suggestions without local data. */
  }
  for (let type of ["ar", "sp", "ss"]) {
    labels[type] = [];
    try {
      let raw = decoder.decode(await bytes(type + "traits.txt")),
        quoted = false,
        line = "",
        lines = [];
      for (let c of raw) {
        if (c === '"') quoted = !quoted;
        if (c === "\n" && !quoted) {
          lines.push(line.split("\t")[0].trim());
          line = "";
        } else line += c;
      }
      labels[type] =
        type === "sp"
          ? [...lines.slice(5, 15), ...lines.slice(18, 78), ...lines.slice(81)]
          : lines.slice(2);
    } catch {}
  }
  return used;
}
async function bytes(k) {
  let { f, z, size } = library.get(k);
  const raw = await f.arrayBuffer();
  let arr = z
    ? await new Response(
        new Blob([raw])
          .stream()
          .pipeThrough(new DecompressionStream("deflate")),
      ).arrayBuffer()
    : raw;
  if (arr.byteLength !== size) throw Error("size");
  return new Uint8Array(arr);
}
// Local readers for the indexed LOD and D32 layouts. Format reference: Laserlicht/homm3-explorer, src/parsers.js
async function hotIndex(f, head, n, next) {
  const dict = new Map(slots),
    mask = head.getUint32(12, true),
    block = await f.slice(80, 80 + n * 32).arrayBuffer(),
    d = new DataView(block);
  let found = 0;
  for (let p = 0; p + 32 <= block.byteLength; p += 32) {
    let id = Array.from(new Uint8Array(block, p, 16), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join(""),
      k = dict.get(id);
    if (!k) continue;
    const field = (n) => (d.getUint32(p + n, true) ^ mask) >>> 0;
    let o = field(16),
      size = field(20),
      z = field(24);
    if (
      !size ||
      size > 20000000 ||
      o + (z || size) > f.size ||
      (z && d.getUint8(p + 28) !== 3)
    )
      continue;
    next.set(k, { f: f.slice(o, o + (z || size)), size, z });
    found++;
  }
  return found;
}
function d32(arr, cropped = false) {
  let d = new DataView(arr.buffer),
    u = (o) => d.getUint32(o, true);
  let field = u(0) === 0x46323350;
  if (!field && u(0) !== 0x46323344) throw Error("D32");
  let at = field ? u(16) - 40 : u(48 + 13 * u(40)),
    w = field ? u(24) : u(at + 8),
    h = field ? u(28) : u(at + 12),
    cw = field ? w : u(at + 16),
    ch = field ? h : u(at + 20),
    left = field ? 0 : d.getInt32(at + 24, true),
    top = field ? 0 : d.getInt32(at + 28, true);
  if (
    !w ||
    !h ||
    w > 2048 ||
    h > 2048 ||
    cw > 2048 ||
    ch > 2048 ||
    at + 40 + 4 * cw * ch > arr.length
  )
    throw Error("D32 size");
  let cv = document.createElement("canvas");
  cv.width = cropped ? cw : w;
  cv.height = cropped ? ch : h;
  let ctx = cv.getContext("2d"),
    im = ctx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      let a = at + 40 + 4 * (y * cw + x),
        t = 4 * ((ch - 1 - y) * cw + x);
      im.data[t] = arr[a + 2];
      im.data[t + 1] = arr[a + 1];
      im.data[t + 2] = arr[a];
      im.data[t + 3] = arr[a + 3];
    }
  ctx.putImageData(im, cropped ? 0 : left, cropped ? 0 : top);
  return { w: cv.width, h: cv.height, left, top, url: cv.toDataURL() };
}
const sequences = new Map();
function libraryFrames(k, arr) {
  let d = new DataView(arr.buffer),
    u = (o) => d.getUint32(o, true),
    groups = new Map();
  if (u(0) !== 66) return;
  for (let j = 0, p = 784; j < u(12) && j < 96; j++) {
    const n = u(p + 4),
      g = u(p);
    if (n > 200 || p + 16 + n * 17 > arr.length) break;
    if (n)
      groups.set(
        g,
        Array.from({ length: n }, (_, i) => u(p + 16 + 13 * n + 4 * i)),
      );
    p += 16 + n * 17;
  }
  const decoded = new Map();
  sequences.set(k, (g, t, loop = false) => {
    let list =
      groups.get(g) ||
      groups.get(g >= 14 ? 15 : g >= 11 ? 12 : 2) ||
      groups.get(2);
    if (!list) return;
    let o =
      list[
        Math.min(list.length - 1, Math.floor((loop ? t % 1 : t) * list.length))
      ];
    if (!decoded.has(o))
      try {
        decoded.set(o, raster(k, arr, o));
      } catch {
        decoded.set(o, null);
      }
    return decoded.get(o);
  });
}

function raster(k, arr, frameOff = 0) {
  if (
    k.endsWith(".d32") ||
    [0x46323350, 0x46323344].includes(
      new DataView(arr.buffer).getUint32(0, true),
    )
  )
    return d32(arr, k.endsWith(".def"));
  let d = new DataView(arr.buffer),
    u = (o) => d.getUint32(o, true),
    w,
    h,
    def = k.endsWith(".def"),
    pal,
    offset = 0,
    mode = 0,
    group = 0;
  if (!def) {
    w = u(4);
    h = u(8);
    pal = 12 + w * h;
    if (u(0) !== w * h && u(0) !== 3 * w * h) throw Error("pcx");
  } else {
    pal = 16;
    let ptr = 784;
    for (let j = 0; j < u(12) && j < 128; j++) {
      let g = u(ptr),
        n = u(ptr + 4);
      if (n && (!offset || g === 2)) {
        offset = u(ptr + 16 + 13 * n);
        group = g;
      }
      ptr += 16 + 17 * n;
      if (group === 2) break;
    }
    if (frameOff) offset = frameOff;
    if (!offset) throw Error("no frame");
    mode = u(offset + 4);
    w = u(offset + 16);
    h = u(offset + 20);
    offset += 32;
  }
  if (w < 1 || h < 1 || w * h > 2000000 || w > 3000 || h > 3000)
    throw Error("shape");
  let cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  let ctx = cv.getContext("2d"),
    im = ctx.createImageData(w, h),
    out = im.data;
  const overlay = !def && /^sg[a-z]{2}(?!back)/.test(k);
  let pixel = (j, id) => {
    let p = j * 4;
    if (def && id < 8) {
      if (id > 0 && id < 5) out[p + 3] = [0, 55, 90, 130, 165][id];
      return;
    }
    let l = pal + 3 * id;
    if (overlay && arr[l + 2] === 255) {
      if (arr[l] === 0 && arr[l + 1] === 255) return;
      if (arr[l] === 255 && [150, 100, 50, 0].includes(arr[l + 1])) {
        out[p + 3] = 180 - arr[l + 1];
        return;
      }
    }
    out[p] = arr[l];
    out[p + 1] = arr[l + 1];
    out[p + 2] = arr[l + 2];
    out[p + 3] = 255;
  };
  if (!def && u(0) === w * h * 3) {
    for (let j = 0; j < w * h; j++)
      out.set([arr[14 + j * 3], arr[13 + j * 3], arr[12 + j * 3], 255], 4 * j);
  } else if (!def || mode === 0) {
    for (let j = 0; j < w * h; j++) pixel(j, arr[(def ? offset : 12) + j]);
  } else if (mode <= 3) {
    for (let y = 0; y < h; y++) {
      let ptr =
        offset +
        (mode === 1
          ? u(offset + 4 * y)
          : d.getUint16(
              offset + 2 * y * (mode === 3 ? Math.ceil(w / 32) : 1),
              true,
            ));
      for (let x = 0; x < w; ) {
        let tag = d.getUint8(ptr++),
          id = mode === 1 ? tag : tag >> 5,
          n = 1 + (mode === 1 ? d.getUint8(ptr++) : tag & 31);
        if (x + n > w) throw Error("run");
        for (let j = 0; j < n; j++)
          pixel(
            y * w + x++,
            id === (mode === 1 ? 255 : 7) ? d.getUint8(ptr++) : id,
          );
      }
    }
  } else throw Error("format");
  ctx.putImageData(im, 0, 0);
  return {
    w,
    h,
    url: cv.toDataURL(),
    left: def ? d.getInt32(offset - 8, true) : 0,
    top: def ? d.getInt32(offset - 4, true) : 0,
  };
}
export function fieldName(p) {
  const name = filename(p.battlefieldImage);
  if (library.has(name) || p.siege !== "none") return name;
  const fallback = [
    "drtr",
    "des",
    "grtr",
    "sntr",
    "swmp",
    "rgh",
    "sub",
    "lava",
    "boat",
    "rgh",
    "hlmt0",
    "wstp",
  ][p.battlefield];
  return fallback ? "cmbk" + fallback + ".pcx" : name;
}
let loadId = 0;
async function loadBattle(b) {
  let serial = ++loadId;
  if (!library.size || !b) return;
  let resources = [
    ...new Set(
      [
        fieldName(b.p),
        ...b.frames.flatMap(({ state }) =>
          siegeSprites(b.p, state).map((w) => w.name),
        ),
        ...b.frames.flatMap(({ state }) =>
          state.stacks.map((u) => spriteName(b, u)),
        ),
        ...(b.p.obstacleRecords || []).map((x) => x.sprite),
        ...b.frames.flatMap((v) =>
          (v.state.obstacleRecords || []).map((x) => x.sprite),
        ),
      ]
        .filter(Boolean)
        .map(filename),
    ),
  ];
  await Promise.all(
    resources.map(async (k) => {
      if (pics.has(k) || missing.has(k)) return;
      try {
        let arr = await bytes(k),
          im = raster(k, arr);
        if (serial === loadId) {
          pics.set(k, im);
          if (k.endsWith(".def")) libraryFrames(k, arr);
        }
      } catch {
        if (serial === loadId) missing.add(k);
      }
    }),
  );

  if (serial !== loadId) return null;
  const skipped = resources.filter((k) => !pics.has(k));
  return {
    skipped,
    total: resources.length,
    fallback: fieldName(b.p) !== filename(b.p.battlefieldImage),
  };
}
function label(t, id) {
  return (
    labels[t]?.[id] ||
    { ar: "Artefakt", ss: "Umiejętność", sp: "Czar" }[t] + " #" + id
  );
}
export { filename, mount, loadBattle, pics, sequences, label };
