// Draws the app icon from icon.mjs into .build/brand-preview. Run `node scripts/brand/generate.mjs`;
// it uses Google Chrome for the canvas art (set CHROME to use another Chromium).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { glass } from './icon.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const output = path.join(root, '.build/brand-preview');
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

mkdirSync(output, { recursive: true });
for (const [name, png] of drawArt()) writeFileSync(path.join(output, `${name}.png`), png);
console.log(`Wrote ${output}`);
