import { test, expect, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import {
  startFixtureServer,
  launchExtensionContext,
  seedFullProfile,
  mockAiEndpoints,
  getTabIdForUrl,
  sendRuntimeMessage,
  FixtureServer,
} from '../helpers/extensionHelper';
import { switchSidePanelTab } from '../helpers/selectors';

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

  await mockAiEndpoints(context);

  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'domcontentloaded' });
  await seedFullProfile(optPage);
  await optPage.evaluate(async () => {
    await chrome.storage.local.set({
      jobmate_settings: {
        aiEnabled: true,
        aiProvider: 'groq',
        aiApiKey: 'gsk_mocked_sidepanel_key',
        aiModel: 'llama-3.3-70b-versatile',
      },
    });
  });
  await optPage.close();
});

test.afterAll(async () => {
  await context?.close();
  await fixtureServer?.close();
  if (userDataDir && fs.existsSync(userDataDir)) {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('SidePanel Copilot: all 5 tabs (Autofill, Copy, Resume, AI, Answers) + SCRAPE_JOB_DESCRIPTION', async () => {
  const jobPage = await context.newPage();
  await jobPage.goto(`${fixtureServer.baseUrl}/job-posting.html`, { waitUntil: 'networkidle' });

  const sidePanelPage = await context.newPage();
  const pageErrors: string[] = [];
  sidePanelPage.on('pageerror', (e) => pageErrors.push(e.message));
  await sidePanelPage.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'networkidle' });

  // Tab 1: Autofill
  await switchSidePanelTab(sidePanelPage, /Autofill/i);
  await expect(sidePanelPage.locator('body')).toContainText(/Autofill|Scan/i);

  // Tab 2: Copy Vault
  await switchSidePanelTab(sidePanelPage, /Copy/i);
  await expect(sidePanelPage.locator('body')).toContainText(/Personal & Contact|Analytical Engines Ltd|Bernoulli Engine/i);

  // Tab 3: Resume / JD Match + SCRAPE_JOB_DESCRIPTION IPC
  await switchSidePanelTab(sidePanelPage, /Resume|Match/i);
  const tabId = await getTabIdForUrl(sidePanelPage, `${fixtureServer.baseUrl}/job-posting.html`);
  const scrapeRes = await sidePanelPage.evaluate(async (tid) => {
    return chrome.tabs.sendMessage(tid, { type: 'SCRAPE_JOB_DESCRIPTION' });
  }, tabId);
  expect(scrapeRes.success).toBe(true);
  expect(JSON.stringify(scrapeRes.data)).toContain('TypeScript');

  // Tab 4: AI (Q&A, Cover Letter, Match)
  await switchSidePanelTab(sidePanelPage, /^AI$/i);
  await expect(sidePanelPage.locator('body')).toContainText(/Q&A|Cover Letter|Match/i);

  // Tab 5: Answers
  await switchSidePanelTab(sidePanelPage, /Answers/i);
  await expect(sidePanelPage.locator('body')).toContainText(/Why do you want to work here\?/i);

  // Also verify HIGHLIGHT_FIELD IPC does not error on a form page
  const formPage = await context.newPage();
  await formPage.goto(`${fixtureServer.baseUrl}/lever.html`, { waitUntil: 'networkidle' });
  const formTabId = await getTabIdForUrl(sidePanelPage, `${fixtureServer.baseUrl}/lever.html`);
  const scanRes = await sendRuntimeMessage(sidePanelPage, { type: 'SCAN_FORM', tabId: formTabId });
  expect(scanRes.success).toBe(true);
  const firstField = scanRes.data.fields[0];
  if (firstField) {
    await sendRuntimeMessage(sidePanelPage, {
      type: 'HIGHLIGHT_FIELD',
      tabId: formTabId,
      fieldId: firstField.id,
      highlight: true,
    });
  }

  expect(pageErrors).toEqual([]);
  await formPage.close();
  await sidePanelPage.close();
  await jobPage.close();
});
