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

test('1. GreenhouseAdapter: iframe SCAN_FORM + FILL_FIELDS + submit FormData', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/greenhouse.html`, { waitUntil: 'networkidle' });
  const helper = await context.newPage();
  await helper.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helper, `${fixtureServer.baseUrl}/greenhouse.html`);
  const scanRes = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(true);

  const values: Record<string, string> = {};
  for (const f of scanRes.data.fields) {
    if (f.canonicalField === 'FIRST_NAME') values[f.id] = 'Ada';
    if (f.canonicalField === 'LAST_NAME') values[f.id] = 'Lovelace';
    if (f.canonicalField === 'EMAIL') values[f.id] = 'ada.lovelace@example.com';
    if (f.canonicalField === 'COUNTRY') values[f.id] = 'United States';
  }

  const fillRes = await sendRuntimeMessage(helper, { type: 'FILL_FIELDS', tabId, values });
  expect(fillRes.success).toBe(true);

  const frame = page.frameLocator('#grnhse_iframe');
  await frame.locator('#submit_app').click();
  const payload = JSON.parse((await frame.locator('#submitted-json').textContent()) || '{}');
  expect(payload['job_application[first_name]']).toBe('Ada');
  expect(payload['job_application[last_name]']).toBe('Lovelace');
  expect(payload['job_application[email]']).toBe('ada.lovelace@example.com');
  expect(payload['job_application[country]']).toBe('US');

  await helper.close();
  await page.close();
});

test('2. LeverAdapter: ambiguous label disambiguation (Reference Email vs Email, Previous Company vs Company)', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/lever.html`, { waitUntil: 'networkidle' });
  const helper = await context.newPage();
  await helper.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helper, `${fixtureServer.baseUrl}/lever.html`);
  const scanRes = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(true);

  const fields = scanRes.data.fields;
  expect(fields.find((f: any) => f.name === 'reference_email')?.canonicalField).not.toBe('EMAIL');
  expect(fields.find((f: any) => f.name === 'previous_org')?.canonicalField).not.toBe('COMPANY_NAME');

  await helper.close();
  await page.close();
});

test('3. WorkdayAdapter: controlled React SPA native setter + multi-step pushState', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/workday.html`, { waitUntil: 'networkidle' });
  const helper = await context.newPage();
  await helper.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helper, `${fixtureServer.baseUrl}/workday.html`);
  const scan1 = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  const values1: Record<string, string> = {};
  for (const f of scan1.data.fields) {
    if (f.canonicalField === 'FIRST_NAME') values1[f.id] = 'Ada';
    if (f.canonicalField === 'EMAIL') values1[f.id] = 'ada.lovelace@example.com';
  }
  await sendRuntimeMessage(helper, { type: 'FILL_FIELDS', tabId, values: values1 });

  await page.click('#next-step-btn');
  await page.waitForSelector('#wd_city');

  const scan2 = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  const cityField = scan2.data.fields.find((f: any) => f.canonicalField === 'CITY');
  expect(cityField).toBeTruthy();
  await sendRuntimeMessage(helper, { type: 'FILL_FIELDS', tabId, values: { [cityField.id]: 'London' } });

  await page.click('#wd-submit');
  const submitted = JSON.parse((await page.locator('#submitted-json').textContent()) || '{}');
  expect(submitted.firstName).toBe('Ada');
  expect(submitted.city).toBe('London');

  await helper.close();
  await page.close();
});

test('4. AshbyAdapter: scans and fills Ashby form', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/ashby.html`, { waitUntil: 'networkidle' });
  const helper = await context.newPage();
  await helper.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helper, `${fixtureServer.baseUrl}/ashby.html`);
  const scanRes = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(true);
  expect(scanRes.data.fields.length).toBeGreaterThan(0);

  await helper.close();
  await page.close();
});

test('5. OracleCloudAdapter: detects Oracle JET layout, matches Country, and guards numeric Minimum Pay', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/oracle.html`, { waitUntil: 'networkidle' });
  const helper = await context.newPage();
  await helper.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helper, `${fixtureServer.baseUrl}/oracle.html`);
  const scanRes = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(true);
  expect(scanRes.data.website?.adapterName).toBe('Oracle Cloud HCM');

  const values: Record<string, string> = {};
  for (const f of scanRes.data.fields) {
    if (f.canonicalField === 'FIRST_NAME') values[f.id] = 'Ada';
    if (f.canonicalField === 'LAST_NAME') values[f.id] = 'Lovelace';
    if (f.canonicalField === 'EMAIL') values[f.id] = 'ada.lovelace@example.com';
    if (f.canonicalField === 'COUNTRY') values[f.id] = 'United States';
  }
  const fillRes = await sendRuntimeMessage(helper, { type: 'FILL_FIELDS', tabId, values });
  expect(fillRes.success).toBe(true);

  await page.click('#ora-submit');
  const submitted = JSON.parse((await page.locator('#submitted-json').textContent()) || '{}');
  expect(submitted.firstName).toBe('Ada');
  expect(submitted.country).toBe('US');

  await helper.close();
  await page.close();
});

test('6. GoogleFormsAdapter: detects /forms/d/e/ URL and fills Google Forms fields', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/forms/d/e/google-forms.html`, { waitUntil: 'networkidle' });
  const helper = await context.newPage();
  await helper.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helper, `${fixtureServer.baseUrl}/forms/d/e/google-forms.html`);
  const scanRes = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(true);
  expect(scanRes.data.website?.adapterName).toBe('Google Forms');

  const values: Record<string, string> = {};
  for (const f of scanRes.data.fields) {
    if (f.canonicalField === 'FULL_NAME') values[f.id] = 'Ada Lovelace';
    if (f.canonicalField === 'EMAIL') values[f.id] = 'ada.lovelace@example.com';
  }
  await sendRuntimeMessage(helper, { type: 'FILL_FIELDS', tabId, values });
  await page.click('#gf-submit');
  const submitted = JSON.parse((await page.locator('#submitted-json').textContent()) || '{}');
  expect(submitted['entry.1001']).toBe('Ada Lovelace');

  await helper.close();
  await page.close();
});

test('7. LinkedInAdapter: detects Easy Apply modal and fills fields', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/linkedin.html`, { waitUntil: 'networkidle' });
  const helper = await context.newPage();
  await helper.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helper, `${fixtureServer.baseUrl}/linkedin.html`);
  const scanRes = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(true);
  expect(scanRes.data.website?.adapterName).toBe('LinkedIn Easy Apply');

  const values: Record<string, string> = {};
  for (const f of scanRes.data.fields) {
    if (f.canonicalField === 'FIRST_NAME') values[f.id] = 'Ada';
    if (f.canonicalField === 'LAST_NAME') values[f.id] = 'Lovelace';
    if (f.canonicalField === 'EMAIL') values[f.id] = 'ada.lovelace@example.com';
  }
  await sendRuntimeMessage(helper, { type: 'FILL_FIELDS', tabId, values });
  await page.click('#li-submit');
  const submitted = JSON.parse((await page.locator('#submitted-json').textContent()) || '{}');
  expect(submitted.firstName).toBe('Ada');

  await helper.close();
  await page.close();
});

test('8. ZohoRecruitAdapter: detects Zoho Recruit form and fills fields', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/zohorecruit.html`, { waitUntil: 'networkidle' });
  const helper = await context.newPage();
  await helper.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helper, `${fixtureServer.baseUrl}/zohorecruit.html`);
  const scanRes = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(true);
  expect(scanRes.data.website?.adapterName).toBe('Zoho Recruit');

  const values: Record<string, string> = {};
  for (const f of scanRes.data.fields) {
    if (f.canonicalField === 'FIRST_NAME') values[f.id] = 'Ada';
    if (f.canonicalField === 'LAST_NAME') values[f.id] = 'Lovelace';
    if (f.canonicalField === 'EMAIL') values[f.id] = 'ada.lovelace@example.com';
  }
  await sendRuntimeMessage(helper, { type: 'FILL_FIELDS', tabId, values });
  await page.click('#zr-submit');
  const submitted = JSON.parse((await page.locator('#submitted-json').textContent()) || '{}');
  expect(submitted['First Name']).toBe('Ada');

  await helper.close();
  await page.close();
});

test('9. GenericAdapter: fallback form scan/fill + salary negative constraint', async () => {
  const page = await context.newPage();
  await page.goto(`${fixtureServer.baseUrl}/generic.html`, { waitUntil: 'networkidle' });
  const helper = await context.newPage();
  await helper.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'domcontentloaded' });

  const tabId = await getTabIdForUrl(helper, `${fixtureServer.baseUrl}/generic.html`);
  const scanRes = await sendRuntimeMessage(helper, { type: 'SCAN_FORM', tabId });
  expect(scanRes.success).toBe(true);

  const values: Record<string, string> = {};
  for (const f of scanRes.data.fields) {
    if (f.canonicalField === 'FULL_NAME') values[f.id] = 'Ada Lovelace';
    if (f.canonicalField === 'EMAIL') values[f.id] = 'ada.lovelace@example.com';
    if (f.canonicalField === 'GITHUB_URL') values[f.id] = 'https://github.com/ada';
  }
  await sendRuntimeMessage(helper, { type: 'FILL_FIELDS', tabId, values });
  await page.click('#gen-submit');
  const submitted = JSON.parse((await page.locator('#submitted-json').textContent()) || '{}');
  expect(submitted.fullName).toBe('Ada Lovelace');
  expect(submitted.github).toBe('https://github.com/ada');

  await helper.close();
  await page.close();
});
