// Equal-area sampling avoids the compressed center line of nested parametric hearts.
// Best-candidate spacing keeps every photo separate, including around the lower tip.
export function heartLayout(count) {
  let seed = 72941;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const inside = (x, y) => (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0;
  function candidate() {
    for (;;) {
      const x = random() * 2.28 - 1.14, y = random() * 2.25 - 1;
      if (inside(x, y)) return { x: x * 530, y: -(y - .12) * 530 };
    }
  }
  const points = [];
  for (let index = 0; index < count; index++) {
    let best, clearance = -1;
    for (let attempt = 0; attempt < 48; attempt++) {
      const point = candidate();
      let nearest = Infinity;
      for (const previous of points) nearest = Math.min(nearest, (point.x - previous.x) ** 2 + (point.y - previous.y) ** 2);
      if (nearest > clearance) { best = point; clearance = nearest; }
    }
    // A shallow curved volume, rather than several stacked copies of the outline.
    const bulge = Math.max(0, 1 - (best.x / 620) ** 2 - (best.y / 630) ** 2);
    points.push({ ...best, z: best.x * .07 + bulge * 75 + (random() - .5) * 38 });
  }
  return points;
}
