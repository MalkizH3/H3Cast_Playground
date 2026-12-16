import { sides } from "./units.js";

const rings = [94, 95];
const bonus = (id) => (rings.includes(id) ? 1 : id === 96 ? 2 : 0);

// Spectator inventory snapshots can be older than the combat data. Track
// corroboration separately so neither the original inventory nor exports change.
export function ringHistory() {
  const heroes = new Map();
  function record(source, id) {
    const key = source + "|" + id;
    if (!heroes.has(key)) heroes.set(key, { seen: new Set() });
    return heroes.get(key);
  }
  function observe(source, id, items) {
    if (id == null || !Array.isArray(items)) return;
    const h = record(source, id);
    for (const slot of [6, 7]) {
      const artifact = items[slot]?.artifact;
      if (!rings.includes(artifact)) continue;
      const key = slot + ":" + artifact;
      if (h.pending?.battle.result && h.pending.before.has(key)) {
        const { battle, side } = h.pending;
        const previous = battle.heroes[side]?.artifacts;
        if (
          previous?.length === 19 &&
          previous[slot] === null &&
          !previous.some((v) => v?.artifact === artifact)
        ) {
          (battle.ringCandidates ??= []).push({ side, slot, artifact });
        }
      }
      h.seen.add(key);
    }
    if (
      h.pending?.battle.result &&
      h.pending.battle.ringCandidates?.some((c) => c.side === h.pending.side)
    )
      h.pending = null;
  }
  return {
    update(source, kind, p) {
      if (kind === "state.keyframe")
        for (const h of p.state.heroes || [])
          observe(source, h?.id, h?.artifacts);
      if (kind === "hero.appeared")
        observe(source, p.hero?.id, p.hero?.artifacts);
      if (kind === "hero.artifactsChanged")
        observe(source, p.heroId, p.artifacts);
    },
    begin(battle) {
      for (const side of sides) {
        const id = battle.p[side].heroId;
        if (id != null) {
          const h = record(battle.source, id);
          h.pending = { battle, side, before: new Set(h.seen) };
        }
      }
    },
  };
}

export function ringCorrections(q, candidates, baseHp) {
  return sides.flatMap((side) => {
    const matches = (candidates || []).filter((c) => c.side === side);
    if (matches.length !== 1) return [];
    const { slot, artifact } = matches[0];
    const items = q.heroes[side]?.artifacts;
    if (
      !items ||
      items[slot] !== null ||
      !rings.includes(artifact) ||
      ![6, 7].includes(slot)
    )
      return [];
    const units = q.initial[side].stacks.filter(
      (u) =>
        u.alive &&
        !u.traits?.siegeWeapon &&
        !u.traits?.summoned &&
        !u.traits?.cloned,
    );
    const expected = 1 + items.reduce((sum, v) => sum + bonus(v?.artifact), 0);
    if (
      new Set(units.map((u) => u.creature)).size < 2 ||
      !units.every(
        (u) =>
          u.creature >= 0 &&
          u.creature < 126 &&
          baseHp[u.creature] > 0 &&
          u.maxHp - baseHp[u.creature] === expected,
      )
    )
      return [];
    return [{ side, slot, artifact }];
  });
}

export function trainingFrame(q, corrections) {
  if (!corrections.length) return q;
  const copy = structuredClone(q);
  for (const { side, slot, artifact } of corrections) {
    copy.heroes[side].artifacts[slot] = { artifact };
    if (Array.isArray(copy.heroes[side].equipment))
      copy.heroes[side].equipment[slot] = artifact;
  }
  return copy;
}
