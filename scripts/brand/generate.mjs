// Draws the app icon from icon.mjs into assets/AppIcon.icon, with a review sheet in .build/brand-preview.
// `make icons` runs it; it uses Google Chrome for the canvas art (set CHROME to use another Chromium).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { glass } from './icon.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const preview = path.join(root, '.build/brand-preview');
const iconComposer = path.join(root, 'assets/AppIcon.icon');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function drawArt() {
  const directory = mkdtempSync(path.join(tmpdir(), 'batuta-brand-'));
  const page = path.join(directory, 'art.html');
  const script = readFileSync(path.join(import.meta.dirname, 'art.js'), 'utf8');
  writeFileSync(page, `<!doctype html><body><script>const GLASS_SHAPES = ${JSON.stringify(glass)};</script><script>${script}</script></body>`);
  try {
    const dom = execFileSync(
      chrome,
      ['--headless', '--disable-gpu', '--no-first-run', `--user-data-dir=${path.join(directory, 'profile')}`, '--dump-dom', `file://${page}`],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
    );
    const match = dom.match(/<pre id="art">(.*?)<\/pre>/s);
    if (!match) throw new Error('Chrome drew no art');
    return Object.entries(JSON.parse(match[1])).map(([name, url]) => [name, Buffer.from(url.split(',')[1], 'base64')]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** One opaque, full-bleed layer with no effects, so macOS masks and lights the dotted glass exactly as drawn. */
const iconComposerSource = {
  groups: [
    {
      layers: [{ glass: false, 'image-name': 'artwork.png', name: 'artwork' }],
      name: 'Artwork',
      shadow: { kind: 'none', opacity: 0 },
      specular: false,
      translucency: { enabled: false, value: 0 },
    },
  ],
  'supported-platforms': { squares: ['macOS'] },
};

const art = Object.fromEntries(drawArt());
mkdirSync(preview, { recursive: true });
for (const [name, png] of Object.entries(art)) if (name !== 'artwork') writeFileSync(path.join(preview, `${name}.png`), png);
rmSync(path.join(iconComposer, 'Assets'), { recursive: true, force: true });
mkdirSync(path.join(iconComposer, 'Assets'), { recursive: true });
writeFileSync(path.join(iconComposer, 'Assets/artwork.png'), art.artwork);
writeFileSync(path.join(iconComposer, 'icon.json'), `${JSON.stringify(iconComposerSource, null, 2)}\n`);
console.log(`Wrote ${iconComposer} and ${preview}`);
