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
                mode = data.get("mode", "game")
                if mode not in ("game", "decode-x86"):
                    raise ValueError("mode")
                if route == "poll":
                    if (
                        mode == "decode-x86"
                        and self.mode == "game"
                        and self.ready > now
                    ):
                        return {}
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
                    q = p["q"]
                    u = q["actor"]
                    actual = [u[k] for k in ("side", "slot", "stack", "hex")]
                    ok = (
                        data.get("seq") == q["seq"]
                        and data.get("round") == q["state"]["round"]
                        and data.get("active") == actual
                        and data.get("count") == len(q["state"]["stacks"])
                        and data.get("alive") == u["alive"]
                        and data.get("hp") == u["maxHp"] - u["healthLost"]
                    )
                    p["status"] = "decoded" if ok else "mismatch"
                    return {"status": p["status"]}
                if route == "ack" and mode == "game":
                    p = self.pending
                    if (
                        not p
                        or p.get("kind") != "game"
                        or p["ticket"] != data["ticket"]
                        or p["status"] != "received"
                    ):
                        raise ValueError("ticket")
                    q = p["q"]
                    ref = q["actor"]
                    p["status"] = (
                        "playing"
                        if (
                            data.get("control") is True
                            and data.get("battle") == q["id"]
                            and data.get("seq") == q["seq"]
                            and data.get("active")
                            == [ref["side"], ref["slot"], ref["stack"], ref["hex"]]
                            and data.get("round") == q["state"]["round"]
                        )
                        else "mismatch"
                    )
                    return {"status": p["status"]}
                raise ValueError("engine")
            self.last = now
            if route == "ping":
                return {
                    "engine": self.ready > now and self.mode == "game",
                    "receiver": self.ready > now and self.mode == "decode-x86",
                    "existing": self.existing,
                }
            if route == "stage":
                count = check(data)
                ticket = secrets.token_hex(16)
                self.pending = {
                    "q": data,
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
