from .projection import projection
import threading, time, secrets


def check(q):
    if not isinstance(q, dict) or q.get("version") != 2 or q.get("ended") is not False:
        raise ValueError("frame")
    actor = q.get("actor") or {}
    if (
        q["side"] not in (0, 1)
        or actor.get("side") != q["side"]
        or not q["initial"][("attacker", "defender")[q["side"]]].get("owner")
    ):
        raise ValueError("side")
    seen = set()
    active = False
    live = set()
    stacks = q["state"]["stacks"]
    if not 1 <= len(stacks) <= 42:
        raise ValueError("count")
    for u in stacks:
        key = (u["side"], u["slot"], u["stack"])
        if key in seen:
            raise ValueError("duplicate")
        seen.add(key)
        if u["alive"] <= 0:
            continue
        if not (0 <= u["hex"] < 187 and 0 <= u["healthLost"] < u["maxHp"]):
            raise ValueError("stack")
        live.add(u["side"])
        if (
            key == (actor["side"], actor["slot"], actor["stack"])
            and actor["hex"] == u["hex"]
        ):
            active = True
    if live != {0, 1} or not active:
        raise ValueError("actor")
    return len(seen)


class Session:
    def __init__(self):
        self.web = secrets.token_urlsafe(32)
        self.native = secrets.token_urlsafe(32)
        self.lock = threading.Lock()
        self.pending = None
        self.last = time.monotonic()
        self.ready = 0
        self.mode = None
        self.existing = False

    def dispatch(self, role, route, data):
        with self.lock:
            now = time.monotonic()
            if self.pending and self.pending["until"] < now:
                self.pending = None
            if role == "engine":
                if data.get("protocol") != 2 or data.get("offline") is not True:
                    raise ValueError("offline")
                # The bundled receiver has no authority to claim game control.
                mode = data.get("mode")
                if mode != "decode-x86":
                    raise ValueError("mode")
                if route == "poll":
                    self.ready = now + 3
                    self.mode = mode
                    p = self.pending
                    if p and p["status"] == "waiting":
                        p["status"] = "received"
                        p["kind"] = mode
                        return {"ticket": p["ticket"], "frame": p["q"]}
                    return {}
                if route == "decoded" and mode == "decode-x86":
                    p = self.pending
                    if (
                        not p
                        or p["ticket"] != data["ticket"]
                        or p.get("kind") != mode
                        or p["status"] != "received"
                    ):
                        raise ValueError("ticket")
                    ok = data.get("projection") == p["expected"]
                    p["status"] = "decoded" if ok else "mismatch"
                    return {"status": p["status"]}
                raise ValueError("engine")
            self.last = now
            if route == "ping":
                return {
                    "engine": False,
                    "receiver": self.ready > now and self.mode == "decode-x86",
                    "existing": self.existing,
                }
            if route == "stage":
                count = check(data)
                ticket = secrets.token_hex(16)
                self.pending = {
                    "q": data,
                    "expected": projection(data),
                    "ticket": ticket,
                    "status": "waiting" if self.ready > now else "disconnected",
                    "until": now + 12,
                }
                return {
                    "ticket": ticket,
                    "status": self.pending["status"],
                    "count": count,
                }
            if route in ("cancel", "status"):
                p = self.pending
                if not p or p["ticket"] != data["ticket"]:
                    return {"status": "expired"}
                if route == "cancel":
                    self.pending = None
                    return {}
                return {"status": p["status"]}
            raise ValueError("route")
