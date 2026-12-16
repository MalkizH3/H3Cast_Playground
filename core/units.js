export const sides = ["attacker", "defender"],
  key = (s) => s.side + ":" + s.slot;
function original(b, s) {
  return b.p[sides[s.side]]?.stacks?.find((u) => u.creature === s.creature);
}
export function spriteName(b, s) {
  return (
    s.sprite ||
    original(b, s)?.sprite ||
    b.frames[0].state.stacks.find((u) => u.creature === s.creature)?.sprite
  );
}
export function unitName(b, s) {
  return (
    s.name ||
    original(b, s)?.name ||
    b.frames[0].state.stacks.find((x) => x.creature === s.creature)?.name ||
    "ID " + s.creature
  );
}
