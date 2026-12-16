import { parse, unzip } from "../core/replay.js";
import { freezeTurn, eligible, findTurn } from "../core/turn.js";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
let rows = [],
  frames = 0,
  count = 0,
  ended = 0;
for (const bytes of JSON.parse(readFileSync("local/replays.json", "utf8"))) {
  for (const battle of parse(await unzip(Buffer.from(bytes, "base64")))) {
    count++;
    let next = -1;
    for (let j = battle.frames.length - 1; j >= 0; j--) {
      const q = freezeTurn(battle, j);
      frames++;
      assert.equal(findTurn(battle, j), next);
      assert.notEqual(q.state, battle.frames[j].state);
      if (q.ended) ended++;
      if (eligible(q)) {
        next = j;
        rows.push(q);
      }
    }
  }
}
assert.deepEqual([count, frames, rows.length, ended], [26, 951, 631, 25]);
assert.equal(
  rows.filter((q) => q.turnSource === "battle.turnStarted").length,
  617,
);
assert.equal(
  rows.filter((q) => q.turnSource === "battle.actionStarted").length,
  14,
);
const input =
  rows
    .map((frame) =>
      JSON.stringify({ ticket: "0123456789abcdef0123456789abcdef", frame }),
    )
    .join("\n") + "\n";
const verify = spawnSync("py", ["-3.11", "-I", "tests/verify.py"], {
  input,
  encoding: "utf8",
  timeout: 90000,
});
assert.equal(verify.status, 0, verify.error?.message || verify.stderr);
console.log(verify.stdout.trim());
const host = (packet) =>
  spawnSync("dist/H3PGHost.exe", ["--test"], {
    input: packet,
    encoding: "utf8",
    timeout: 60000,
  });
let r = host(input);
assert.equal(r.status, 0, r.error?.message || r.stderr);
const results = r.stdout.trim().split(/\r?\n/);
assert.equal(results.length, rows.length);
for (let j = 0; j < rows.length; j++) {
  const q = rows[j],
    u = q.actor;
  assert.deepEqual(results[j].split(" ").map(Number), [
    q.seq,
    q.state.round,
    q.state.stacks.length,
    u.side,
    u.slot,
    u.stack,
    u.hex,
    u.alive,
    u.maxHp - u.healthLost,
  ]);
}
const invalid = [
  (q) => (q.ended = true),
  (q) => (q.actor.hex = 187),
  (q) => (q.state.stacks[0].healthLost = q.state.stacks[0].maxHp),
  (q) => q.state.stacks.push(q.state.stacks[0]),
  (q) => q.actor.alive++,
  (q) => (q.side = 1 - q.side),
  (q) => (q.version = 3),
  (q) => (q.heroes.attacker.spellsKnown = [null]),
  (q) => (q.heroes.attacker.artifacts = Array(33).fill(null)),
  (q) => q.heroes.attacker.id++,
  (q) => (q.heroes.attacker.secondarySkills = [{}]),
].map((fn) => {
  const frame = JSON.parse(JSON.stringify(rows[0]));
  fn(frame);
  return JSON.stringify({ ticket: "0123456789abcdef0123456789abcdef", frame });
});
invalid.push("{}", "{", "null", '{"ticket":false}');
r = host(invalid.join("\n") + "\n");
assert.equal(r.status, 1);
assert.match(r.stderr, /rejected 15/);
console.log({
  count,
  frames,
  eligible: rows.length,
  ended,
  rejected: invalid.length,
});
