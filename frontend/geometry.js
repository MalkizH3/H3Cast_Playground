export function position(b, h) {
  let g = b.geometry?.[h],
    r = Math.floor(h / 17);
  return g
    ? [+g.x, +g.y - 16]
    : [36 + (h % 17) * 44 + (r % 2 ? 0 : 22), 112 + r * 42];
}
