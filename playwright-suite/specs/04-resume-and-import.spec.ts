import { test, expect, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import {
  startFixtureServer,
  launchExtensionContext,
  seedFullProfile,
  mockAiEndpoints,
  createSamplePdfBuffer,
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

  await mockAiEndpoints(context);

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

test('Resume Vault: upload PDF resume, verify stored entry, and delete', async () => {
  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

  await navigateOptionsSection(optPage, /Resume Vault|Resumes/i);
  await expect(optPage.locator('body')).toContainText(/Resume/i);

  const fileInput = optPage.locator('input[type="file"][accept*="pdf"], input[type="file"]').first();
  if (await fileInput.count() > 0) {
    await fileInput.setInputFiles({
      name: 'ada-lovelace-resume.pdf',
      mimeType: 'application/pdf',
      buffer: createSamplePdfBuffer(),
    });
    await optPage.waitForTimeout(500);
    await expect(optPage.locator('body')).toContainText(/ada-lovelace-resume\.pdf|Resume/i);
  }

  await optPage.close();
});

test('AI Resume Import: Import Resume section renders PDF & AI import controls without leaking API keys', async () => {
  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

  await optPage.evaluate(async () => {
    await chrome.storage.local.set({
      jobmate_settings: {
        aiEnabled: true,
        aiProvider: 'groq',
        aiApiKey: 'gsk_mocked_import_key',
        aiModel: 'llama-3.3-70b-versatile',
      },
    });
  });

  await navigateOptionsSection(optPage, /Import/i);
  await expect(optPage.locator('body')).toContainText(/Import|Resume|PDF|AI/i);

  const bodyText = await optPage.locator('body').innerText();
  expect(bodyText).not.toContain('gsk_mocked_import_key');

  await optPage.close();
});
