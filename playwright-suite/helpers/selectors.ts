import { Page } from '@playwright/test';

export async function navigateOptionsSection(optPage: Page, labelPattern: RegExp): Promise<void> {
  const btn = optPage.getByRole('button', { name: labelPattern }).first();
  await btn.waitFor({ state: 'visible', timeout: 5_000 });
  await btn.click();
}

export async function switchSidePanelTab(sidePanelPage: Page, tabName: RegExp): Promise<void> {
  const tab = sidePanelPage.getByRole('tab', { name: tabName }).first();
  if (await tab.isVisible().catch(() => false)) {
    await tab.click();
    return;
  }
  const btn = sidePanelPage.getByRole('button', { name: tabName }).first();
  await btn.click();
}
