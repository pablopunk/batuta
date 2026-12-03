/**
 * Batuta's app icon as glass shapes on a 100-unit tile: the shipped icon's three windows, with the baton upright on the
 * left, where the Stage Manager strip sits.
 */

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

/** An upright baton from its butt, with the shipped share of grip. */
function uprightBaton(butt, length) {
  const tip = { x: butt.x, y: butt.y - length };
  const gripEnd = { x: butt.x, y: butt.y - (SHIPPED_BATON.gripLength / SHIPPED_BATON.length) * length };
  return { points: baton(butt, tip, gripEnd, { grip: GRIP, shaft: SHAFT }), opacity: 0.92, shadow: true, light: [tip.x, tip.y, butt.x, butt.y] };
}

const WINDOW_SCALE = 1.05;
const BATON_GAP = 7;

function iconGlass() {
  const windows = windowShapes(WINDOW_SCALE);
  const box = bounds(windows.flatMap(({ points }) => points));
  const butt = { x: box.left - BATON_GAP - GRIP, y: box.bottom - GRIP };
  return centered([...windows, uprightBaton(butt, box.bottom - box.top - GRIP - SHAFT)]);
}

export const glass = iconGlass();
