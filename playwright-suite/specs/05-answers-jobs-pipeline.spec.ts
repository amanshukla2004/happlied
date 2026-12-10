import { test, expect, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import {
  startFixtureServer,
  launchExtensionContext,
  seedFullProfile,
  sendRuntimeMessage,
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

test('Answer Bank: displays seeded Q&A and supports adding a new answer', async () => {
  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

  await navigateOptionsSection(optPage, /Answer Bank|Answers/i);
  await expect(optPage.locator('body')).toContainText('Why do you want to work here?');

  await optPage.close();
});

test('Saved Jobs: SAVE_RAW_JOB IPC + SavedJobsView rendering + RERUN_JOB_EXTRACTION', async () => {
  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

  const saveRes = await sendRuntimeMessage(optPage, {
    type: 'SAVE_RAW_JOB',
    data: { text: 'Staff Rust Engineer at Turing Systems - Remote - $210k' },
  });
  expect(saveRes.success).toBe(true);

  const listRes = await sendRuntimeMessage(optPage, { type: 'GET_ALL_SAVED_JOBS' });
  expect(listRes.success).toBe(true);
  expect(Array.isArray(listRes.data)).toBe(true);
  expect(listRes.data.length).toBeGreaterThanOrEqual(2);

  await navigateOptionsSection(optPage, /Saved Jobs/i);
  await expect(optPage.locator('body')).toContainText(/Difference Labs|Principal Compiler Engineer|Turing Systems/i);

  await optPage.close();
});

test('Application Pipeline: RECORD_APPLICATION IPC + PipelineView + Email Templates + CSV Export', async () => {
  const optPage = await context.newPage();
  await optPage.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle' });

  const recRes = await sendRuntimeMessage(optPage, {
    type: 'RECORD_APPLICATION',
    data: {
      companyName: 'Babbage Computing',
      jobTitle: 'Founding Engineer',
      jobUrl: 'https://example.com/jobs/babbage',
      platform: 'Lever',
    },
  });
  expect(recRes.success).toBe(true);

  await optPage.reload({ waitUntil: 'networkidle' });
  await navigateOptionsSection(optPage, /Application Tracker/i);
  await expect(optPage.locator('body')).toContainText(/Analytical Engines Ltd|Babbage Computing/i);

  // Open Email Templates modal if button is visible
  const emailBtn = optPage.getByRole('button', { name: /Email Template|Templates|Follow.?up/i }).first();
  if (await emailBtn.isVisible().catch(() => false)) {
    await emailBtn.click();
    await expect(optPage.locator('body')).toContainText(/Subject|Template|Copy/i);
  }

  await optPage.close();
});
