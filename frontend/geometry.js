export function position(b, h) {
  let g = b.geometry?.[h],
    r = Math.floor(h / 17);
  return g
    ? [+g.x, +g.y - 16]
    : [36 + (h % 17) * 44 + (r % 2 ? 0 : 22), 112 + r * 42];
}

// Replay positions are the rear hex. Facing changes during an attack,
// but the occupied pair stays on the same side of the anchor.
export function footprint(unit) {
  const h = unit?.hex;
  if (!Number.isInteger(h) || h < 0 || h >= 187) return [];
  const step = unit.side === 1 ? -1 : 1;
  const col = (h % 17) + step;
  return unit.traits?.doubleWide && col >= 1 && col <= 15 ? [h, h + step] : [h];
}
export function centerOffset(unit) {
  const [a, b] = footprint(unit);
  return b === undefined ? 0 : (b - a) * 22;
}
