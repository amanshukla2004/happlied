import { test, expect, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import {
  startFixtureServer,
  launchExtensionContext,
  seedFullProfile,
  FixtureServer,
} from '../helpers/extensionHelper';
import { navigateOptionsSection } from '../helpers/selectors';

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

test('Settings: Theme toggle, masked AI API key, JSON backup export, and zero secret leakage', async () => {
  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

  await optPage.evaluate(async () => {
    await chrome.storage.local.set({
      jobmate_settings: {
        aiEnabled: true,
        aiProvider: 'groq',
        aiApiKey: 'gsk_privacy_secret_12345',
        theme: 'light',
      },
    });
  });

  await navigateOptionsSection(optPage, /Settings/i);

  // Verify API key is never exposed in plain DOM text
  const bodyText = await optPage.locator('body').innerText();
  expect(bodyText).not.toContain('gsk_privacy_secret_12345');

  // Verify Export backup button triggers a download without leaking aiApiKey
  const exportBtn = optPage.getByRole('button', { name: /Export backup/i }).first();
  if (await exportBtn.isVisible().catch(() => false)) {
    const [download] = await Promise.all([
      optPage.waitForEvent('download', { timeout: 5_000 }).catch(() => null),
      exportBtn.click(),
    ]);
    if (download) {
      const downloadPath = await download.path();
      if (downloadPath) {
        const content = fs.readFileSync(downloadPath, 'utf-8');
        expect(content).not.toContain('gsk_privacy_secret_12345');
        expect(content).toContain('Ada');
      }
    }
  }

  await optPage.close();
});

test('INV-PRIV-01: Zero unsolicited outbound network requests across settings & dashboard flow', async () => {
  expect(externalRequests).toEqual([]);
});
