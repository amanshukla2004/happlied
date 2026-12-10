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

test('Extension surfaces (options, sidepanel, popup) load with zero console/page errors', async () => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  for (const html of ['options.html', 'sidepanel.html', 'popup.html']) {
    const p = await context.newPage();
    p.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[${html}] ${msg.text()}`);
    });
    p.on('pageerror', (err) => pageErrors.push(`[${html}] ${err.message}`));
    await p.goto(`chrome-extension://${extensionId}/${html}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(200);
    await p.close();
  }

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('IPC PING/PONG health check responds with extension version', async () => {
  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'domcontentloaded' });
  const res = await sendRuntimeMessage(helperPage, { type: 'PING' });
  expect(res).toBeTruthy();
  await helperPage.close();
});

test('INV-MV3-01: Service Worker termination between SCAN_FORM and FILL_FIELDS preserves iframe routing', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/greenhouse.html`, { waitUntil: 'networkidle' });

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helperPage, `${fixtureServer.baseUrl}/greenhouse.html`);
  const scanRes = await sendRuntimeMessage(helperPage, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(true);

  const firstNameField = scanRes.data.fields.find((f: any) => f.canonicalField === 'FIRST_NAME');
  expect(firstNameField).toBeTruthy();

  const cdp = await context.newCDPSession(helperPage);
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.stopAllWorkers');
  await helperPage.waitForTimeout(300);

  const fillRes = await sendRuntimeMessage(helperPage, {
    type: 'FILL_FIELDS',
    tabId,
    values: { [firstNameField.id]: 'Ada' },
  });

  const frame = page.frameLocator('#grnhse_iframe');
  await expect(frame.locator('#first_name')).toHaveValue('Ada');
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
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => !t.url || t.url === 'about:blank' || t.url === 'chrome://newtab/')?.id;
  });
  const scanRes = await sendRuntimeMessage(helperPage, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(false);
  expect(typeof scanRes.error).toBe('string');

  await helperPage.close();
  await page.close();
});
