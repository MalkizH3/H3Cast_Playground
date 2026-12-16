import { key } from "./units.js";
function sideOf(b) {
  return b.p.defender.owner && b.p.defender.owner === b.source.split(":")[1]
    ? 1
    : 0;
}
function actorOf(f) {
  return (
    f.next &&
    f.state.stacks.find(
      (s) => s.alive > 0 && key(s) === key(f.next) && s.stack === f.next.stack,
    )
  );
}
export function freezeTurn(b, i) {
  const f = b.frames[i],
    actor = actorOf(f),
    side = sideOf(b);
  let ended = !!(i === b.frames.length - 1 && b.result);
  return structuredClone({
    version: 2,
    source: b.source,
    id: b.p.id,
    index: i,
    seq: f.turnSeq ?? f.seq,
    turnSource: f.turnSource,
    turnReason: f.turnReason,
    boundarySeq: f.seq,
    roundSeq: f.roundSeq,
    initial: b.p,
    heroes: b.heroes,
    state: f.state,
    actor,
    side,
    ended,
    reach: f.reach,
    unverified: ["rng", "turnQueue", "nativeEffects"],
  });
}
export function eligible(q) {
  return (
    !q.ended &&
    q.actor &&
    q.actor.side === q.side &&
    q.state.stacks.some((u) => u.side !== q.side && u.alive > 0)
  );
}

export function findTurn(b, i) {
  const side = sideOf(b);
  return b.frames.findIndex(
    (f, j) =>
      j > i &&
      !(b.result && j === b.frames.length - 1) &&
      actorOf(f)?.side === side &&
      f.state.stacks.some((s) => s.alive > 0 && s.side !== side),
  );
}
