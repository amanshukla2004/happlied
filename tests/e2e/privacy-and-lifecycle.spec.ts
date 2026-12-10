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
const externalRequests: string[] = [];

test.beforeAll(async () => {
  fixtureServer = await startFixtureServer();
  const launched = await launchExtensionContext();
  context = launched.context;
  extensionId = launched.extensionId;
  userDataDir = launched.userDataDir;

  context.on('request', (req) => {
    const url = req.url();
    if (
      !url.startsWith('http://127.0.0.1:') &&
      !url.startsWith(`chrome-extension://${extensionId}`) &&
      !url.startsWith('data:') &&
      !url.startsWith('blob:') &&
      !url.startsWith('chrome://') &&
      url !== 'about:blank'
    ) {
      externalRequests.push(url);
    }
  });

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

test('INV-MV3-01: Service Worker termination between SCAN_FORM and FILL_FIELDS breaks iframe routing (fieldFrameMap lost)', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/greenhouse.html`, { waitUntil: 'networkidle' });

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await helperPage.evaluate(async (targetUrl) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => t.url?.startsWith(targetUrl))?.id;
  }, `${fixtureServer.baseUrl}/greenhouse.html`);

  const scanRes = await helperPage.evaluate(async (tid) => {
    return chrome.runtime.sendMessage({ type: 'SCAN_FORM', tabId: tid });
  }, tabId);
  expect(scanRes.success).toBe(true);

  const firstNameField = scanRes.data.fields.find((f: any) => f.canonicalField === 'FIRST_NAME');
  expect(firstNameField).toBeTruthy();

  // Forcefully stop the MV3 Service Worker via CDP to simulate 30s idle termination
  const cdp = await context.newCDPSession(helperPage);
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.stopAllWorkers');
  await helperPage.waitForTimeout(300);

  // Now attempt FILL_FIELDS using the fieldId from SCAN_FORM
  const fillRes = await helperPage.evaluate(
    async ({ tid, fid }) => {
      return chrome.runtime.sendMessage({
        type: 'FILL_FIELDS',
        tabId: tid,
        values: { [fid]: 'Ada' },
      });
    },
    { tid: tabId, fid: firstNameField.id }
  );

  // If fieldFrameMap was only in memory, FILL_FIELDS routes to frame 0 (top frame) instead of the iframe!
  const frame = page.frameLocator('#grnhse_iframe');
  const valInIframe = await frame.locator('#first_name').inputValue();
  expect(valInIframe).toBe('Ada');
  expect(fillRes.success).toBe(true);

  await helperPage.close();
  await page.close();
});

test('INV-FILL-04: Restricted page (about:blank) fails gracefully without crashing', async () => {
  const page = await context.newPage();
  await page.goto('about:blank');

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await helperPage.evaluate(async () => {
    const tabs = await chrome.tabs.query({ url: 'about:blank' });
    return tabs[0]?.id;
  });

  const scanRes = await helperPage.evaluate(async (tid) => {
    return chrome.runtime.sendMessage({ type: 'SCAN_FORM', tabId: tid });
  }, tabId);

  expect(scanRes.success).toBe(false);
  expect(typeof scanRes.error).toBe('string');

  await helperPage.close();
  await page.close();
});

test('INV-SEC-04: Scraping prompt-injection / XSS fixture does not execute scripts', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/tricky.html`, { waitUntil: 'networkidle' });

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await helperPage.evaluate(async (targetUrl) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => t.url?.startsWith(targetUrl))?.id;
  }, `${fixtureServer.baseUrl}/tricky.html`);

  const scrapeRes: any = await helperPage.evaluate(async (tid) => {
    return chrome.tabs.sendMessage(tid!, { type: 'SCRAPE_JOB_DESCRIPTION' });
  }, tabId);

  expect(scrapeRes.success).toBe(true);
  const xssPage = await page.evaluate(() => (window as any).__xss);
  expect(xssPage).toBe(false);

  await helperPage.close();
  await page.close();
});

test('INV-PRIV-01: Zero unsolicited outbound network requests during full session', async () => {
  expect(externalRequests).toEqual([]);
});
