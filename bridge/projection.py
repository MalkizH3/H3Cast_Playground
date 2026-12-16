"""Independent reference for the numeric readback from H3PG_Projection."""


def field(obj, key):
    v = obj.get(key)
    return -1 if v is None else int(v) if type(v) is bool else v


def fields(obj, *keys):
    return [field(obj, k) for k in keys]


def records(obj, key, *keys):
    values = obj.get(key)
    return None if values is None else [fields(v or {}, *keys) for v in values]


def hero(q, k):
    side = q["state"].get("sides", {}).get(k) or {}
    h = side.get("hero") or {}
    skills = h.get("primarySkills") or {}
    info = (q.get("heroes") or {}).get(k) or {}
    return [
        field(q["initial"][k], "heroId"),
        *fields(skills, "attack", "defence", "spellPower", "knowledge"),
        field(h, "mana"),
        field(side, "casted"),
        records(info, "artifacts", "artifact", "spell"),
        records(info, "backpack", "artifact", "spell"),
        records(info, "secondarySkills", "skill", "level"),
        info.get("spellsKnown"),
        info.get("spellsFromArtifacts"),
    ]


def unit(u):
    return [
        *fields(
            u,
            "side",
            "slot",
            "stack",
            "hex",
            "creature",
            "alive",
            "maxHp",
            "healthLost",
            "attack",
            "defense",
            "speed",
            "shots",
            "retaliations",
        ),
        {"left": 1, "right": 0}.get(u.get("facing"), -1),
        *fields(
            u.get("traits") or {}, "waiting", "done", "defending", "doubleWide", "flyer"
        ),
        records(u, "spells", "spell", "rounds", "level"),
    ]


def projection(q):
    state = q["state"]
    units = [unit(u) for u in state["stacks"]]
    active = units.index(unit(q["actor"]))
    return {
        "turn": [
            q["seq"],
            q["index"],
            state["round"],
            q["side"],
            active,
            *fields(state, "tacticsPhase", "waitPhase"),
        ],
        "heroes": [hero(q, k) for k in ("attacker", "defender")],
        "units": units,
    }
