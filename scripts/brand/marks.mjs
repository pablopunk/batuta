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

function windowShapes(factor = 1) {
  const all = bounds(WINDOWS.flatMap(({ rect }) => shippedRect(rect)));
  const middle = { x: (all.left + all.right) / 2, y: (all.top + all.bottom) / 2 };
  return WINDOWS.map(({ rect, opacity }) => ({ points: scaled(shippedRect(rect), factor, middle), opacity, shadow: true }));
}

/** The shipped baton is 60 units long once Icon Composer scales it, with a grip a quarter of that. */
const SHIPPED_BATON = { length: 60.2, gripLength: 14.03, grip: batonRadius(80), shaft: batonRadius(44) };

/** Batons here are a little thicker than the shipped one, which Icon Composer drew at 0.68 of its artwork. */
const BATON_THICKNESS = 1.15;
const GRIP = SHIPPED_BATON.grip * BATON_THICKNESS;
const SHAFT = SHIPPED_BATON.shaft * BATON_THICKNESS;

/** A baton from its butt, pointing at `angle` degrees (0 is right, 90 is up), with the shipped share of grip. */
function batonShape(butt, angle, length) {
  const along = { x: Math.cos((angle * Math.PI) / 180), y: -Math.sin((angle * Math.PI) / 180) };
  const reach = (distance) => ({ x: butt.x + along.x * distance, y: butt.y + along.y * distance });
  const tip = reach(length);
  const points = baton(butt, tip, reach((SHIPPED_BATON.gripLength / SHIPPED_BATON.length) * length), { grip: GRIP, shaft: SHAFT });
  return { points, opacity: 0.92, shadow: true, light: [tip.x, tip.y, butt.x, butt.y] };
}

const BATON_GAP = 7;

/**
 * Dots on a grid of PITCH cells. Layers go from back to front, each a list of cell rects [column, row, width, height];
 * a rect may sit half a cell off the grid. A layer loses every cell within one cell of the layers in front of it, so
 * shapes never touch.
 */
function cellDots(box, layers) {
  const cellsOf = (rects) => rects.flatMap(([column, row, width, height]) => Array.from({ length: width * height }, (_, index) => [column + (index % width), row + Math.floor(index / width)]));
  const nearFront = (front, [column, row]) => front.some(([c, r]) => Math.max(Math.abs(c - column), Math.abs(r - row)) <= 1);
  const front = [];
  const visible = [];
  for (const rects of layers.toReversed()) {
    const cells = cellsOf(rects);
    visible.push(...cells.filter((cell) => !nearFront(front, cell)));
    front.push(...cells);
  }
  const used = bounds(visible.map(([column, row]) => ({ x: column, y: row })));
  const offset = (first, last) => (box - (last - first) * PITCH - DOT) / 2 + DOT / 2 - first * PITCH;
  const [left, top] = [offset(used.left, used.right), offset(used.top, used.bottom)];
  return { box, dots: visible.map(([column, row]) => ({ x: round(left + column * PITCH), y: round(top + row * PITCH), r: DOT / 2 })) };
}

/** A dotted baton on a diagonal: two dots a row through the grip, then one, moving `step` columns a row. */
function diagonalBaton(butt, rows, gripRows, step, rowStep = -1) {
  return Array.from({ length: rows }, function batonRow(_, index) {
    const center = butt.column + index * step;
    const row = butt.row + index * rowStep;
    return index < gripRows ? [center - 0.5, row, 2, 1] : [center, row, 1, 1];
  });
}

const STACK = { full: [[[0, 0, 6, 4]], [[3, 2, 6, 4]], [[1, 5, 6, 4]]], small: [[[0, 0, 5, 3]], [[3, 2, 5, 3]], [[1, 4, 5, 3]]] };

function windowBox(factor) {
  return bounds(windowShapes(factor).flatMap(({ points }) => points));
}

function leftDirection() {
  const box = windowBox(1.05);
  const butt = { x: box.left - BATON_GAP - GRIP, y: box.bottom - GRIP };
  return {
    key: 'left',
    name: 'Baton on the left',
    note: 'Upright, where the Stage Manager strip sits.',
    glass: centered([...windowShapes(1.05), batonShape(butt, 90, box.bottom - box.top - GRIP - SHAFT)]),
    dots: {
      full: cellDots(32, [[[0.5, 0, 1, 6], [0, 6, 2, 3]], [[3, 0, 5, 4]], [[5, 2, 5, 4]], [[3, 5, 5, 4]]]),
      small: cellDots(26, [[[0.5, 0, 1, 5], [0, 5, 2, 2]], [[3, 0, 4, 3]], [[4, 2, 4, 3]], [[3, 4, 4, 3]]]),
    },
  };
}

function bottomDirection() {
  const box = windowBox(1.05);
  const butt = { x: box.left + GRIP, y: box.bottom + BATON_GAP + GRIP };
  return {
    key: 'bottom',
    name: 'Baton below',
    note: 'Lying under the windows, grip on the left.',
    glass: centered([...windowShapes(1.05), batonShape(butt, 0, box.right - box.left - GRIP - SHAFT)]),
    dots: {
      full: cellDots(32, [[[0, 0, 6, 3]], [[3, 2, 6, 3]], [[1, 4, 6, 3]], [[0, 8, 3, 2], [3, 8.5, 6, 1]]]),
      small: cellDots(26, [[[2, 0, 6, 3]], [[1, 2, 6, 3]], [[0, 6, 2, 2], [2, 6.5, 6, 1]]]),
    },
  };
}

function acrossDirection() {
  const box = windowBox(1.2);
  const center = { x: (box.left + box.right) / 2 + 4, y: (box.top + box.bottom) / 2 };
  const angle = 63;
  const length = 72;
  const butt = { x: center.x - (Math.cos((angle * Math.PI) / 180) * length) / 2, y: center.y + (Math.sin((angle * Math.PI) / 180) * length) / 2 };
  return {
    key: 'across',
    name: 'Baton across',
    note: 'Over the windows, like today’s icon.',
    glass: centered([...windowShapes(1.2), batonShape(butt, angle, length)]),
    dots: {
      full: cellDots(32, [...STACK.full, diagonalBaton({ column: 0.5, row: 9 }, 10, 3, 1)]),
      small: cellDots(26, [...STACK.small, diagonalBaton({ column: 0.5, row: 7 }, 8, 2, 1)]),
    },
  };
}

function aboveDirection() {
  const box = windowBox(1.05);
  const butt = { x: box.right + 6, y: box.top - 6 };
  return {
    key: 'above',
    name: 'Baton from above',
    note: 'Held from the top right corner, its tip on the windows.',
    glass: centered([...windowShapes(1.05), batonShape(butt, 225, 40)]),
    dots: {
      full: cellDots(32, [[[0, 3, 5, 3]], [[2, 5, 5, 3]], [[0, 7, 5, 3]], diagonalBaton({ column: 8.5, row: 0 }, 4, 2, -1, 1)]),
      small: cellDots(26, [[[0, 2, 4, 2]], [[2, 3, 4, 3]], [[0, 5, 4, 3]], diagonalBaton({ column: 6.5, row: 0 }, 3, 1, -1, 1)]),
    },
  };
}

export const directions = [leftDirection(), bottomDirection(), acrossDirection(), aboveDirection()];

/** The smallest dot and the smallest gap between dots, in the mark's own units. */
export function measure({ dots }) {
  const smallestDot = Math.min(...dots.map(({ r }) => 2 * r));
  let smallestGap = Infinity;
  for (const [index, a] of dots.entries())
    for (const b of dots.slice(index + 1)) smallestGap = Math.min(smallestGap, Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r);
  return { count: dots.length, smallestDot: round(smallestDot), smallestGap: round(smallestGap) };
}
