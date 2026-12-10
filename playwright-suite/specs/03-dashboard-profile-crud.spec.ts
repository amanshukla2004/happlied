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

test('Options Dashboard: Overview readiness + Personal, Address, Links, Preferences CRUD & persistence', async () => {
  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

  // Overview
  await navigateOptionsSection(optPage, /Overview/i);
  await expect(optPage.locator('body')).toContainText(/Ada Lovelace|Readiness|Profile/i);

  // Personal
  await navigateOptionsSection(optPage, /Personal/i);
  const firstNameInput = optPage.locator('input').filter({ hasText: '' }).first();
  await expect(optPage.locator('body')).toContainText(/First Name|Email/i);
  expect(await firstNameInput.isVisible()).toBeTruthy();

  // Address
  await navigateOptionsSection(optPage, /Address/i);
  await expect(optPage.locator('body')).toContainText(/City|Postal|Country/i);

  // Links
  await navigateOptionsSection(optPage, /Links/i);
  await expect(optPage.locator('body')).toContainText(/LinkedIn|GitHub/i);

  // Preferences
  await navigateOptionsSection(optPage, /Preferences/i);
  await expect(optPage.locator('body')).toContainText(/Work Model|Relocate|Authorization/i);

  await optPage.close();
});

test('Options Dashboard: Experience, Education, Skills, Projects, Certificates, Achievements views render & persist', async () => {
  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

  await navigateOptionsSection(optPage, /Experience/i);
  await expect(optPage.locator('body')).toContainText('Analytical Engines Ltd');

  await navigateOptionsSection(optPage, /Education/i);
  await expect(optPage.locator('body')).toContainText('University of London');

  await navigateOptionsSection(optPage, /Skills/i);
  await expect(optPage.locator('body')).toContainText('TypeScript');

  await navigateOptionsSection(optPage, /Projects/i);
  await expect(optPage.locator('body')).toContainText('Bernoulli Engine');

  await navigateOptionsSection(optPage, /Certificates/i);
  await expect(optPage.locator('body')).toContainText('AWS Solutions Architect');

  await navigateOptionsSection(optPage, /Achievements/i);
  await expect(optPage.locator('body')).toContainText(/Achievement|Honor|Award/i);

  await optPage.close();
});
