// Opens the site in a real desktop Chromium (under Xvfb in CI, so nothing is headless-shell) at
// each viewport in shots.json, checks that it made no request to another origin, and writes the
// screenshots. Run: xvfb-run -a node tools/capture.mjs http://127.0.0.1:8080

import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:8080';
const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
const outDir = new URL('../screenshots/', import.meta.url);
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ headless: false, args: ['--font-render-hinting=none', '--force-device-scale-factor=1'] });
const problems = [];

for (const shot of shots) {
  const context = await browser.newContext({
    viewport: shot.viewport,
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
    colorScheme: 'light',
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(String(error)));
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith('data:') || url.startsWith('blob:')) return;
    if (!url.startsWith(base)) problems.push(`${shot.file}: request to another origin: ${url}`);
  });

  await page.goto(`${base}/${shot.path}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#view .card', { timeout: 15000 });
  await page.waitForTimeout(900);
  const title = await page.title();
  const text = await page.textContent('#view');
  if (!text || text.trim().length < 400) problems.push(`${shot.file}: the view painted too little text`);
  if (/undefined|NaN|\\$NaN/.test(text)) problems.push(`${shot.file}: the page shows undefined or NaN`);

  const file = fileURLToPath(new URL(shot.file, outDir));
  await page.screenshot({ path: file, type: 'jpeg', quality: 82, fullPage: false });
  const bytes = statSync(file).size;
  if (bytes > 262144) problems.push(`${shot.file}: ${bytes} bytes, over the 256 KiB screenshot cap`);
  const view = shot.viewport;
  const long = Math.max(view.width, view.height);
  const short = Math.min(view.width, view.height);
  if (long > 1280 || short < 360) problems.push(`${shot.file}: ${view.width}x${view.height} is outside the gate's size window`);
  if (consoleErrors.length > 0) problems.push(`${shot.file}: console errors: ${consoleErrors.join(' | ')}`);

  console.log(`${shot.file.padEnd(22)} ${view.width}x${view.height}  ${(bytes / 1024).toFixed(0)} KiB  "${title}"`);
  await context.close();
}

await browser.close();

if (problems.length > 0) {
  console.error('\nCapture problems:');
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
} else {
  console.log('\nAll screenshots captured with no external requests and no console errors.');
}

