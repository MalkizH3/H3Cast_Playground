export const sides = ["attacker", "defender"],
  key = (s) => s.side + ":" + s.slot;
export function unitName(b, s) {
  return (
    s.name ||
    b.frames[0].state.stacks.find((x) => x.creature === s.creature)?.name ||
    "ID " + s.creature
  );
}
