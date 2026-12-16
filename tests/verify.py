"""Compare every native projection with the Python reference in a batch."""

import sys, subprocess, json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from bridge.projection import projection
from bridge.arena import scenario, training, practice_context
from bridge.deployment import prepare
from bridge.initiative import select_turn
import gzip

raw = sys.stdin.buffer.read()
proc = subprocess.run(
    [str(root / "dist/H3PGHost.exe"), "--dump"],
    input=raw,
    stdout=subprocess.PIPE,
    timeout=60,
    check=True,
)
n = 0
for packet, line in zip(raw.splitlines(), proc.stdout.splitlines(), strict=True):
    q = json.loads(packet)["frame"]
    expected = projection(q)
    q, siege, hotseat = practice_context(q)
    actors, neutral, ground = training(q)
    rawmap = gzip.decompress(scenario(q))
    assert rawmap.startswith(bytes([32, 0, 0, 0, 10])) and rawmap.endswith(bytes(128))
    for j, a in enumerate(actors):
        stacks = {
            u["slot"]: (u["creature"], u["alive"])
            for u in q["state"]["stacks"]
            if u["alive"] and u["side"] == (j ^ q["side"])
        }
        assert a["army"] == stacks

    targets, _ = prepare(q, (actors, neutral, ground), hotseat=hotseat)
    default_targets, _ = prepare(q, training(q), skip=True, hotseat=hotseat)
    assert targets == default_targets
    selected = select_turn(q, targets, hotseat)
    if not q["state"]["tacticsPhase"]:
        assert [u for u in targets if u.side == selected.side][
            selected.index
        ].slot == q["actor"]["slot"] and selected.round == q["state"]["round"]
    expected_hex = {
        (s["side"] ^ q["side"], s["slot"]): s["hex"]
        for s in q["state"]["stacks"]
        if s["alive"]
    }
    assert len(targets) == len(expected_hex)
    for t in targets:
        h = expected_hex[t.side, t.slot]
        original = {h}
        if t.wide:
            original.add(h + (-1 if (t.side ^ q["side"]) else 1))
        assert set(t.cells(t.hex)) == original
    received = json.loads(line)
    n += 1
    for name in ("turn", "heroes", "units"):
        assert expected[name] == received[name], (n, name)
assert n > 0
print("Verified all projected fields and training rosters / target hexes:", n)
