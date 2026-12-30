import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');

const targetArg = process.argv.find((a) => a.startsWith('--target='));
const target = targetArg ? targetArg.split('=')[1] : 'reference';
if (target !== 'reference' && target !== 'starter') {
  console.error('Usage: node scripts/run_e2e.mjs --target=reference|starter');
  process.exit(2);
}

const distDir = path.join(repoRoot, target === 'reference' ? '03_reference_solution/dist' : '02_starter/dist');
if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error(`Missing built dist directory: ${distDir}. Run npm run build first.`);
  process.exit(2);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const filePath = path.join(rootDir, urlPath === '/' ? 'index.html' : urlPath);
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function launchBrowser() {
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  try {
    return await chromium.launch({ headless: true, args });
  } catch {
    return await chromium.launch({ headless: true, channel: 'chrome', args });
  }
}

async function computeCanvasVariance(page) {
  return await page.evaluate(() => {
    const c = document.querySelector('#game-container canvas');
    if (!c) return 0;
    const ctx = c.getContext('2d');
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    let sumSq = 0;
    let n = 0;
    for (let i = 0; i < data.length; i += 16) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sum += lum;
      sumSq += lum * lum;
      n += 1;
    }
    const mean = sum / n;
    return sumSq / n - mean * mean;
  });
}

function assert(cond, msg, checks) {
  checks.push({ check: msg, passed: Boolean(cond) });
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function walkToTarget(page, tx, ty, maxSteps = 120) {
  for (let i = 0; i < maxSteps; i += 1) {
    const st = await page.evaluate(() => window.__GAME_STATE__);
    if (!st || st.mode !== 'playing') return st;
    const dx = tx - st.player.x;
    const dy = ty - st.player.y;
    if (Math.hypot(dx, dy) <= 1.25) return st;
    const holdKeys = [];
    if (dx > 0.45) holdKeys.push('KeyD');
    else if (dx < -0.45) holdKeys.push('KeyA');
    if (dy > 0.45) holdKeys.push('KeyS');
    else if (dy < -0.45) holdKeys.push('KeyW');
    for (const k of holdKeys) await page.keyboard.down(k);
    await page.waitForTimeout(160);
    for (const k of holdKeys) await page.keyboard.up(k);
  }
  return await page.evaluate(() => window.__GAME_STATE__);
}

async function followWaypoints(page, pts) {
  for (const [wx, wy] of pts) {
    await walkToTarget(page, wx, wy, 120);
  }
}

const { server, port } = await startStaticServer(distDir);
const browser = await launchBrowser();
const consoleErrors = [];
const pageErrors = [];
const checks = [];
const evidenceDir = path.join(repoRoot, 'evidence');
fs.mkdirSync(evidenceDir, { recursive: true });

try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 740 } });
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto(`http://127.0.0.1:${port}/?seed=42`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(450);

  const initState = await page.evaluate(() => window.__GAME_STATE__);
  const titleVariance = await computeCanvasVariance(page);

  if (target === 'reference') {
    await page.screenshot({ path: path.join(evidenceDir, '01_title.png') });
  }

  assert(
    consoleErrors.length === 0 && pageErrors.length === 0,
    `REQ-01: Zero console/page errors on boot (console=${JSON.stringify(consoleErrors)}, page=${JSON.stringify(pageErrors)})`,
    checks
  );
  assert(titleVariance > 100, `REQ-01: Canvas non-black variance > 100 (actual=${titleVariance.toFixed(1)})`, checks);
  assert(initState && initState.mode === 'title' && initState.seed === 42, 'REQ-01/REQ-18: Title mode with seed=42', checks);

  // Start expedition via Enter
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const startState = await page.evaluate(() => window.__GAME_STATE__);
  assert(startState.mode === 'playing' && startState.biome === 'oasis', 'REQ-01/REQ-02: Enter starts in Oasis Camp', checks);

  // Walk to Dr. Lin NPC and talk (E) + toggle minimap (M)
  const npc0 = startState.npcs[0];
  await walkToTarget(page, npc0.x + 0.5, npc0.y + 0.5, 25);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(160);
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(160);
  const npcState = await page.evaluate(() => window.__GAME_STATE__);
  assert(npcState.npcsTalked >= 1 && npcState.minimapOpen === true, 'REQ-11/REQ-13: NPC dialogue unlocked & M toggles minimap', checks);

  if (target === 'reference') {
    await page.screenshot({ path: path.join(evidenceDir, '02_oasis_minimap.png') });
  }

  // Close minimap, move toward Shard 0, trigger Pulse Radar (F), excavate Shard 0 (E)
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(80);
  const s0 = npcState.shards[0];
  await walkToTarget(page, s0.x + 0.5, s0.y + 0.5, 45);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(220);
  const radarState = await page.evaluate(() => window.__GAME_STATE__);
  assert(radarState.lastRadar !== null && radarState.lastRadar.signalStrength > 0.5, 'REQ-09: Key F fires pulse radar with strong nearby signal', checks);

  if (target === 'reference') {
    await page.screenshot({ path: path.join(evidenceDir, '03_radar_excavate.png') });
  }

  await page.keyboard.press('KeyE');
  await page.waitForTimeout(150);
  const digState = await page.evaluate(() => window.__GAME_STATE__);
  assert(digState.shardsCollected === 1, `REQ-10: Key E excavates buried shard (collected=${digState.shardsCollected})`, checks);

  // Test pause (P) freezes simulation, resume (P), mute (V), and clean restart (R)
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(100);
  const p1 = await page.evaluate(() => window.__GAME_STATE__);
  assert(p1.mode === 'paused', 'REQ-15: Key P pauses expedition', checks);
  await page.waitForTimeout(160);
  const p2 = await page.evaluate(() => window.__GAME_STATE__);
  assert(p2.ticks === p1.ticks, 'REQ-15: Simulation ticks frozen while paused', checks);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(80);

  await page.keyboard.press('KeyV');
  await page.waitForTimeout(80);
  const vState = await page.evaluate(() => window.__GAME_STATE__);
  assert(vState.muted === true, 'REQ-17: Key V toggles audio mute cleanly', checks);

  // Walk to Oasis Well and verify refill (E), then collect remaining 4 shards along caravan trails to unlock Pyramid Gate!
  const w0 = digState.wells[0];
  await walkToTarget(page, w0.x + 0.5, w0.y + 0.5, 50);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(120);
  const wellState = await page.evaluate(() => window.__GAME_STATE__);
  assert(wellState.hydration === 100, 'REQ-07: Oasis well refills hydration to 100', checks);

  // Collect remaining shards: canyon -> sanctum -> observatory -> saltflat -> gate
  const byId = Object.fromEntries(wellState.shards.map((s) => [s.id, s]));
  const wc = wellState.wells[1];
  const ws = wellState.wells[2];

  // Shard 2 (canyon) via north trail y=14
  await followWaypoints(page, [[15.5, 14.5], [wc.x + 0.5, wc.y + 0.5]]);
  await page.keyboard.press('KeyE'); // top up at canyon well
  await walkToTarget(page, byId.shard_canyon.x + 0.5, byId.shard_canyon.y + 0.5, 60);
  await page.keyboard.press('KeyE');

  // Shard 5 (sanctum) & Shard 4 (observatory) via east trail x=45
  await followWaypoints(page, [[45.5, 14.5], [45.5, 38.5], [byId.shard_sanctum.x + 0.5, byId.shard_sanctum.y + 0.5]]);
  await page.keyboard.press('KeyE');
  await followWaypoints(page, [[45.5, 45.5], [37.5, 45.5], [byId.shard_observatory.x + 0.5, byId.shard_observatory.y + 0.5]]);
  await page.keyboard.press('KeyE');

  // Shard 3 (saltflat) via south trail y=45, refill at south well first
  await followWaypoints(page, [[37.5, 45.5], [ws.x + 0.5, ws.y + 0.5]]);
  await page.keyboard.press('KeyE');
  await walkToTarget(page, byId.shard_saltflat.x + 0.5, byId.shard_saltflat.y + 0.5, 60);
  await page.keyboard.press('KeyE');

  // Return via south trail y=45 to unlocked Pyramid Gate (46,46) and trigger victory!
  await followWaypoints(page, [[ws.x + 0.5, ws.y + 0.5]]);
  await page.keyboard.press('KeyE');
  await followWaypoints(page, [[45.5, 45.5], [wellState.gate.x + 0.5, wellState.gate.y + 0.5]]);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);

  const winState = await page.evaluate(() => window.__GAME_STATE__);
  assert(
    winState.shardsCollected === 5 && winState.gateUnlocked === true && winState.mode === 'victory',
    `REQ-10/REQ-14: All 5 shards collected and Pyramid Gate opens victory (shards=${winState.shardsCollected}, mode=${winState.mode})`,
    checks
  );

  if (target === 'reference') {
    await page.screenshot({ path: path.join(evidenceDir, '04_pyramid_victory.png') });
  }

  await page.keyboard.press('KeyR');
  await page.waitForTimeout(160);
  const resetState = await page.evaluate(() => window.__GAME_STATE__);
  assert(
    resetState.mode === 'playing' && resetState.shardsCollected === 0 && resetState.hydration === 100 && resetState.rescues === 0,
    'REQ-15: Key R cleanly resets shards, hydration, and rescues',
    checks
  );

  assert(consoleErrors.length === 0 && pageErrors.length === 0, 'REQ-01: Zero console/page errors across full E2E', checks);

  const report = {
    problem_id: 15184,
    target,
    passed: true,
    timestamp: new Date().toISOString(),
    seed: 42,
    canvas_variance: Number(titleVariance.toFixed(2)),
    console_errors: consoleErrors,
    page_errors: pageErrors,
    checks_passed: checks.filter((c) => c.passed).length,
    checks_total: checks.length,
    checks
  };

  if (target === 'reference') {
    fs.writeFileSync(path.join(evidenceDir, 'verify_report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  }
  console.log(`E2E [${target}] PASSED: ${report.checks_passed}/${report.checks_total} assertions green (variance=${report.canvas_variance})`);
  await browser.close();
  server.close();
  process.exit(0);
} catch (err) {
  console.error(`E2E [${target}] FAILED (expected for --target=starter negative control):`, err.message);
  await browser.close();
  server.close();
  process.exit(1);
}
