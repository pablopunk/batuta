/**
 * Batuta's candidate marks: the shipped icon's Stage Manager strip, three windows and baton, redrawn as dotted glass.
 * Each direction has glass shapes for the app icon, on a 100-unit tile, and a dotted mark for the menu bar, on a
 * 32-unit box (the pixels of 16 pt at 2x) plus a simpler 26-unit one, built from the cells of one dot grid.
 */

const DOT = 2.5;
const PITCH = 3;

function round(value) {
  return Number(value.toFixed(3));
}

function pathOf(points) {
  return `M${points.map(({ x, y }) => `${round(x)} ${round(y)}`).join('L')}Z`;
}

function bounds(points) {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

function roundedRect(left, top, width, height, radius) {
  const corners = [
    [left + width - radius, top + radius, -90],
    [left + width - radius, top + height - radius, 0],
    [left + radius, top + height - radius, 90],
    [left + radius, top + radius, 180],
  ];
  return corners.flatMap(([cx, cy, start]) =>
    Array.from({ length: 9 }, function cornerPoint(_, index) {
      const a = ((start + (index * 90) / 8) * Math.PI) / 180;
      return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
    }),
  );
}

/** The shipped artwork (assets/icon-source) is drawn in an 824-unit view box that starts at 100. */
const SHIPPED_UNITS_PER_TILE_UNIT = 8.24;
const fromShipped = (value) => (value - 100) / SHIPPED_UNITS_PER_TILE_UNIT;

function shippedRect([x, y, width, height, radius]) {
  const size = (value) => value / SHIPPED_UNITS_PER_TILE_UNIT;
  return roundedRect(fromShipped(x), fromShipped(y), size(width), size(height), size(radius));
}

/** Icon Composer draws the shipped baton layer at this scale, about the tile's center. */
const SHIPPED_BATON_SCALE = 0.68;
const batonPoint = (x, y) => ({ x: 50 + (fromShipped(x) - 50) * SHIPPED_BATON_SCALE, y: 50 + (fromShipped(y) - 50) * SHIPPED_BATON_SCALE });
const batonRadius = (strokeWidth) => (strokeWidth / 2 / SHIPPED_UNITS_PER_TILE_UNIT) * SHIPPED_BATON_SCALE;

function arc(radius, center, from, to, steps = 12) {
  return Array.from({ length: steps + 1 }, function arcStation(_, index) {
    const a = from + ((to - from) * index) / steps;
    return [center + radius * Math.cos(a), radius * Math.sin(a)];
  });
}

/** The shipped baton: a thick grip and a thin shaft, each a straight line with round ends, as one outline. */
function baton(butt, tip, gripEnd, { grip, shaft }) {
  const length = Math.hypot(tip.x - butt.x, tip.y - butt.y);
  const gripLength = Math.hypot(gripEnd.x - butt.x, gripEnd.y - butt.y);
  const along = { x: (tip.x - butt.x) / length, y: (tip.y - butt.y) / length };
  const at = (s, h) => ({ x: butt.x + along.x * s - along.y * h, y: butt.y + along.y * s + along.x * h });
  const stations = [
    ...arc(grip, 0, Math.PI, Math.PI / 2),
    ...arc(grip, gripLength, Math.PI / 2, Math.asin(shaft / grip)),
    ...arc(shaft, length, Math.PI / 2, 0),
  ];
  const upper = stations.map(([s, h]) => at(s, -h));
  const lower = stations.map(([s, h]) => at(s, h));
  return [...upper, ...lower.slice(1, -1).reverse()];
}

function scaled(points, factor, center) {
  return points.map(({ x, y }) => ({ x: center.x + (x - center.x) * factor, y: center.y + (y - center.y) * factor }));
}

/** Moves every shape together so their bounds sit on the tile's center. */
function centered(shapes, center = { x: 50, y: 50 }) {
  const all = bounds(shapes.flatMap(({ points }) => points));
  const dx = center.x - (all.left + all.right) / 2;
  const dy = center.y - (all.top + all.bottom) / 2;
  return shapes.map(function placedShape({ points, light, ...shape }) {
    const moved = points.map(({ x, y }) => ({ x: x + dx, y: y + dy }));
    const box = bounds(moved);
    const placedLight = light ? light.map((value, index) => value + (index % 2 ? dy : dx)) : [box.left, box.top, box.right, box.bottom];
    return { ...shape, path: pathOf(moved), light: placedLight };
  });
}

const WINDOWS = [
  { rect: [375, 308, 320, 218, 30], opacity: 0.6 },
  { rect: [500, 385, 320, 218, 30], opacity: 0.8 },
  { rect: [420, 498, 320, 218, 30], opacity: 0.97 },
];
const STRIP_ROWS = [300, 457, 614];

function windowShapes(factor = 1) {
  const all = bounds(WINDOWS.flatMap(({ rect }) => shippedRect(rect)));
  const middle = { x: (all.left + all.right) / 2, y: (all.top + all.bottom) / 2 };
  return WINDOWS.map(({ rect, opacity }) => ({ points: scaled(shippedRect(rect), factor, middle), opacity, shadow: true }));
}

function stripShapes() {
  return STRIP_ROWS.flatMap((y) => [
    { points: shippedRect([200, y, 92, 80, 20]), opacity: 0.55 },
    { points: shippedRect([236, y + 30, 92, 80, 20]), opacity: 0.95, shadow: true },
  ]);
}

function batonShape() {
  const butt = batonPoint(470, 840);
  const tip = batonPoint(800, 190);
  const points = baton(butt, tip, batonPoint(547, 688.4), { grip: batonRadius(80), shaft: batonRadius(44) });
  return { points, opacity: 0.92, shadow: true, light: [tip.x, tip.y, butt.x, butt.y] };
}

/**
 * Dots on a grid of PITCH cells. Layers go from back to front, each a list of cell rects [column, row, width, height].
 * A layer hides the cells under the layers in front of it and the ring of cells around them, so shapes never touch.
 */
function cellDots(box, layers) {
  const key = (column, row) => `${column},${row}`;
  const cellsOf = (rects) => rects.flatMap(([column, row, width, height]) => Array.from({ length: width * height }, (_, index) => [column + (index % width), row + Math.floor(index / width)]));
  const covered = new Set();
  const visible = [];
  for (const rects of layers.toReversed()) {
    const cells = cellsOf(rects);
    visible.push(...cells.filter(([column, row]) => !covered.has(key(column, row))));
    for (const [column, row] of cells) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) covered.add(key(column + dx, row + dy));
  }
  const used = bounds(visible.map(([column, row]) => ({ x: column, y: row })));
  const offset = (first, last) => (box - (last - first) * PITCH - DOT) / 2 + DOT / 2 - first * PITCH;
  const [left, top] = [offset(used.left, used.right), offset(used.top, used.bottom)];
  return { box, dots: visible.map(([column, row]) => ({ x: round(left + column * PITCH), y: round(top + row * PITCH), r: DOT / 2 })) };
}

function classicDirection() {
  return {
    key: 'classic',
    name: 'Today’s icon, dotted',
    note: 'The shipped strip, three windows and baton, as dotted glass on the shipped blue.',
    glass: centered([...stripShapes(), ...windowShapes(), batonShape()]),
    dots: {
      full: cellDots(32, [[[0, 1, 2, 2], [0, 4, 2, 2], [0, 7, 2, 2]], [[3, 0, 5, 4]], [[5, 2, 5, 4]], [[3, 5, 5, 4]]]),
      small: cellDots(26, [[[0, 0, 1, 2], [0, 3, 1, 2], [0, 6, 1, 2]], [[2, 0, 4, 3]], [[4, 2, 4, 3]], [[2, 4, 4, 3]]]),
    },
  };
}

function windowsDirection() {
  return {
    key: 'windows',
    name: 'Three windows',
    note: 'Only the shipped three windows, larger, as dotted glass on the shipped blue.',
    glass: centered(windowShapes(1.2)),
    dots: {
      full: cellDots(32, [[[0, 0, 6, 4]], [[3, 2, 6, 4]], [[1, 5, 6, 4]]]),
      small: cellDots(26, [[[0, 0, 5, 3]], [[3, 2, 5, 3]], [[1, 4, 5, 3]]]),
    },
  };
}

export const directions = [classicDirection(), windowsDirection()];

/** The smallest dot and the smallest gap between dots, in the mark's own units. */
export function measure({ dots }) {
  const smallestDot = Math.min(...dots.map(({ r }) => 2 * r));
  let smallestGap = Infinity;
  for (const [index, a] of dots.entries())
    for (const b of dots.slice(index + 1)) smallestGap = Math.min(smallestGap, Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r);
  return { count: dots.length, smallestDot: round(smallestDot), smallestGap: round(smallestGap) };
}
