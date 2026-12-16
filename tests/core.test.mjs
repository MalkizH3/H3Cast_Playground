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

import { footprint, centerOffset } from "../frontend/geometry.js";
import { siegeSprites, siegeStatus } from "../frontend/siege.js";
import { spriteName } from "../core/units.js";
test("obie połowy dużego oddziału pozostają na miejscu po obrocie", () => {
  for (const side of [0, 1])
    for (const facing of ["left", "right"]) {
      const u = { side, hex: 90, traits: { doubleWide: true }, facing };
      assert.deepEqual(footprint(u), [90, side ? 89 : 91]);
      assert.equal(centerOffset(u), side ? -22 : 22);
    }
  assert.deepEqual(
    footprint({ side: 1, hex: 18, traits: { doubleWide: true } }),
    [18],
  );
  assert.deepEqual(
    footprint({ side: 0, hex: 15, traits: { doubleWide: true } }),
    [15],
  );
  assert.deepEqual(footprint({ side: 1, hex: 90 }), [90]);
  assert.deepEqual(footprint(null), []);
});
test("grafika jednostki z początku walki po aktualizacji rundy", () => {
  const b = sample();
  b.p.attacker.stacks = [{ creature: 99, sprite: "Test.def" }];
  assert.equal(spriteName(b, { side: 0, creature: 99 }), "Test.def");
});
test("oblężenie Przystani, zniszczenie muru i otwarcie bramy", () => {
  const p = {
    siege: "fort",
    townId: 5,
    battlefieldImage: "SGCVBACK.PCX",
    gate: "closed",
    walls: [{ piece: 6, hitPoints: 2 }],
  };
  const piece = (s, i) => siegeSprites(p, s).find((w) => w.piece === i)?.name;
  assert.equal(piece({}, 6), "sgcvwa61.pcx");
  assert.equal(
    piece({ walls: [{ piece: 6, hitPoints: 1 }] }, 6),
    "sgcvwa62.pcx",
  );
  const after = { walls: [{ piece: 6, hitPoints: 0 }] };
  assert.equal(piece(after, 6), "sgcvwa63.pcx");
  assert.match(siegeStatus(p, after), /0 \/ 2 \/ 2 \/ 2/);
  assert.equal(piece({}, 2), undefined);
  p.siege = "castle";
  assert.equal(piece({}, 2), "sgcvmoat.pcx");
  assert.equal(piece({}, 0), "sgcvdrw1.pcx");
  assert.equal(piece({ gate: "open" }, 0), "sgcvdrw3.pcx");
  assert.equal(piece({ gate: "open" }, 1), undefined);
  assert.deepEqual(siegeSprites({ ...p, siege: "none" }, {}), []);
});

import {
  ringHistory,
  ringCorrections,
  trainingFrame,
} from "../core/equipment.js";
test("pierścień wymaga dwóch odczytów i zgodnego bonusu HP, kopia treningowa zachowuje oryginał", () => {
  const items = Array(19).fill(null);
  items[9] = { artifact: 96 };
  const battle = {
    source: "player:blue",
    p: {
      attacker: {
        heroId: 22,
        stacks: [
          { creature: 0, alive: 4, maxHp: 13 },
          { creature: 1, alive: 1, maxHp: 23 },
        ],
      },
      defender: {},
    },
    heroes: { attacker: { artifacts: items } },
  };
  const h = ringHistory(),
    visible = [...items];
  visible[7] = { artifact: 95 };
  const observe = (source) =>
    h.update(source, "hero.appeared", { hero: { id: 22, artifacts: visible } });
  observe(battle.source);
  h.begin(battle);
  battle.result = {};
  observe("player:red");
  assert.equal(battle.ringCandidates, undefined);
  observe(battle.source);
  const q = { heroes: battle.heroes, initial: battle.p };
  assert.deepEqual(ringCorrections(q, battle.ringCandidates, [10, 21]), []);
  const changes = ringCorrections(q, battle.ringCandidates, [10, 20]);
  assert.deepEqual(changes, [{ side: "attacker", slot: 7, artifact: 95 }]);
  assert.equal(
    trainingFrame(q, changes).heroes.attacker.artifacts[7].artifact,
    95,
  );
  assert.equal(items[7], null);
  const noPrior = ringHistory();
  delete battle.ringCandidates;
  noPrior.begin(battle);
  for (let i = 0; i < 2; i++)
    noPrior.update(battle.source, "hero.appeared", {
      hero: { id: 22, artifacts: visible },
    });
  assert.equal(battle.ringCandidates, undefined);
});

import { locationReader } from "../core/location.js";
test("pole walki wymaga tego samego poziomu bohatera i celu", () => {
  const read = locationReader();
  const battle = {
    attacker: { heroId: 1 },
    defender: { heroId: null, stacks: [{ creature: 17 }] },
  };
  const target = { x: 66, y: 103 };
  read(
    "world.snapshot",
    {
      objects: {
        templates: [{ objectClass: 54, objectSubclass: 17 }],
        objects: [0, 1].map((level) => ({
          template: 0,
          position: { ...target, level },
        })),
      },
    },
    "blue",
  );
  for (const level of [0, 1]) {
    read(
      "hero.positionChanged",
      { heroId: 1, to: { x: 65, y: 103, level } },
      "blue",
    );
    assert.deepEqual(read("battle.started", battle, "blue"), {
      ...target,
      level,
    });
  }
  battle.defender.heroId = 2;
  read(
    "hero.positionChanged",
    { heroId: 2, to: { ...target, level: 0 } },
    "blue",
  );
  assert.equal(read("battle.started", battle, "blue"), undefined);
  read(
    "hero.positionChanged",
    { heroId: 2, to: { ...target, level: 1 } },
    "blue",
  );
  assert.deepEqual(read("battle.started", battle, "blue"), {
    ...target,
    level: 1,
  });
});
