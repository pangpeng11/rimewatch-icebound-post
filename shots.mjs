// Deterministic headless Chromium screenshot capture for RIMEWATCH.
// Usage: node shots.mjs [filter] [outDir]
import { createServer } from 'node:http';
import { createReadStream, readFileSync, statSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

async function loadPlaywright() {
  try {
    return await import('playwright-core');
  } catch {
    const fallback = '/home/hatch/workspace/makefun-flight-game/entry/node_modules/playwright-core/index.mjs';
    if (existsSync(fallback)) return await import(fallback);
    throw new Error('playwright-core not found');
  }
}

const { chromium } = await loadPlaywright();
const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const gameRoot = resolve(entryRoot, 'game');
const plan = JSON.parse(readFileSync(join(entryRoot, 'shots.json'), 'utf8'));
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null;
const outDir = resolve(entryRoot, process.argv[3] ?? 'screenshots');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json' };

function startStaticServer() {
  const server = createServer((req, res) => {
    let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const file = resolve(join(gameRoot, pathname));
    if (!file.startsWith(gameRoot + sep) && file !== gameRoot) return res.writeHead(403).end();
    try { statSync(file); } catch { return res.writeHead(404).end(); }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

function readJpegDims(buf) {
  for (let i = 2; i < buf.length - 9;) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return null;
}

const server = await startStaticServer();
const port = server.address().port;
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

mkdirSync(outDir, { recursive: true });
let errorCount = 0;

for (const shot of plan) {
  if (only && !shot.name.includes(only)) continue;
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`console.error: ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => logs.push(`requestfailed: ${r.url()}`));

  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/${shot.query}`, { timeout: 120000 });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 120000 });

  let quality = 86;
  let buf;
  do {
    buf = await page.screenshot({ type: 'jpeg', quality });
    quality -= 4;
  } while (buf.length > 250000 && quality >= 50);

  writeFileSync(join(outDir, shot.name), buf);
  const dims = readJpegDims(buf);
  console.log(`${shot.name}: ${dims?.width}x${dims?.height} ${buf.length} bytes q${quality + 4} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  for (const l of logs) console.log(`  ${l}`);
  errorCount += logs.length;
  await page.close();
}

await browser.close();
server.close();
process.exitCode = errorCount > 0 ? 1 : 0;
