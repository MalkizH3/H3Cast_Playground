import { ringHistory } from "./equipment.js";
import { key, sides } from "./units.js";
import { locationReader } from "./location.js";
export function parse(entries) {
  const locate = locationReader(),
    history = ringHistory();
  let db = Object.create(null),
    out = [],
    active = new Map();
  for (let { kind, payload: p, source, seq } of entries) {
    const tile = locate(kind, p, source);
    history.update(source, kind, p);
    enrich({ kind, payload: p, source }, db);
    if (!kind.startsWith("battle.")) continue;
    let id = source + "|" + (kind === "battle.started" ? p.id : p.battle),
      v = active.get(id);
    if (kind === "battle.started") {
      let stacks = sides.flatMap((k, side) =>
        p[k].stacks.map((s) => ({ ...s, side, hex: s.position })),
      );
      v = {
        p: tile ? { ...p, practiceTile: tile } : p,
        source,
        heroes: Object.fromEntries(
          sides.map((k) => [
            k,
            structuredClone(db["source:" + source].get(p[k].heroId)),
          ]),
        ),
        geometry: db.geometry,
        frames: [
          {
            seq,
            state: {
              ...p,
              stacks,
              sides: { attacker: p.attacker, defender: p.defender },
            },
          },
        ],
      };
      history.begin(v);
      out.push(v);
      active.set(id, v);
    } else if (v) {
      if (kind === "battle.actionStarted") {
        v.action = p;
        v.blows = [];
        v.walk = null;
      }
      if (kind === "battle.blow" && v.action?.n === p.n) v.blows.push(p);
      if (kind === "battle.walked" && v.action?.n === p.n) v.walk = p;
      let last = v.frames.at(-1);
      if (kind === "battle.roundStarted" && p.after?.stacks) {
        last.state = p.after;
        last.roundSeq = seq;
        last.next = null;
        last.reach = null;
      }
      if (kind === "battle.turnStarted") {
        last.next = p.actor;
        last.turnSeq = seq;
        last.turnReason = p.reason;
        last.turnSource = kind;
        last.reach = null;
      }
      if (
        kind === "battle.reachRead" &&
        last.next &&
        p.reach?.stack &&
        key(last.next) === key(p.reach.stack)
      )
        last.reach = p.reach;
      if (
        kind === "battle.actionStarted" &&
        !last.next &&
        p.actor &&
        !p.actor.hero &&
        Number.isInteger(p.actor.slot)
      ) {
        last.next = p.actor;
        last.turnSeq = seq;
        last.turnReason = p.reason;
        last.turnSource = kind;
      }
      if (kind === "battle.actionResolved" && p.after?.stacks) {
        v.frames.push({
          seq,
          state: p.after,
          action: v.action,
          blows: v.blows,
          walk: v.walk,
          lines: p.lines,
        });
        v.action = null;
      }
      if (kind === "battle.ended") v.result = p;
    }
  }
  if (!out.length) throw Error("Brak walk");
  return out;
}
function enrich({ kind, payload: p, source }, db) {
  if (kind === "battle.hexGeometryRead") {
    db.geometry = p.hexes;
    return;
  }
  let heroes = (db["source:" + source] ??= new Map());
  if (kind === "state.keyframe" || kind === "hero.appeared") {
    for (let h of kind === "state.keyframe" ? p.state.heroes || [] : [p.hero])
      if (h) heroes.set(h.id, { ...h });
  } else if (kind.startsWith("hero.")) {
    let h = heroes.get(p.heroId) || {};
    if (kind === "hero.skillsChanged") h.secondarySkills = p.skills;
    if (kind === "hero.artifactsChanged")
      Object.assign(h, { artifacts: p.artifacts, backpack: p.backpack });
    if (kind === "hero.statsChanged")
      Object.assign(h, { level: p.level, primarySkills: p.primarySkills });
    if (kind === "hero.spellsChanged") {
      h.spellsKnown = p.learned;
      h.spellsFromArtifacts = p.fromArtifacts;
    }
    heroes.set(p.heroId, h);
  }
}
export async function unzip(bytes) {
  return JSON.parse(
    await new Response(
      new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
    ).text(),
  );
}

export async function readReplay(file) {
  if (file.size > 100000000) throw Error("Plik przekracza 100 MB");
  const buf = await file.arrayBuffer(),
    decode = (bytes) => JSON.parse(new TextDecoder().decode(bytes));
  let off = 15 + new DataView(buf).getUint32(11);
  if (off > buf.byteLength) throw Error("Niekompletny nagłówek");
  const head = decode(buf.slice(15, off));
  if (head.format !== "h3cast-replay") throw Error("Nieznany format");
  for (const section of head.sections) {
    const end = off + section.storedBytes;
    if (!Number.isSafeInteger(end) || end < off || end > buf.byteLength)
      throw Error("Uszkodzona sekcja");
    if (section.name === "timeline") {
      const bytes = buf.slice(off, end);
      const timeline =
        section.codec === "gzip" ? await unzip(bytes) : decode(bytes);
      if (!Array.isArray(timeline.entries))
        throw Error("Nieprawidłowa oś czasu");
      return timeline.entries;
    }
    off = end;
  }
  throw Error("Brak osi czasu");
}
