export function locationReader() {
  const sources = new Map();
  return (kind, p, source) => {
    if (!sources.has(source))
      sources.set(source, { heroes: new Map(), monsters: new Map() });
    const { heroes, monsters } = sources.get(source);
    if (kind === "world.snapshot") {
      monsters.clear();
      for (const [index, o] of (p.objects?.objects || []).entries()) {
        const t = p.objects.templates[o.template];
        if (t?.objectClass === 54)
          monsters.set(index, { type: t.objectSubclass, ...o.position });
      }
    }
    if (kind === "mapObject.vanished") monsters.delete(p.objectIndex);
    if (kind === "state.keyframe")
      for (const h of p.state.heroes || []) if (h) heroes.set(h.id, h.position);
    if (kind === "hero.appeared" && p.hero)
      heroes.set(p.hero.id, p.hero.position);
    if (kind === "hero.positionChanged") heroes.set(p.heroId, p.to);
    if (kind !== "battle.started") return;
    if (p.practiceTile) return p.practiceTile;
    const a = heroes.get(p.attacker.heroId);
    if (!a) return;
    const near = (b) =>
      b &&
      a.level === b.level &&
      Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;
    const candidates =
      p.defender.heroId != null
        ? [heroes.get(p.defender.heroId)].filter(near)
        : [...monsters.values()].filter(
            (o) =>
              near(o) && p.defender.stacks.some((u) => u.creature === o.type),
          );
    if (candidates.length !== 1) return;
    const { x, y, level } = candidates[0];
    if (
      (level === 0 || level === 1) &&
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      x >= 1 &&
      y >= 1 &&
      x <= 248 &&
      y <= 248
    )
      return { x, y, level };
  };
}
