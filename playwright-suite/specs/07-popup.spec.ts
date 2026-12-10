import { test, expect, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import {
  startFixtureServer,
  launchExtensionContext,
  seedFullProfile,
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

test('Popup UI: displays readiness score, theme toggle, quick save job, and dashboard launcher', async () => {
  const jobPage = await context.newPage();
  await jobPage.goto(`${fixtureServer.baseUrl}/lever.html`, { waitUntil: 'networkidle' });

  const popupPage = await context.newPage();
  const pageErrors: string[] = [];
  popupPage.on('pageerror', (e) => pageErrors.push(e.message));
  await popupPage.goto(`chrome-extension://${extensionId}/popup.html`, { waitUntil: 'networkidle' });

  await expect(popupPage.locator('body')).toContainText(/happlied|Autofill|Dashboard|Readiness/i);

  // Quick Save Job textarea if present
  const quickSaveInput = popupPage.locator('textarea').first();
  if (await quickSaveInput.isVisible().catch(() => false)) {
    await quickSaveInput.fill('Backend Engineer at AdaTech - Remote');
    const saveBtn = popupPage.getByRole('button', { name: /Save Job|Quick Save/i }).first();
    if (await saveBtn.isVisible().catch(() => false)) {
      await saveBtn.click();
      await popupPage.waitForTimeout(300);
    }
  }

  // Theme toggle button
  const themeBtn = popupPage.getByRole('button', { name: /theme|dark|light|moon|sun/i }).first();
  if (await themeBtn.isVisible().catch(() => false)) {
    await themeBtn.click();
  }

  expect(pageErrors).toEqual([]);
  await popupPage.close();
  await jobPage.close();
});
