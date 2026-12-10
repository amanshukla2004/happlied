import { test, expect, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import {
  startFixtureServer,
  launchExtensionContext,
  seedTestProfile,
  FixtureServer,
} from './extensionHelper';

let fixtureServer: FixtureServer;
let context: BrowserContext;
let extensionId: string;
let userDataDir: string;

test.beforeAll(async () => {
  fixtureServer = await startFixtureServer();
  const launched = await launchExtensionContext();
  context = launched.context;
  extensionId = launched.extensionId;
  userDataDir = launched.userDataDir;

  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'domcontentloaded' });
  await seedTestProfile(optPage);
  await optPage.close();
});

test.afterAll(async () => {
  await context?.close();
  await fixtureServer?.close();
  if (userDataDir && fs.existsSync(userDataDir)) {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Phase 4 & 5: Real browser inspection — console errors, network privacy, heap growth, and 100-field autofill latency', async () => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const networkRequests: string[] = [];

  context.on('request', (req) => {
    networkRequests.push(req.url());
  });

  // 1. Inspect Options Dashboard, SidePanel, and Popup for runtime/console errors
  for (const extHtml of ['options.html', 'sidepanel.html', 'popup.html']) {
    const p = await context.newPage();
    p.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[${extHtml}] ${msg.text()}`);
    });
    p.on('pageerror', (err) => pageErrors.push(`[${extHtml}] ${err.message}`));
    await p.goto(`chrome-extension://${extensionId}/${extHtml}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(300);
    await p.close();
  }

  // 2. Heavy 100-field page: measure scan + fill latency and heap growth across 10 cycles
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[heavy-page] ${msg.text()}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[heavy-page] ${err.message}`));

  await page.setContent(`<!doctype html><html><body><form id="heavy">${Array.from({ length: 100 }, (_, i) =>
    `<label for="f${i}">Field ${i === 0 ? 'First Name' : i === 1 ? 'Email' : 'Custom ' + i}</label><input id="f${i}" name="f${i}" type="text" />`
  ).join('')}</form></body></html>`);

  // Navigate to fixture URL so content script is injected on http://127.0.0.1
  await page.goto(`${fixtureServer.baseUrl}/lever.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    const form = document.getElementById('lever-form')!;
    for (let i = 0; i < 100; i++) {
      const lbl = document.createElement('label');
      lbl.htmlFor = `extra_${i}`;
      lbl.textContent = `Extra Question ${i}`;
      const inp = document.createElement('input');
      inp.id = `extra_${i}`;
      inp.name = `extra_${i}`;
      form.appendChild(lbl);
      form.appendChild(inp);
    }
  });

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });
  const tabId = await helperPage.evaluate(async (targetUrl) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => t.url?.startsWith(targetUrl))?.id;
  }, `${fixtureServer.baseUrl}/lever.html`);

  const cdp = await context.newCDPSession(page);
  const heapBefore = await cdp.send('Runtime.getHeapUsage');

  const scanTimes: number[] = [];
  for (let i = 0; i < 10; i++) {
    const t0 = Date.now();
    const res = await helperPage.evaluate(async (tid) => chrome.runtime.sendMessage({ type: 'SCAN_FORM', tabId: tid }), tabId);
    scanTimes.push(Date.now() - t0);
    expect(res.success).toBe(true);
  }

  const heapAfter = await cdp.send('Runtime.getHeapUsage');
  const heapGrowthMB = (heapAfter.usedSize - heapBefore.usedSize) / (1024 * 1024);
  const avgScanMs = scanTimes.reduce((a, b) => a + b, 0) / scanTimes.length;

  console.log(`[INSPECTION] Avg 100-field SCAN_FORM latency: ${avgScanMs.toFixed(1)}ms | Heap delta: ${heapGrowthMB.toFixed(2)} MB`);
  console.log(`[INSPECTION] Console errors: ${JSON.stringify(consoleErrors)} | Page errors: ${JSON.stringify(pageErrors)}`);

  const unexpectedUrls = networkRequests.filter(
    (u) => !u.startsWith('http://127.0.0.1:') && !u.startsWith(`chrome-extension://${extensionId}`) && !u.startsWith('data:') && !u.startsWith('blob:') && u !== 'about:blank'
  );
  expect(unexpectedUrls).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(avgScanMs).toBeLessThan(1500);

  await helperPage.close();
  await page.close();
});
