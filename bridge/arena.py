"""Create a dedicated, local HotA practice profile. No user maps or saved games."""

from pathlib import Path
import shutil
import re
import gzip
from struct import pack
import threading
import subprocess
from .window import drive
from .battlefield import siege_of, terrain, TEMPLATES
from .deployment import prepare
from .initiative import select_turn
from .combat import deploy, check_profile

PROFILE = "arena08"
EXE = "h3hota HD.exe"


def setup(source, folder):
    if folder.resolve() == source.resolve() or folder.resolve().is_relative_to(
        source.resolve()
    ):
        raise ValueError("Profil treningowy wymaga oddzielnego katalogu.")
    if folder.exists():
        if not (folder / ".playground").is_file() or folder.is_symlink():
            raise ValueError("Katalog treningowy jest zajęty.")
    else:
        folder.mkdir(parents=True)
        (folder / ".playground").touch()
    for sub in ("Maps", "Data", "_HD3_Data", "games"):
        if (folder / sub).resolve().parent != folder.resolve() or (
            folder / sub
        ).is_symlink():
            raise ValueError("Nieprawidłowa ścieżka w profilu treningowym.")

    def copy(rel):
        src = source / rel
        dest = folder / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        if (
            not dest.exists()
            or dest.stat().st_size != src.stat().st_size
            or src.stat().st_mtime_ns > dest.stat().st_mtime_ns
        ):
            shutil.copy2(src, dest)

    for name in (
        EXE,
        "h3hota.exe",
        "_HD3_.dll",
        "h3alloc.dll",
        "HotA.dat",
        "HotA.dll",
        "HD_HOTA.dll",
        "HD_VGL2.dll",
        "HD_SCX2.dll",
        "HD_TC2.dll",
        "HD_ES.dll",
        "HD_SOD.dll",
        "HD_WOG.dll",
        "HD_MCR.dll",
        "HD_UPD.dll",
        "HW_HOTA.dll",
        "patcher_x86.dll",
        "BINKW32.DLL",
        "binkw32new.dll",
        "MSS32.DLL",
        "MP3DEC.ASI",
        "nullmss.dll",
        "SMACKW32.DLL",
        "IFC20.dll",
        "mcp.dll",
    ):
        if (source / name).is_file():
            copy(name)
    for sub in ("Data", "_HD3_Data/Common", "_HD3_Data/Lang", "_HD3_Data/Compability"):
        for src in (source / sub).rglob("*"):
            if (
                src.is_file()
                and not src.is_symlink()
                and (
                    sub != "Data"
                    or src.suffix.lower() in (".lod", ".vid", ".snd", ".p32")
                )
            ):
                copy(src.relative_to(source))
    for name in (
        "_HD3_Data/Settings/#default#hota.ini",
        "_HD3_Data/Settings/#common.ini",
        "_HD3_Data/Mss32.dll",
        "_HD3_Data/Hss32.dll",
        "_HD3_Data/Mp3dec.asi",
    ):
        if (source / name).is_file():
            copy(name)
    for sub in ("games", "Maps", "MP3", "random_maps", "HotA_RMGTemplates"):
        (folder / sub).mkdir(exist_ok=True)
    (folder / "HotA_Settings.ini").write_text(
        "[Game Settings]\nEnable Bckgr Sounds=false\nBattle Speed=4\n"
    )
    settings = folder / "_HD3_Data/Settings"
    lines = (settings / "#default#hota.ini").read_bytes().decode("latin1").splitlines()
    opts = {
        "Graphics.v2.Mode": 2,
        "Graphics.Resolution": "800x600",
        "Main Game Full Screen": 0,
        "Show Intro": 0,
        "Sys.AutoLobbyIn": 0,
        "Network Default Name": '"Red"',
        "Update.CheckAtStart": 0,
        "UI.ClipCursor": 0,
        "Misc.BattleSaver": 0,
        "Misc.TournamentSaver": 0,
        "Autosave": 0,
        "Quick Combat": 0,
        "HD.QuickCombat": 0,
        "First Time": 0,
        "Show Combat Grid": 1,
        "Show Combat Mouse Hex": 1,
        "Music Volume": 0,
        "Sound Volume": 0,
        "Main Game Show Menu": 0,
        "AppPath": '"' + str(folder.resolve()) + '\\"',
        "Window.Position": "40, 40",
        "Sys.WriteToIniInsteadRegistry": 1,
    }
    for i, line in enumerate(lines):
        match = re.match(r"^<([^>]+)>", line)
        if match and match[1] in opts:
            lines[i] = f"<{match[1]}> = {opts[match[1]]}"
    (settings / "hota.ini").write_text("\n".join(lines) + "\n", encoding="mbcs")
    (folder / "Maps" / "Playground.h3m").write_bytes(scenario())


def checked(x, lo, hi):
    if type(x) is not int or not lo <= x <= hi:
        raise ValueError("Wartość spoza zakresu obsługiwanego przez HotA.")
    return x


def led(hero, army, cls=0):
    return dict(
        hero=hero,
        cls=cls,
        army=army,
        skills=[],
        spells=[],
        items=[None] * 16 + [(3, -1), None, None],
        stats=(0, 0, 0, 0),
    )


def training(q=None):
    if q is None:
        return [led(0, {0: (0, 20)}), led(1, {0: (84, 30)})], False, 2
    if q.get("version") != 2 or q.get("ended") is not False:
        raise ValueError("Wybierz niezakończoną bitwę.")
    if (
        not isinstance(q["state"]["stacks"], list)
        or not 2 <= len(q["state"]["stacks"]) <= 42
    ):
        raise ValueError("Nieznany skład.")
    side = checked(q["side"], 0, 1)
    siege = siege_of(q)
    actors = []
    neutral = False
    for team in (0, 1) if siege else (side, 1 - side):
        key = ("attacker", "defender")[team]
        init = q["initial"][key]
        army = {}
        for u in q["state"]["stacks"]:
            if checked(u["side"], 0, 1) != team or u["alive"] == 0:
                continue
            if (u.get("traits") or {}).get("siegeWeapon"):
                continue
            slot = checked(u["slot"], 0, 6)
            creature = checked(u["creature"], 0, 230)
            if (
                slot in army
                or any((u.get("traits") or {}).get(t) for t in ("summoned", "cloned"))
                or (
                    creature > 144
                    and creature
                    not in (
                        153,
                        154,
                        155,
                        163,
                        164,
                        169,
                        172,
                        173,
                        174,
                        175,
                        177,
                        178,
                        180,
                        181,
                        182,
                        186,
                        187,
                        194,
                        195,
                        196,
                        197,
                    )
                )
            ):
                raise ValueError("Nieobsługiwany oddział specjalny.")
            army[slot] = (creature, checked(u["alive"], 1, 65535))
        if not army:
            raise ValueError("Brak żywych oddziałów.")
        if init.get("heroId") is None and actors:
            neutral = True
            actors.append(led(1 if actors[0]["hero"] == 0 else 0, army))
            continue
        match = re.fullmatch(r"CH(\d+)[a-z]?\.def", init.get("heroSprite") or "", re.I)
        if not match:
            raise ValueError("Brak klasy bohatera.")
        a = led(checked(init["heroId"], 0, 214), army, checked(int(match[1]), 0, 23))
        h = (q.get("heroes") or {}).get(key) or {}
        stats = q["state"]["sides"][key]["hero"]["primarySkills"]
        a["stats"] = [
            checked(stats[k], 0, 99)
            for k in ("attack", "defence", "spellPower", "knowledge")
        ]
        a["skills"] = [
            (checked(v["skill"], 0, 29), checked(v["level"], 1, 3))
            for v in h.get("secondarySkills", [])
        ]
        if len(a["skills"]) > 8 or len({v[0] for v in a["skills"]}) != len(a["skills"]):
            raise ValueError("Nieprawidłowe umiejętności.")
        if len(h.get("spellsKnown", [])) > 70:
            raise ValueError("Nieprawidłowa lista czarów.")
        a["spells"] = [checked(v, 0, 69) for v in h.get("spellsKnown", [])]
        if h.get("artifacts") is not None:
            if len(h["artifacts"]) != 19:
                raise ValueError("Nieznany układ ekwipunku.")
            a["items"] = [
                None
                if v is None
                else (
                    checked(v["artifact"], 0, 165),
                    checked(v.get("spell", -1), -1, 69),
                )
                for v in h["artifacts"]
            ]
        # Machine slots are equipment in H3M. Some spectator snapshots do
        # not include equipment from the turn on which the battle happened.
        for u in q["state"]["stacks"]:
            if u["side"] == team and (u.get("traits") or {}).get("siegeWeapon"):
                machine = {146: (13, 4), 147: (15, 6), 148: (14, 5)}.get(u["creature"])
                if machine:
                    pos, art = machine
                    a["items"][pos] = (art, -1) if u["alive"] else None
        actors.append(a)
    if actors[0]["hero"] == actors[1]["hero"]:
        raise ValueError("Powtórzony bohater.")
    ground = terrain(q["initial"])
    return actors, neutral, ground


def battle_tile(q):
    t = q["initial"].get("practiceTile") if q else None
    if isinstance(t, dict):
        x, y, level = t.get("x"), t.get("y"), t.get("level")
        if (
            type(level) is int
            and level in (0, 1)
            and all(type(v) is int and 1 <= v <= 248 for v in (x, y))
        ):
            return (x, y, level)
    return None


def practice_context(q):
    if q is not None and (q.get("version") != 2 or q.get("ended") is not False):
        raise ValueError("Nieprawidłowa lub zakończona bitwa.")
    siege = siege_of(q)
    hotseat = False
    if q:
        checked(q["side"], 0, 1)
        left, right = (q["initial"][k] for k in ("attacker", "defender"))
        hotseat = (
            left.get("heroId") is not None and right.get("heroId") is not None
        ) or (
            left.get("owner") not in (None, "neutral", "")
            and right.get("owner") not in (None, "neutral", "")
            and left["owner"] != right["owner"]
        )
    # Both hands are local in Hot Seat. Keep the replay's left/right order.
    return ({**q, "side": 0} if hotseat else q), siege, hotseat


def scenario(q=None):
    q, siege, hotseat = practice_context(q)
    return encode(training(q), q is None, battle_tile(q), siege, hotseat)


def encode(rosters, demo, tile=None, siege=None, hotseat=False):
    """HotA 1.8.1 internal training encounter. Only validated numeric roster fields."""
    actors, neutral, ground = rosters
    # H3M hero and garrison templates place the visitable cell one column left of the object origin.
    tx, ty, level = (
        tile if tile is not None else ((17, 17, 0) if neutral else (18, 18, 0))
    )
    if siege:
        tx, ty = 18, 18
    dim = next(d for d in (36, 72, 108, 144, 180, 216, 252) if max(tx, ty) + 3 < d)
    cx, cy = tx + 1, ty
    remote = (dim - 5, dim - 5) if max(tx, ty) < dim - 10 else (4, 4)

    def army(slots):
        for i in range(7):
            kind, count = slots.get(i, (-1, 0))
            u16(kind)
            u16(count)

    buf = bytearray()

    def put(*vals):
        buf.extend(vals)

    def zeros(n):
        buf.extend(bytes(n))

    def u16(v):
        buf.extend(pack("<H", v & 0xFFFF))

    def u32(v):
        buf.extend(pack("<I", v & 0xFFFFFFFF))

    def string(s):
        u32(len(s))
        buf.extend(s.encode("ascii"))

    for v in (32, 10, 1, 8, 1):
        u32(v)
    put(0, 0)
    u32(12)
    u32(12)
    put(31, 0, 0)
    u32(0)
    put(1)
    u32(dim)
    put(level)  # H3M hasUnderground flag
    string("Playground")
    string("20 Pikemen vs 30 Goblins" if demo else "H3Cast practice")
    put(1, 0)
    for n, a in enumerate(actors):
        hero, cls = a["hero"], a["cls"]
        put(1 if hotseat else 1 - n, 1, 0, 0)
        u16(1 << (cls // 2))
        put(0, 0, 0, hero, 255)
        string("")
        put(0)
        u32(1)
        put(hero)
        string("")
    for _ in range(6):
        zeros(9)
        put(255)
        zeros(5)
    put(255, 255, 0)
    u32(215)
    mask = bytearray([255] * 26 + [127])
    for hero in [a["hero"] for a in actors]:
        mask[hero // 8] &= ~(1 << (hero % 8))
    buf.extend(mask)
    u32(0)
    put(0)
    zeros(31)
    u32(0)
    u32(16)
    u16(0)
    u32(-1)
    zeros(8)
    put(0)
    u32(166)
    zeros(34)
    u32(0)
    u32(215)
    zeros(215)
    for _ in range(215):
        put(1, 0)
        u32(1)
    # H3M stores a complete surface before the optional underground layer.
    for _ in range(level + 1):
        for j in range(dim * dim):
            put(ground, {1: 12, 11: 0}.get(ground, 49), 0, 0, 0, 0, (j * 7 % 5) & 3)
    u32(3 if siege else 2 + neutral)
    for a in actors:
        cls = a["cls"]
        string(f"ah{cls:02d}_e.def")
        put(255, 255, 255, 255, 255, 191, 0, 0, 0, 0, 0, 64)
        u16(3583)
        u16(3583)
        u32(34)
        u32(cls)
        put(3, 0)
        zeros(16)
    if siege:
        string(TEMPLATES[siege.faction] + ".def")
        put(255, 255, 255, 143, 7, 7, 0, 0, 0, 0, 0, 32)
        u16(3327)
        u16(3327)
        u32(98)
        u32(siege.faction)
        put(1, 0)
        zeros(16)
    elif neutral:
        string("AVCgar10.def")
        put(255, 255, 255, 255, 255, 31, 0, 0, 0, 0, 0, 64)
        u16(3583)
        u16(3327)
        u32(33)
        u32(0)
        put(0, 0)
        zeros(16)
    u32(3 if siege else 2 + neutral)
    if siege:
        put(tx + 2, ty, level)
        u32(2)
        zeros(5)
        u32(3)
        put(1, 0, int(neutral))
        if neutral:
            army(actors[1]["army"])
        put(0, 1)
        put({"fort": 8, "citadel": 24, "castle": 56}[siege.level])
        zeros(11)
        zeros(18)
        put(0)
        u32(48)
        zeros(48)
        u32(0)
        put(255, 0, 0, 0)
    for n, a in enumerate(actors):
        dummy = n and neutral
        if dummy:
            put(*remote, level)
        elif siege:
            put(cx, cy + 1 - n, level)
        elif neutral:
            put(cx, cy + 1, level)
        else:
            put(cx - 1 + n, cy, level)
        u32(n)
        zeros(5)
        u32(n + 1)
        put(n, a["hero"], 0, 0, 0, 1)
        u32(len(a["skills"]))
        for sk, lv in a["skills"]:
            put(sk, lv)
        put(1)
        army({0: (0, 1)} if dummy else a["army"])
        put(0, 1)
        for item in a["items"]:
            art, spell = item or (-1, -1)
            u16(art)
            u16(spell)
        u16(0)
        put(255, 0, 255, 1)
        bits = bytearray(9)
        for sp in a["spells"]:
            bits[sp // 8] |= 1 << (sp % 8)
        buf.extend(bits)
        put(1, *a["stats"])
        zeros(16)
        put(0, 0)
        u32(1)
    if neutral and not siege:
        put(cx, cy, level)
        u32(2)
        zeros(5)
        u32(1)
        army(actors[1]["army"])
        put(0)
        zeros(8)
    u32(0)
    zeros(124)
    return gzip.compress(buf, mtime=0)


class Arena:
    def __init__(self, source, folder):
        self.source = source
        self.folder = folder
        self.child = None
        self.lock = threading.Lock()
        self.cancel = threading.Event()
        self.state = "idle"
        self.error = ""
        self.busy = False
        self.lease = None
        self.placement = None
        self.hotseat = False
        self.siege = None

    def _profile(self):
        import msvcrt

        if self.lease is None:
            self.folder.parent.mkdir(parents=True, exist_ok=True)
            lease = (self.folder.parent / ".arena08.lock").open("a+b")
            try:
                msvcrt.locking(lease.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError:
                lease.close()
                raise ValueError("Inny starter korzysta z okna treningowego.")
            self.lease = lease
        try:
            setup(self.source, self.folder)
        except Exception:
            self.lease.close()
            self.lease = None
            raise
        if any(
            f.name != "Playground.h3m" for f in (self.folder / "Maps").rglob("*.h3m")
        ):
            raise ValueError("Folder treningowy zawiera obce scenariusze.")

    def _open(self):
        self.child = subprocess.Popen(
            [str(self.folder / EXE)],
            cwd=self.folder,
            stdin=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
        )

    def warm(self):
        self._profile()
        self._open()

    def status(self):
        with self.lock:
            if (
                not self.busy
                and self.child
                and self.child.poll() is not None
                and self.state == "ready"
            ):
                self.state = "idle"
            return {
                "state": self.state,
                "error": self.error,
                "busy": self.busy,
                "hotseat": self.hotseat,
                "siege": self.siege,
                "placement": self.placement if self.state == "ready" else None,
            }

    def start(self, data):
        if data.get("mode") == "demo":
            q = None
        elif data.get("mode") == "replay" and isinstance(data.get("frame"), dict):
            q = data["frame"]
        else:
            raise ValueError("mode")
        q, siege, hotseat = practice_context(q)
        rosters = training(q)
        deployment = None
        machines = bool(
            q
            and any(
                (u.get("traits") or {}).get("siegeWeapon") and u["alive"]
                for u in q["state"]["stacks"]
            )
        )
        if q and not siege and not machines and data.get("deploy") is True:
            skip = data.get("skipTactics", True) is True
            rows, added = prepare(q, rosters, skip, hotseat)
            deployment = (
                rows,
                added,
                skip,
                select_turn(q, rows, hotseat) if skip else None,
            )
        plan = encode(rosters, q is None, battle_tile(q), siege, hotseat)
        neutral = rosters[1]
        with self.lock:
            if self.busy:
                return
            if (
                self.state in ("ready", "error")
                and self.child
                and self.child.poll() is None
            ):
                self.error = (
                    "Zamknij poprzednie okno treningowe HotA i spróbuj ponownie."
                )
                self.state = "error"
                return
            self.cancel.clear()
            self.state = "preparing"
            self.error = ""
            self.busy = True
            self.placement = None
            self.hotseat = hotseat
            self.siege = siege.level if siege else None
            threading.Thread(
                target=self._run,
                args=(plan, neutral, deployment, siege, hotseat),
                daemon=True,
            ).start()

    def _run(self, plan, neutral, deployment, siege, hotseat):
        def notify(stage):
            with self.lock:
                self.state = stage

        try:
            fresh = self.child is None or self.child.poll() is not None
            if fresh:
                self._profile()
            if deployment:
                check_profile(self.folder)
            path = self.folder / "Maps" / "Playground.h3m"
            tmp = path.with_suffix(".tmp")
            tmp.write_bytes(plan)
            tmp.replace(path)
            if self.cancel.is_set():
                raise ValueError("Anulowano trening.")
            if fresh:
                self._open()
            drive(
                self.child,
                neutral,
                notify,
                self.cancel,
                stop_at_world=bool(deployment),
                hotseat=hotseat,
                assault=bool(siege),
            )
            if deployment:
                notify("deploying")
                rows, added, skip, turn = deployment
                result = deploy(
                    self.child,
                    self.folder,
                    rows,
                    self.cancel,
                    skip,
                    turn,
                    hotseat=hotseat,
                )
                with self.lock:
                    self.placement = {
                        **result,
                        "trainingTactics": added,
                        "skipTactics": skip,
                    }
            notify("ready")
        except Exception as exc:
            with self.lock:
                self.state = "error"
                self.error = (
                    str(exc)
                    if isinstance(exc, ValueError)
                    else "Nie udało się uruchomić profilu treningowego. Sprawdź pliki instalacji i dostęp do katalogu."
                )
        finally:
            with self.lock:
                self.busy = False
