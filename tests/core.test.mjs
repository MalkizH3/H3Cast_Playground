import test from "node:test";
import assert from "node:assert/strict";
import { parse, readReplay } from "../core/replay.js";
import { freezeTurn, eligible, findTurn } from "../core/turn.js";
const a = { side: 0, slot: 0, stack: 0, position: 30, alive: 2 };
const d = { side: 1, slot: 0, stack: 21, position: 10, alive: 1 };
const entry = (kind, payload, seq) => ({
  kind: "battle." + kind,
  payload: { battle: "id", ...payload },
  seq,
  source: "player:red",
});
function sample() {
  return parse([
    entry(
      "started",
      {
        id: "id",
        attacker: { owner: "red", stacks: [a] },
        defender: { owner: "blue", stacks: [d] },
      },
      1,
    ),
    entry("turnStarted", { actor: a }, 2),
    entry("actionStarted", { actor: a, n: 1 }, 3),
    entry("actionResolved", { n: 1, after: { round: 0, stacks: [a, d] } }, 4),
    entry(
      "roundStarted",
      { after: { round: 1, stacks: [{ ...a, hex: 22 }, d] } },
      5,
    ),
    entry("turnStarted", { actor: a }, 6),
  ])[0];
}
test("stan przed ruchem uwzględnia zmianę rundy", () => {
  const b = sample(),
    s = freezeTurn(b, 1);
  assert.equal(s.state.round, 1);
  assert.equal(s.actor.hex, 22);
  assert.equal(s.seq, 6);
  assert.equal(s.roundSeq, 5);
  assert.equal(findTurn(b, 0), 1);
  s.actor.hex = 7;
  assert.equal(b.frames[1].state.stacks[0].hex, 22);
});
test("ukończona walka wykluczona", () => {
  let b = sample();
  b.result = { winner: 1 };
  assert.equal(eligible(freezeTurn(b, 1)), false);
  assert.equal(findTurn(b, 0), -1);
});
test("brak walk i niepełny plik", async () => {
  assert.throws(() => parse([]));
  await assert.rejects(readReplay(new Blob([new Uint8Array(2)])));
});

import { auditTurn } from "../core/audit.js";
test("odczyt zerowy różni się od braku danych", () => {
  const q = freezeTurn(sample(), 0);
  q.state.stacks.forEach((u) => {
    u.spells = [];
    u.maxHp = 1;
    u.healthLost = 0;
  });
  q.state.obstacleRecords = [];
  const rows = auditTurn(q);
  assert.equal(rows[2].value, "0");
  assert.equal(rows[3].value, "0");
  assert.ok(rows[1].known);
  delete q.state.stacks[0].spells;
  delete q.state.stacks[0].healthLost;
  delete q.state.obstacleRecords;
  q.turnSource = "battle.actionStarted";
  const unknown = auditTurn(q);
  assert.ok(unknown.slice(0, 4).every((r) => !r.known));
});
