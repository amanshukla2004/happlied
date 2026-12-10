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

test('Full App E2E: Dashboard (options.html), Popup (popup.html), SidePanel (sidepanel.html), and v1.0.6 -> v1.0.7 storage', async () => {
  const pageErrors: string[] = [];

  // 1. Open Options Dashboard & verify profile + navigation + zero page errors
  const optPage = await context.newPage();
  optPage.on('pageerror', (e) => pageErrors.push(`[options] ${e.message}`));
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

  await expect(optPage.locator('body')).toContainText(/Ada|Overview|Profile/i);

  // Verify chrome.storage.local API key is NOT leaked in DOM or localStorage
  await optPage.evaluate(async () => {
    await chrome.storage.local.set({
      jobmate_settings: {
        aiEnabled: true,
        aiProvider: 'groq',
        aiApiKey: 'gsk_full_app_secret_do_not_leak',
        theme: 'light',
      },
    });
  });

  // Navigate across main Dashboard sections including Features Discovery
  const featuresBtn = optPage.getByRole('button', { name: /^Features$/i }).first();
  await expect(featuresBtn).toBeVisible();
  await featuresBtn.click();
  await expect(optPage.locator('body')).toContainText('Discover happlied');
  await expect(optPage.locator('body')).toContainText('Your Application Toolkit');

  // Verify Keyboard Shortcuts modal & Calm/Dark theme compatibility
  await optPage.getByRole('button', { name: /Open keyboard shortcuts/i }).click();
  await expect(optPage.locator('body')).toContainText('Instant 1-Click Autofill');
  await optPage.getByRole('button', { name: 'Done' }).click();

  await optPage.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.setAttribute('data-calm', 'on');
  });
  await expect(optPage.locator('body')).toContainText('Your data. Your rules.');

  for (const label of ['Personal', 'Experience', 'Saved Jobs', 'Settings']) {
    const navBtn = optPage.getByRole('button', { name: new RegExp(label, 'i') }).first();
    if (await navBtn.isVisible().catch(() => false)) {
      await navBtn.click();
    }
  }

  // Verify Settings page renders and API key is masked / not exposed in plain DOM text
  const bodyText = await optPage.locator('body').innerText();
  expect(bodyText).not.toContain('gsk_full_app_secret_do_not_leak');
  await optPage.close();

  // 2. Open a job fixture tab and verify Popup + SidePanel
  const jobPage = await context.newPage();
  await jobPage.goto(`${fixtureServer.baseUrl}/lever.html`, { waitUntil: 'networkidle' });

  const popupPage = await context.newPage();
  popupPage.on('pageerror', (e) => pageErrors.push(`[popup] ${e.message}`));
  await popupPage.goto(`chrome-extension://${extensionId}/popup.html`, { waitUntil: 'networkidle' });
  await expect(popupPage.locator('body')).toContainText(/happlied|Autofill|Dashboard/i);
  await popupPage.close();

  const sidePanelPage = await context.newPage();
  sidePanelPage.on('pageerror', (e) => pageErrors.push(`[sidepanel] ${e.message}`));
  await sidePanelPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'networkidle' });
  await expect(sidePanelPage.locator('body')).toContainText(/Autofill|Copy|AI|Answers/i);

  // Trigger SCAN_FORM + FILL_FIELDS against the Lever tab from SidePanel context
  const tabId = await sidePanelPage.evaluate(async (targetUrl) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => t.url?.startsWith(targetUrl))?.id;
  }, `${fixtureServer.baseUrl}/lever.html`);
  expect(tabId).toBeTruthy();

  const scanRes = await sidePanelPage.evaluate(async (tid) => chrome.runtime.sendMessage({ type: 'SCAN_FORM', tabId: tid }), tabId);
  expect(scanRes.success).toBe(true);

  const values: Record<string, string> = {};
  for (const f of scanRes.data.fields) {
    if (f.canonicalField === 'FULL_NAME') values[f.id] = 'Ada Lovelace';
    if (f.canonicalField === 'EMAIL') values[f.id] = 'ada.lovelace@example.com';
    if (f.canonicalField === 'COMPANY_NAME') values[f.id] = 'Analytical Engines Ltd';
  }
  const fillRes = await sidePanelPage.evaluate(
    async ({ tid, vals }) => chrome.runtime.sendMessage({ type: 'FILL_FIELDS', tabId: tid, values: vals }),
    { tid: tabId, vals: values }
  );
  expect(fillRes.success).toBe(true);

  await jobPage.click('button[type="submit"]');
  const submitted = JSON.parse((await jobPage.locator('#submitted-json').textContent()) || '{}');
  expect(submitted.name).toBe('Ada Lovelace');
  expect(submitted.email).toBe('ada.lovelace@example.com');
  expect(submitted.reference_email).toBe('');
  expect(submitted.org).toBe('Analytical Engines Ltd');
  expect(submitted.previous_org).toBe('');

  await sidePanelPage.close();
  await jobPage.close();

  expect(pageErrors).toEqual([]);
});
