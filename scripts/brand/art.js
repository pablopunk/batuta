/* Runs in the headless Chrome that generate.mjs starts. It draws the app icon and its review sheet from GLASS_SHAPES. */
/* global GLASS_SHAPES */

/** The blue of the v0.3 icon. */
const TILE = ['#3fa2ff', '#1167e8'];
const GLASS = [
  [0, '#ffffff'],
  [0.31, '#cfe6ff'],
  [0.53, '#a9d2ff'],
  [0.72, '#c4e1ff'],
  [1, '#f4faff'],
];
const ETCHED_DOT = '#3d8ff0';
const EDGE = [
  [0, '#ffffff'],
  [0.4, '#f1f8ff'],
  [0.67, '#7db8f7'],
  [1, '#e6f3ff'],
];
const INNER_LIGHT = [
  [0, '#ffffffaa'],
  [0.5, '#ffffff33'],
  [1, '#ffffff77'],
];

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function gradient(context, points, stops) {
  const fill = context.createLinearGradient(...points);
  for (const [at, color] of stops) fill.addColorStop(at, color);
  return fill;
}

function circle(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fill();
}

function paintEtchedDots(context, path, opacity) {
  context.save();
  context.clip(path);
  context.fillStyle = ETCHED_DOT;
  for (let y = 0; y < 100; y += 1.52) {
    for (let x = 0; x < 100; x += 1.52) {
      context.globalAlpha = opacity * (0.15 + 0.5 * Math.sin(x * 0.12 + y * 0.14) ** 2);
      circle(context, x, y, 0.44);
    }
  }
  context.restore();
}

/** A soft navy shadow, so a shape in front lifts off the glass behind it. Shadows ignore the canvas scale. */
function paintShadow(context, path) {
  const pixelsPerUnit = context.getTransform().a;
  context.save();
  context.shadowColor = '#06357d80';
  context.shadowBlur = 3 * pixelsPerUnit;
  context.shadowOffsetX = 0.8 * pixelsPerUnit;
  context.shadowOffsetY = 1.6 * pixelsPerUnit;
  context.fillStyle = '#2f86ea';
  context.fill(path);
  context.restore();
}

function paintGlassShape(context, shape) {
  const path = new Path2D(shape.path);
  const opacity = shape.opacity ?? 1;
  if (shape.shadow) paintShadow(context, path);
  context.save();
  context.globalAlpha = opacity;
  context.fillStyle = gradient(context, shape.light, GLASS);
  context.fill(path);
  context.restore();
  paintEtchedDots(context, path, opacity);
  context.save();
  context.globalAlpha = opacity;
  context.strokeStyle = gradient(context, shape.light, EDGE);
  context.lineWidth = 1.6;
  context.stroke(path);
  context.clip(path);
  context.strokeStyle = gradient(context, shape.light, INNER_LIGHT);
  context.lineWidth = 5;
  context.stroke(path);
  context.restore();
}

function paintCornerDots(context) {
  context.fillStyle = '#e4f2ff';
  for (let y = 5; y < 97; y += 3.75) {
    for (let x = 5; x < 97; x += 3.75) {
      const distance = Math.min(Math.hypot(x - 9, y - 10), Math.hypot(x - 91, y - 90));
      const strength = Math.max(0, 1 - distance / 39);
      if (strength === 0) continue;
      context.globalAlpha = 0.5 * strength ** 1.4;
      circle(context, x, y, 0.26 + 0.67 * strength);
    }
  }
  context.globalAlpha = 1;
}

function paintBackGlow(context) {
  const glow = context.createRadialGradient(52, 50, 0, 52, 50, 44);
  glow.addColorStop(0, '#8fd0ff60');
  glow.addColorStop(0.5, '#5fb2ff30');
  glow.addColorStop(1, '#5fb2ff00');
  context.fillStyle = glow;
  context.fillRect(0, 0, 100, 100);
}

/** The edge light of a preview tile. macOS draws its own on the app icon, so the artwork leaves it out. */
function paintRim(context) {
  context.beginPath();
  context.roundRect(0.8, 0.8, 98.4, 98.4, 22.3);
  context.strokeStyle = gradient(context, [6, 0, 92, 100], [
    [0, '#ffffffb0'],
    [0.36, '#d5ebff60'],
    [0.64, '#a9d4ff2a'],
    [1, '#cfe8ff80'],
  ]);
  context.lineWidth = 1.2;
  context.stroke();
}

function paintTile(context) {
  context.fillStyle = gradient(context, [0, 0, 0, 100], [
    [0, TILE[0]],
    [1, TILE[1]],
  ]);
  context.fillRect(0, 0, 100, 100);
  context.fillStyle = gradient(context, [0, 0, 0, 88], [
    [0, '#ffffff40'],
    [0.18, '#ffffff0d'],
    [1, '#ffffff00'],
  ]);
  context.fillRect(0, 0, 100, 100);
  paintBackGlow(context);
  context.save();
  context.beginPath();
  context.roundRect(1.4, 1.4, 97.2, 97.2, 21.8);
  context.clip();
  paintCornerDots(context);
  context.restore();
}

/** Drawn at 1024 and halved step by step, so the fine dots average instead of aliasing at small sizes. */
function appIcon(size, rounded) {
  const large = makeCanvas(1024, 1024);
  const context = large.getContext('2d');
  context.scale(10.24, 10.24);
  if (rounded) {
    context.beginPath();
    context.roundRect(0, 0, 100, 100, 23);
    context.clip();
  }
  paintTile(context);
  for (const shape of GLASS_SHAPES) paintGlassShape(context, shape);
  if (rounded) paintRim(context);
  let current = large;
  while (current.width > size) {
    const next = makeCanvas(Math.max(size, current.width / 2), Math.max(size, current.width / 2));
    const scaled = next.getContext('2d');
    scaled.imageSmoothingQuality = 'high';
    scaled.drawImage(current, 0, 0, next.width, next.height);
    current = next;
  }
  return current;
}

const SHEET = { width: 500, height: 900, margin: 40, faint: '#a89b8c', back: '#141110' };
const SIZES = [1024, 512, 256, 128, 64, 32, 16];

function label(context, text, x, y, color) {
  context.fillStyle = color;
  context.font = '11px -apple-system, system-ui, sans-serif';
  context.fillText(text, x, y);
}

/** The icon large, then at its real small sizes on a dark and a light panel. */
function reviewSheet(icons) {
  const canvas = makeCanvas(SHEET.width, SHEET.height);
  const context = canvas.getContext('2d');
  context.fillStyle = SHEET.back;
  context.fillRect(0, 0, SHEET.width, SHEET.height);
  context.drawImage(icons[1024], SHEET.margin, SHEET.margin, 420, 420);
  for (const [row, [panel, ink]] of [
    ['#2a2522', SHEET.faint],
    ['#f1ede8', '#77695c'],
  ].entries()) {
    const top = 500 + row * 180;
    context.fillStyle = panel;
    context.beginPath();
    context.roundRect(SHEET.margin, top, 420, 160, 12);
    context.fill();
    let left = SHEET.margin + 14;
    for (const size of [128, 64, 32, 16]) {
      context.drawImage(icons[size], left, top + 14 + (128 - size) / 2);
      label(context, `${size}`, left, top + 152, ink);
      left += size + 30;
    }
  }
  return canvas;
}

function drawEverything() {
  const icons = Object.fromEntries(SIZES.map((size) => [size, appIcon(size, true)]));
  const art = { sheet: reviewSheet(icons), artwork: appIcon(1024, false), ...Object.fromEntries(SIZES.map((size) => [`icon-${size}`, icons[size]])) };
  const output = document.createElement('pre');
  output.id = 'art';
  output.textContent = JSON.stringify(Object.fromEntries(Object.entries(art).map(([name, canvas]) => [name, canvas.toDataURL('image/png')])));
  document.body.append(output);
}

window.addEventListener('load', drawEverything);
