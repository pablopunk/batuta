/* Runs in the headless Chrome that generate.mjs starts. It draws the glass icons and the review sheet from MARKS. */
/* global MARKS */

/** The shipped icon's blue, from assets/AppIcon.icon/icon.json. */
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

/** Drawn at 1024 and halved step by step, so the fine dots average instead of aliasing at small sizes. */
function appIcon(direction, size, rounded) {
  const large = makeCanvas(1024, 1024);
  const context = large.getContext('2d');
  context.scale(10.24, 10.24);
  if (rounded) {
    context.beginPath();
    context.roundRect(0, 0, 100, 100, 23);
    context.clip();
  }
  paintTile(context);
  for (const shape of direction.glass) paintGlassShape(context, shape);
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

function dottedMark(mark, pixels, color) {
  const canvas = makeCanvas(pixels, pixels);
  const context = canvas.getContext('2d');
  context.scale(pixels / mark.box, pixels / mark.box);
  context.fillStyle = color;
  for (const { x, y, r } of mark.dots) circle(context, x, y, r);
  return canvas;
}

const SHEET = { column: 470, margin: 40, ink: '#f3ebe0', faint: '#a89b8c', back: '#141110' };

function label(context, text, x, y, color = SHEET.faint, size = 13) {
  context.fillStyle = color;
  context.font = `${size}px -apple-system, system-ui, sans-serif`;
  context.fillText(text, x, y);
}

function panel(context, x, y, width, height, color) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x, y, width, height, 12);
  context.fill();
}

/** Real-size icons on a dark and a light panel. */
function paintSizes(context, icons, x, y) {
  const sizes = [128, 64, 32, 16];
  for (const [row, color] of [
    [0, '#2a2522'],
    [1, '#f1ede8'],
  ]) {
    const top = y + row * 160;
    panel(context, x, top, SHEET.column - 30, 148, color);
    let left = x + 14;
    for (const size of sizes) {
      context.drawImage(icons[size], left, top + 10 + (128 - size) / 2);
      label(context, `${size}`, left, top + 140, row ? '#77695c' : SHEET.faint, 11);
      left += size + 26;
    }
  }
}

/** The dotted marks in menu bars at their real pixels, then blown up eight times so each dot can be judged. */
function paintMenuBars(context, direction, x, y) {
  const bars = [
    ['#26242b', '#ffffff'],
    ['#eceaf0', '#000000'],
  ];
  for (const [index, [back, ink]] of bars.entries()) {
    const top = y + index * 44;
    panel(context, x, top, SHEET.column - 30, 36, back);
    context.drawImage(dottedMark(direction.dots.full, 32, ink), x + 16, top + 2);
    context.drawImage(dottedMark(direction.dots.small, 16, ink), x + 66, top + 10);
    context.drawImage(dottedMark(direction.dots.full, 32, '#f5b400'), x + 102, top + 2);
    label(context, index ? '2x  ·  1x  ·  gold' : '16 pt at 2x  ·  1x  ·  gold', x + 150, top + 23, index ? '#6f6a77' : '#a8a3b0', 11);
  }
  const zoomTop = y + 96;
  for (const [index, [mark, pixels]] of [
    [direction.dots.full, 32],
    [direction.dots.small, 16],
  ].entries()) {
    const zoom = index ? 12 : 6;
    const left = x + index * 222;
    panel(context, left, zoomTop, 208, 208, '#0b0908');
    context.imageSmoothingEnabled = false;
    context.drawImage(dottedMark(mark, pixels, '#fff3df'), left + 8, zoomTop + 8, pixels * zoom, pixels * zoom);
    context.imageSmoothingEnabled = true;
    label(context, index ? `1x, ${mark.dots.length} dots, 16 px` : `2x, ${mark.dots.length} dots, 32 px`, left + 10, zoomTop + 224, SHEET.faint, 11);
  }
}

function reviewSheet(rendered) {
  const width = SHEET.margin * 2 + SHEET.column * MARKS.length;
  const canvas = makeCanvas(width, 1420);
  const context = canvas.getContext('2d');
  context.fillStyle = SHEET.back;
  context.fillRect(0, 0, width, canvas.height);
  for (const [index, direction] of MARKS.entries()) {
    const x = SHEET.margin + index * SHEET.column;
    label(context, `${String.fromCharCode(65 + index)}  ${direction.name}`, x, 58, SHEET.ink, 26);
    label(context, direction.note, x, 84, SHEET.faint, 12);
    context.drawImage(rendered[direction.key][1024], x, 110, 420, 420);
    paintSizes(context, rendered[direction.key], x, 560);
    paintMenuBars(context, direction, x, 900);
  }
  return canvas;
}

function drawEverything() {
  const rendered = Object.fromEntries(
    MARKS.map((direction) => [
      direction.key,
      Object.fromEntries([1024, 128, 64, 32, 16].map((size) => [size, appIcon(direction, size, true)])),
    ]),
  );
  const art = { sheet: reviewSheet(rendered) };
  for (const direction of MARKS) {
    for (const size of [1024, 128, 64, 32, 16]) art[`${direction.key}-${size}`] = rendered[direction.key][size];
    art[`${direction.key}-menu-bar@2x`] = dottedMark(direction.dots.full, 32, '#000');
    art[`${direction.key}-menu-bar`] = dottedMark(direction.dots.small, 16, '#000');
  }
  const output = document.createElement('pre');
  output.id = 'art';
  output.textContent = JSON.stringify(Object.fromEntries(Object.entries(art).map(([name, canvas]) => [name, canvas.toDataURL('image/png')])));
  document.body.append(output);
}

window.addEventListener('load', drawEverything);
