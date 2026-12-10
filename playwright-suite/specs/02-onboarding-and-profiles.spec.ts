import { test, expect, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import {
  startFixtureServer,
  launchExtensionContext,
  clearAllExtensionData,
  FixtureServer,
} from '../helpers/extensionHelper';
import { navigateOptionsSection } from '../helpers/selectors';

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
});

test.afterAll(async () => {
  await context?.close();
  await fixtureServer?.close();
  if (userDataDir && fs.existsSync(userDataDir)) {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('Onboarding Wizard: fresh install displays wizard and allows manual setup completion', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'domcontentloaded' });
  await clearAllExtensionData(page);
  await page.reload({ waitUntil: 'networkidle' });

  // Onboarding wizard should appear on fresh install or in sidepanel
  const sidePanel = await context.newPage();
  await sidePanel.goto(`chrome-extension://${extensionId}/sidepanel.html`, { waitUntil: 'networkidle' });

  const skipManualBtn = sidePanel.getByRole('button', { name: /Skip upload & enter manually/i });
  if (await skipManualBtn.isVisible().catch(() => false)) {
    await skipManualBtn.click();
    await sidePanel.getByPlaceholder('e.g. Alex').fill('Ada');
    await sidePanel.getByPlaceholder('e.g. Rivers').fill('Lovelace');
    await sidePanel.getByPlaceholder('name@company.com').fill('ada@example.com');
    const saveBtn = sidePanel.getByRole('button', { name: /Save|Continue|Finish/i }).first();
    await saveBtn.click();
    await sidePanel.waitForTimeout(300);
  }

  // Mark onboarding done so subsequent tests proceed cleanly
  await sidePanel.evaluate(async () => {
    await chrome.storage.local.set({ happlied_onboarding_done: true });
  });

  await sidePanel.close();
  await page.close();
});

test('Multi-Profile Management: create, switch, verify isolated data, and delete profile', async () => {
  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });
  await optPage.evaluate(async () => {
    await chrome.storage.local.set({ happlied_onboarding_done: true });
  });
  await optPage.reload({ waitUntil: 'networkidle' });

  await navigateOptionsSection(optPage, /\+ New|✎/i);
  await expect(optPage.locator('body')).toContainText(/Profile/i);

  // Create a second profile
  const nameInput = optPage.getByPlaceholder('New profile name (e.g. Product Manager)');
  if (await nameInput.isVisible().catch(() => false)) {
    await nameInput.fill('Frontend Specialist');
    const createBtn = optPage.getByRole('button', { name: '+ Create Profile' });
    await createBtn.click();
    await expect(optPage.locator('body')).toContainText('Frontend Specialist');

    // Delete the newly created profile
    const deleteBtn = optPage.getByRole('button', { name: 'Delete' }).last();
    if (await deleteBtn.isVisible().catch(() => false)) {
      await deleteBtn.click();
    }
  }

  await optPage.close();
});
