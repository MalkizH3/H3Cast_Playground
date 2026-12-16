import { sides } from "./units.js";
const present = (n) => Number.isInteger(n) && n >= 0;
const row = (label, value, known = true) => ({ label, value, known });
const measured = (label, value) =>
  row(label, present(value) ? String(value) : "Brak danych", present(value));

export function auditTurn(q) {
  const live = q.state.stacks.filter((u) => u.alive > 0);
  const complete = live.filter(
    (u) =>
      [u.hex, u.healthLost, u.maxHp].every(present) &&
      u.hex < 187 &&
      u.maxHp > u.healthLost,
  );
  const direct = !!q.actor && q.turnSource === "battle.turnStarted" && !q.ended;
  const rows = [
    row(
      "Aktywny oddział",
      q.ended
        ? "Koniec walki"
        : direct
          ? "Wskazany w zapisie"
          : q.actor
            ? "Z kolejnej akcji"
            : "Brak danych",
      direct,
    ),
    row(
      "Pozycja i HP",
      complete.length + " / " + live.length + " żywych oddziałów",
      complete.length === live.length && live.length > 0,
    ),
  ];
  const effects = live.flatMap((u) => u.spells || []);
  const timed =
    live.every((u) => Array.isArray(u.spells)) &&
    effects.every((s) => [s.rounds, s.level, s.spell].every(present));
  rows.push(measured("Efekty z czasem trwania", timed ? effects.length : null));
  rows.push(
    measured(
      "Przeszkody",
      Array.isArray(q.state.obstacleRecords)
        ? q.state.obstacleRecords.length
        : null,
    ),
  );
  for (const side of sides) {
    const init = q.initial[side];
    if (init.heroId === null && !init.hero) continue;
    const h = q.state.sides?.[side]?.hero;
    const data = q.heroes?.[side];
    const stats = ["attack", "defence", "spellPower", "knowledge"].every((k) =>
      present(h?.primarySkills?.[k]),
    );
    const mana = present(h?.mana) ? h.mana : "?";
    const count = (k) =>
      Array.isArray(data?.[k]) ? data[k].filter((x) => x != null).length : "?";
    const gear = count("artifacts"),
      spells = count("spellsKnown");
    const ok =
      stats &&
      present(mana) &&
      present(gear) &&
      present(spells) &&
      Array.isArray(data?.secondarySkills) &&
      Array.isArray(data?.spellsFromArtifacts) &&
      Array.isArray(data?.backpack);
    rows.push(
      row(
        init.hero?.name || (side === "attacker" ? "Atak" : "Obrona"),
        "Mana " +
          mana +
          " · artefakty " +
          gear +
          " · poznane czary " +
          spells +
          (ok ? "" : " · niepełne dane"),
        ok,
      ),
    );
  }
  return rows;
}
