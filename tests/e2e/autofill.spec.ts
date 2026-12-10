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

test('Greenhouse iframe: SCAN_FORM + FILL_FIELDS populates embedded iframe and submits non-empty FormData', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/greenhouse.html`, { waitUntil: 'networkidle' });
  await page.bringToFront();

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await helperPage.evaluate(async (targetUrl) => {
    const tabs = await chrome.tabs.query({});
    const match = tabs.find((t) => t.url?.startsWith(targetUrl));
    return match?.id;
  }, `${fixtureServer.baseUrl}/greenhouse.html`);
  expect(tabId).toBeTruthy();

  const scanRes = await helperPage.evaluate(async (tid) => {
    return chrome.runtime.sendMessage({ type: 'SCAN_FORM', tabId: tid });
  }, tabId);
  expect(scanRes.success).toBe(true);
  const fields = scanRes.data?.fields || [];
  expect(fields.length).toBeGreaterThanOrEqual(4);

  const values: Record<string, string> = {};
  for (const f of fields) {
    if (f.canonicalField === 'FIRST_NAME') values[f.id] = 'Ada';
    if (f.canonicalField === 'LAST_NAME') values[f.id] = 'Lovelace';
    if (f.canonicalField === 'EMAIL') values[f.id] = 'ada.lovelace@example.com';
    if (f.canonicalField === 'COUNTRY') values[f.id] = 'United States';
  }

  const fillRes = await helperPage.evaluate(async ({ tid, vals }) => {
    return chrome.runtime.sendMessage({ type: 'FILL_FIELDS', tabId: tid, values: vals });
  }, { tid: tabId, vals: values });
  expect(fillRes.success).toBe(true);

  const frame = page.frameLocator('#grnhse_iframe');
  await frame.locator('#submit_app').click();

  const submittedText = await frame.locator('#submitted-json').textContent();
  const payload = JSON.parse(submittedText || '{}');
  expect(payload['job_application[first_name]']).toBe('Ada');
  expect(payload['job_application[last_name]']).toBe('Lovelace');
  expect(payload['job_application[email]']).toBe('ada.lovelace@example.com');
  expect(payload['job_application[country]']).toBe('US');

  await helperPage.close();
  await page.close();
});

test('Lever ambiguous labels: does not put Personal Email into Reference Email or Current Company into Previous Company', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/lever.html`, { waitUntil: 'networkidle' });

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await helperPage.evaluate(async (targetUrl) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => t.url?.startsWith(targetUrl))?.id;
  }, `${fixtureServer.baseUrl}/lever.html`);

  const scanRes = await helperPage.evaluate(async (tid) => {
    return chrome.runtime.sendMessage({ type: 'SCAN_FORM', tabId: tid });
  }, tabId);
  expect(scanRes.success).toBe(true);

  const fields = scanRes.data?.fields || [];
  const refEmailField = fields.find((f: any) => f.name === 'reference_email');
  const prevOrgField = fields.find((f: any) => f.name === 'previous_org');

  // Personal email must NOT be matched to reference_email
  expect(refEmailField?.canonicalField).not.toBe('EMAIL');
  // Current company must NOT be matched to previous_org
  expect(prevOrgField?.canonicalField).not.toBe('COMPANY_NAME');

  await helperPage.close();
  await page.close();
});

test('Workday controlled SPA: native setter updates React state on submit + late-loading step 2', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/workday.html`, { waitUntil: 'networkidle' });

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await helperPage.evaluate(async (targetUrl) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => t.url?.startsWith(targetUrl))?.id;
  }, `${fixtureServer.baseUrl}/workday.html`);

  const scan1 = await helperPage.evaluate(async (tid) => chrome.runtime.sendMessage({ type: 'SCAN_FORM', tabId: tid }), tabId);
  const values1: Record<string, string> = {};
  for (const f of scan1.data.fields) {
    if (f.canonicalField === 'FIRST_NAME') values1[f.id] = 'Ada';
    if (f.canonicalField === 'EMAIL') values1[f.id] = 'ada.lovelace@example.com';
  }
  await helperPage.evaluate(async ({ tid, vals }) => chrome.runtime.sendMessage({ type: 'FILL_FIELDS', tabId: tid, values: vals }), { tid: tabId, vals: values1 });

  // Transition to Step 2 (pushState + late-loading field after 300ms)
  await page.click('#next-step-btn');
  await page.waitForSelector('#wd_city');

  const scan2 = await helperPage.evaluate(async (tid) => chrome.runtime.sendMessage({ type: 'SCAN_FORM', tabId: tid }), tabId);
  const cityField = scan2.data.fields.find((f: any) => f.canonicalField === 'CITY');
  expect(cityField).toBeTruthy();

  await helperPage.evaluate(
    async ({ tid, vals }) => chrome.runtime.sendMessage({ type: 'FILL_FIELDS', tabId: tid, values: vals }),
    { tid: tabId, vals: { [cityField.id]: 'London' } }
  );

  await page.click('#wd-submit');
  const submitted = JSON.parse((await page.locator('#submitted-json').textContent()) || '{}');
  expect(submitted.firstName).toBe('Ada');
  expect(submitted.email).toBe('ada.lovelace@example.com');
  expect(submitted.city).toBe('London');

  await helperPage.close();
  await page.close();
});

test('Ashby Shadow DOM + radios + checkboxes: open shadow DOM fills, closed shadow DOM inaccessible', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/ashby.html`, { waitUntil: 'networkidle' });

  const helperPage = await context.newPage();
  await helperPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await helperPage.evaluate(async (targetUrl) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => t.url?.startsWith(targetUrl))?.id;
  }, `${fixtureServer.baseUrl}/ashby.html`);

  const scanRes = await helperPage.evaluate(async (tid) => chrome.runtime.sendMessage({ type: 'SCAN_FORM', tabId: tid }), tabId);
  const fields = scanRes.data?.fields || [];

  const shadowName = fields.find((f: any) => f.name === 'fullName');
  const shadowEmail = fields.find((f: any) => f.name === 'email');
  const closedPhone = fields.find((f: any) => f.name === 'phone');

  expect(shadowName).toBeTruthy();
  expect(shadowEmail).toBeTruthy();
  // Closed shadow DOM cannot be pierced by content scripts
  expect(closedPhone).toBeUndefined();

  await helperPage.evaluate(
    async ({ tid, vals }) => chrome.runtime.sendMessage({ type: 'FILL_FIELDS', tabId: tid, values: vals }),
    { tid: tabId, vals: { [shadowName.id]: 'Ada Lovelace', [shadowEmail.id]: 'ada.lovelace@example.com' } }
  );

  await page.click('button[type="submit"]');
  const submitted = JSON.parse((await page.locator('#submitted-json').textContent()) || '{}');
  expect(submitted.shadowFullName).toBe('Ada Lovelace');
  expect(submitted.shadowEmail).toBe('ada.lovelace@example.com');

  await helperPage.close();
  await page.close();
});
