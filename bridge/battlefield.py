"""Field terrain and HotA town encounter settings for offline practice."""

from dataclasses import dataclass
import re

# The replay townId is the map object's identifier, not the town faction.
TOWNS = ("cs", "rm", "tw", "in", "nc", "dn", "st", "fr", "el", "cv", "fa", "bu")
TEMPLATES = (
    "AVCcasx0",
    "AVCramx0",
    "AVCtowx0",
    "AVCinfx0",
    "AVCnecx0",
    "AVCdunx0",
    "AVCstrx0",
    "AVCftrx0",
    "avchforx",
    "AVCcovf0",
    "AVCfacF0",
    "AVCbulF0",
)
TERRAIN = {
    "drdd": 0,
    "drmt": 0,
    "drtr": 0,
    "des": 1,
    "deu": 1,
    "dun": 1,
    "grmt": 2,
    "grtr": 2,
    "snmt": 3,
    "sntr": 3,
    "ice": 3,
    "swdv": 4,
    "swhl": 4,
    "swmp": 4,
    "rgh": 5,
    "sub": 6,
    "lava": 7,
    "lvst": 7,
    "hlmt0": 10,
    "wstp": 11,
}


def terrain(initial):
    value = initial.get("battlefield")
    if type(value) is int and value in (*range(8), 10, 11):
        return value
    image = str(initial.get("battlefieldImage") or "").lower()
    return TERRAIN.get(image.removeprefix("cmbk").removesuffix(".pcx"), 2)


@dataclass(frozen=True)
class Siege:
    faction: int
    level: str


def siege_of(q):
    if not q or q["initial"].get("siege") == "none":
        return None
    initial = q["initial"]
    level = initial.get("siege")
    image = str(initial.get("battlefieldImage") or "").lower()
    match = re.fullmatch(r"sg([a-z]{2})back\.pcx", image)
    if level not in ("fort", "citadel", "castle") or not match or match[1] not in TOWNS:
        raise ValueError("Nie rozpoznano fortyfikacji miasta.")
    return Siege(TOWNS.index(match[1]), level)
