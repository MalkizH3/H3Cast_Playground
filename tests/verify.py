"""Compare every native projection with the Python reference in a batch."""

import sys, subprocess, json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from bridge.projection import projection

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
    expected = projection(json.loads(packet)["frame"])
    received = json.loads(line)
    n += 1
    for name in ("turn", "heroes", "units"):
        assert expected[name] == received[name], (n, name)
assert n > 0
print("Verified all projected fields:", n)
