/**
 * Batuta's candidate marks. Each direction has a glass symbol for the app icon, on a 100-unit tile, and a dotted mark
 * for the menu bar, on a 32-unit box (the pixels of 16 pt at 2x) plus a simpler 26-unit one. Both come from the same
 * angles, so the dots follow the glass.
 */
import { shapeDots } from './dot-fill.mjs';

const DOT = 2.5;
const PITCH = 3;
/** Room between the baton's dots and the dots of a shape behind it. */
const CLEARANCE = DOT / 2 + 1;

function radians(degrees) {
  return (degrees * Math.PI) / 180;
}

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

/**
 * Half-widths along a baton seen side on: a round butt, a cone-shaped cork grip whose straight sides touch the butt
 * circle, then a shaft tapering in straight lines to a round tip.
 */
function batonStations({ length, grip, neck, gripLength, tip }) {
  const toNeck = Math.atan2(neck, gripLength - grip);
  const touch = toNeck + Math.acos(grip / Math.hypot(gripLength - grip, neck));
  const butt = Array.from({ length: 25 }, function buttStation(_, index) {
    const a = Math.PI - (index / 24) * (Math.PI - touch);
    return [grip + grip * Math.cos(a), grip * Math.sin(a)];
  });
  const quarter = (index) => ((index / 12) * Math.PI) / 2;
  const tipCap = Array.from({ length: 13 }, (_, index) => [length - tip + tip * Math.sin(quarter(index)), tip * Math.cos(quarter(index))]);
  return [...butt, [gripLength, neck], ...tipCap];
}

/** A baton from its butt, rising to the right at `angle` degrees. */
function baton({ butt, angle, ...profile }) {
  const along = { x: Math.cos(radians(angle)), y: -Math.sin(radians(angle)) };
  const across = { x: -along.y, y: along.x };
  const at = (s, h) => ({ x: butt.x + along.x * s + across.x * h, y: butt.y + along.y * s + across.y * h });
  const stations = batonStations(profile);
  const upper = stations.map(([s, h]) => at(s, -h));
  const lower = stations.map(([s, h]) => at(s, h));
  return [...upper, ...lower.slice(1, -1).reverse()];
}

/** The angles of a baton's shaft edges against the horizontal. */
function shaftAngles({ angle, length, neck, gripLength, tip }) {
  const taper = (Math.atan((neck - tip) / (length - tip - gripLength)) * 180) / Math.PI;
  return { upper: round(angle + taper), lower: round(angle - taper) };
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
      const a = radians(start + (index * 90) / 8);
      return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
    }),
  );
}

/** Moves every shape together so their bounds sit on the tile's optical center. */
function centered(shapes, center) {
  const all = bounds(shapes.flatMap(({ points }) => points));
  const dx = center.x - (all.left + all.right) / 2;
  const dy = center.y - (all.top + all.bottom) / 2;
  return shapes.map(function placedShape(shape) {
    const points = shape.points.map(({ x, y }) => ({ x: x + dx, y: y + dy }));
    const box = bounds(points);
    const light = shape.light === 'diagonal' ? [box.left, box.top, box.right, box.bottom] : shape.light.map((value, index) => value + (index % 2 ? dy : dx));
    return { ...shape, points: undefined, path: pathOf(points), light, size: { width: round(box.right - box.left), height: round(box.bottom - box.top) } };
  });
}

function rect(left, top, width, height) {
  return [
    { x: left, y: top },
    { x: left + width, y: top },
    { x: left + width, y: top + height },
    { x: left, y: top + height },
  ];
}

/** Keeps the part of a convex outline where `side` is not negative. */
function clipped(points, side) {
  return points.flatMap(function keptPart(a, index) {
    const b = points[(index + 1) % points.length];
    const [sa, sb] = [side(a), side(b)];
    const kept = sa >= 0 ? [a] : [];
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      kept.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
    }
    return kept;
  });
}

/** The axis of a dotted baton: its tip's x at the top of the box, leaning left as it goes down. */
function leaningAxis(x, angle) {
  const run = 1 / Math.tan(radians(angle));
  return (y) => x - (y - DOT / 2) * run;
}

/** One dot a row through the shaft, then two through the grip, closing on one at the butt. */
function dottedBaton(box, angle, x) {
  const bottom = box - DOT / 2;
  const axis = leaningAxis(x, angle);
  const stations = [
    [DOT / 2, 1.45],
    [bottom - 12.25, 1.6],
    [bottom - 10.25, 3],
    [bottom - 4.25, 3],
    [bottom, 1.5],
  ];
  const left = stations.map(([y, half]) => ({ x: axis(y) - half, y }));
  const right = stations.map(([y, half]) => ({ x: axis(y) + half, y })).reverse();
  return [...left, ...right];
}

/** Fills each outline with edge-to-edge rows, then centers the dots in the box. */
function dotted(box, outlines) {
  const grid = { pitch: PITCH, y: DOT };
  const dots = outlines.flatMap((outline) => shapeDots({ grid }, outline, DOT / 2));
  const edges = bounds(dots.flatMap(({ x, y, r }) => [{ x: x - r, y: y - r }, { x: x + r, y: y + r }]));
  const dx = box / 2 - (edges.left + edges.right) / 2;
  return { box, dots: dots.map(({ x, y, r }) => ({ x: round(x + dx), y, r })) };
}

const BATON = { length: 82, grip: 7, neck: 3.2, gripLength: 28, tip: 1.9 };

function batonDirection() {
  const angle = 54;
  return {
    key: 'baton',
    name: 'Baton',
    note: 'One glass baton on the diagonal, grip low and tip high, clear of the corner dots.',
    glass: centered([{ points: baton({ butt: { x: 0, y: 0 }, angle, ...BATON }), look: 'amber', light: [48, -66, 0, 0] }], { x: 51, y: 50 }),
    angles: shaftAngles({ angle, ...BATON }),
    dots: { full: dotted(32, [dottedBaton(32, angle, 30)]), small: dotted(26, [dottedBaton(26, angle, 24)]) },
  };
}

function stripDirection() {
  const angle = 60;
  const profile = { ...BATON, length: 74, grip: 6.6, gripLength: 25 };
  const square = 12;
  const squares = [0, 1, 2].map((index) => ({ points: roundedRect(0, 8 + index * (square + 5), square, square, 3.2), look: 'amber', light: 'diagonal', opacity: 0.9 }));
  const smallSquares = (tops) => tops.map((top) => rect(0, top, DOT * 2 + 0.5, DOT * 2 + 0.5));
  return {
    key: 'strip',
    name: 'Strip and baton',
    note: 'The Stage Manager strip and the baton conducting it, like today’s icon.',
    glass: centered([...squares, { points: baton({ butt: { x: 24, y: 70 }, angle, ...profile }), look: 'amber', light: [61, 6, 24, 70] }], { x: 50, y: 50 }),
    angles: shaftAngles({ angle, ...profile }),
    dots: {
      full: dotted(32, [...smallSquares([4.25, 13.25, 22.25]), dottedBaton(32, angle, 26)]),
      small: dotted(26, [...smallSquares([1.25, 10.25, 19.25]), dottedBaton(26, angle, 23.5)]),
    },
  };
}

/** A window of dots with a channel cleared where the baton crosses it, so both read. */
function paneAround(pane, axis) {
  return [clipped(pane, (p) => axis(p.y) - CLEARANCE - 1.5 - p.x), clipped(pane, (p) => p.x - axis(p.y) - CLEARANCE - 1.5)];
}

function stageDirection() {
  const angle = 56;
  const profile = { ...BATON, length: 80 };
  const full = { pane: rect(0, 4.25, 18.5, 11.5), x: 24.5 };
  const small = { pane: rect(0, 1.25, 15.5, 8.5), x: 20 };
  const dottedStage = (box, { pane, x }) => dotted(box, [...paneAround(pane, leaningAxis(x, angle)), dottedBaton(box, angle, x)]);
  return {
    key: 'stage',
    name: 'Stage',
    note: 'A glass window, the stage you are in, with the baton across it.',
    glass: centered(
      [
        { points: roundedRect(0, 0, 50, 36, 6.5), look: 'amber', light: 'diagonal', opacity: 0.55 },
        { points: baton({ butt: { x: 15, y: 62 }, angle, ...profile }), look: 'amber', light: [60, -4, 15, 62], shadow: true },
      ],
      { x: 50, y: 51 },
    ),
    angles: shaftAngles({ angle, ...profile }),
    dots: { full: dottedStage(32, full), small: dottedStage(26, small) },
  };
}

export const directions = [batonDirection(), stripDirection(), stageDirection()];

/** The smallest dot and the smallest gap between dots, in the mark's own units. */
export function measure({ dots }) {
  const smallestDot = Math.min(...dots.map(({ r }) => 2 * r));
  let smallestGap = Infinity;
  for (const [index, a] of dots.entries())
    for (const b of dots.slice(index + 1)) smallestGap = Math.min(smallestGap, Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r);
  return { count: dots.length, smallestDot: round(smallestDot), smallestGap: round(smallestGap) };
}
