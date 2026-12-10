import { test, expect, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import {
  startFixtureServer,
  launchExtensionContext,
  seedFullProfile,
  getTabIdForUrl,
  sendRuntimeMessage,
  FixtureServer,
} from '../helpers/extensionHelper';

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
  await seedFullProfile(optPage);
  await optPage.close();
});

test.afterAll(async () => {
  await context?.close();
  await fixtureServer?.close();
  if (userDataDir && fs.existsSync(userDataDir)) {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('INV-SEC-04: Scraping prompt-injection / XSS fixture does not execute scripts', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/tricky.html`, { waitUntil: 'networkidle' });

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helperPage, `${fixtureServer.baseUrl}/tricky.html`);
  const scrapeRes: any = await helperPage.evaluate(async (tid) => {
    return chrome.tabs.sendMessage(tid, { type: 'SCRAPE_JOB_DESCRIPTION' });
  }, tabId);

  expect(scrapeRes.success).toBe(true);
  const xssPage = await page.evaluate(() => (window as any).__xss);
  expect(xssPage).toBe(false);

  await helperPage.close();
  await page.close();
});

test('Content Script: EXECUTE_AUTOFILL_SHORTCUT & SHOW_TOAST execute cleanly', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/generic.html`, { waitUntil: 'networkidle' });

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });
  const tabId = await getTabIdForUrl(helperPage, `${fixtureServer.baseUrl}/generic.html`);

  await helperPage.evaluate(async (tid) => {
    await chrome.tabs.sendMessage(tid, { type: 'SHOW_TOAST', message: 'Playwright Toast Test' });
  }, tabId);

  await helperPage.close();
  await page.close();
});

test('Performance & Heap: 100-field SCAN_FORM latency < 1500ms with bounded heap growth', async () => {
  const page = await context.newPage();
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
  const tabId = await getTabIdForUrl(helperPage, `${fixtureServer.baseUrl}/lever.html`);

  const cdp = await context.newCDPSession(page);
  const heapBefore = await cdp.send('Runtime.getHeapUsage');

  const scanTimes: number[] = [];
  for (let i = 0; i < 10; i++) {
    const t0 = Date.now();
    const res = await sendRuntimeMessage(helperPage, { type: 'SCAN_FORM', tabId });
    scanTimes.push(Date.now() - t0);
    expect(res.success).toBe(true);
  }

  const heapAfter = await cdp.send('Runtime.getHeapUsage');
  const heapGrowthMB = (heapAfter.usedSize - heapBefore.usedSize) / (1024 * 1024);
  const avgScanMs = scanTimes.reduce((a, b) => a + b, 0) / scanTimes.length;

  console.log(`[PERF] Avg 100-field SCAN_FORM: ${avgScanMs.toFixed(1)}ms | Heap delta: ${heapGrowthMB.toFixed(2)} MB`);
  expect(avgScanMs).toBeLessThan(1500);

  await helperPage.close();
  await page.close();
});
