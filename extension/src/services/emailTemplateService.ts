/*
 * Purpose: Manages CRUD and single-active state for Saved Jobs Email Templates in chrome.storage.local (with localStorage fallback).
 * Main exports/functions: EmailTemplateService, emailTemplateService (listTemplates, getActiveTemplate, saveTemplate, setActiveTemplate, deleteTemplate).
 * Connections: Imports EmailTemplate / DEFAULT_EMAIL_TEMPLATE_* (types/emailTemplate.ts).
 */
// @ts-nocheck

// 

import {
  DEFAULT_EMAIL_TEMPLATE_CONTENT,
  DEFAULT_EMAIL_TEMPLATE_ID,
  EmailTemplate,
} from '../types/emailTemplate';

const STORAGE_KEY = 'happlied_email_templates';

interface StoredEmailTemplatesState {
  templates: EmailTemplate[];
}

export class EmailTemplateService {
  private writeQueue: Promise<unknown> = Promise.resolve();
  private memoryTemplates: EmailTemplate[] | null = null;

  private hasChromeStorage(): boolean {
    return typeof chrome !== 'undefined' && !!chrome?.storage?.local;
  }

  private createDefaultTemplate(): EmailTemplate {
    const now = new Date().toISOString();
    return {
      id: DEFAULT_EMAIL_TEMPLATE_ID,
      name: DEFAULT_EMAIL_TEMPLATE_CONTENT.name,
      subject: DEFAULT_EMAIL_TEMPLATE_CONTENT.subject,
      body: DEFAULT_EMAIL_TEMPLATE_CONTENT.body,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
  }

  private normalizeActiveInvariant(templates: EmailTemplate[]): EmailTemplate[] {
    if (templates.length === 0) return [];
    const activeIndex = templates.findIndex((t) => t.isActive);
    const chosenIndex = activeIndex >= 0 ? activeIndex : 0;
    return templates.map((t, idx) => ({
      ...t,
      isActive: idx === chosenIndex,
    }));
  }

  private async readRaw(): Promise<EmailTemplate[] | null> {
    if (this.hasChromeStorage()) {
      return new Promise((resolve) => {
        chrome.storage.local.get([STORAGE_KEY], (res) => {
          if (chrome.runtime?.lastError) {
            resolve(null);
            return;
          }
          const state = res?.[STORAGE_KEY] as StoredEmailTemplatesState | undefined;
          resolve(Array.isArray(state?.templates) ? state.templates : this.memoryTemplates);
        });
      });
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StoredEmailTemplatesState;
      return Array.isArray(parsed?.templates) ? parsed.templates : null;
    } catch {
      return null;
    }
  }

  private async writeRaw(templates: EmailTemplate[]): Promise<EmailTemplate[]> {
    const normalized = this.normalizeActiveInvariant(templates);
    this.memoryTemplates = normalized;
    const payload: StoredEmailTemplatesState = { templates: normalized };

    if (this.hasChromeStorage()) {
      await new Promise<void>((resolve, reject) => {
        chrome.storage.local.set({ [STORAGE_KEY]: payload }, () => {
          if (chrome.runtime?.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          resolve();
        });
      });
      return normalized;
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore fallback write errors
    }
    return normalized;
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(fn);
    this.writeQueue = run.catch(() => {});
    return run;
  }

  async listTemplates(): Promise<EmailTemplate[]> {
    const existing = await this.readRaw();
    if (!existing) {
      return this.enqueue(async () => {
        const recheck = await this.readRaw();
        if (recheck && recheck.length > 0) return this.normalizeActiveInvariant(recheck);
        return this.writeRaw([this.createDefaultTemplate()]);
      });
    }
    return this.normalizeActiveInvariant(existing);
  }

  async getActiveTemplate(): Promise<EmailTemplate | null> {
    const list = await this.listTemplates();
    return list.find((t) => t.isActive) || list[0] || null;
  }

  async saveTemplate(input: {
    id?: string;
    name: string;
    subject: string;
    body: string;
    setActive?: boolean;
  }): Promise<EmailTemplate[]> {
    return this.enqueue(async () => {
      const list = (await this.readRaw()) ?? [this.createDefaultTemplate()];
      const now = new Date().toISOString();
      const targetId = input.id || `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const existing = list.find((t) => t.id === targetId);
      const shouldActivate = input.setActive ?? (list.length === 0 || (existing ? existing.isActive : false));

      const record: EmailTemplate = {
        id: targetId,
        name: input.name.trim() || 'Untitled Template',
        subject: input.subject.trim() || DEFAULT_EMAIL_TEMPLATE_CONTENT.subject,
        body: input.body,
        isActive: shouldActivate,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      const next = list
        .filter((t) => t.id !== targetId)
        .map((t) => (shouldActivate ? { ...t, isActive: false } : t));

      if (existing) {
        const idx = list.findIndex((t) => t.id === targetId);
        next.splice(idx, 0, record);
      } else {
        next.push(record);
      }

      return this.writeRaw(next);
    });
  }

  async setActiveTemplate(id: string): Promise<EmailTemplate[]> {
    return this.enqueue(async () => {
      const list = (await this.readRaw()) ?? [];
      if (!list.some((t) => t.id === id)) return this.normalizeActiveInvariant(list);
      const next = list.map((t) => ({ ...t, isActive: t.id === id }));
      return this.writeRaw(next);
    });
  }

  async deleteTemplate(id: string): Promise<EmailTemplate[]> {
    return this.enqueue(async () => {
      const list = (await this.readRaw()) ?? [];
      const next = list.filter((t) => t.id !== id);
      return this.writeRaw(next);
    });
  }
}

export const emailTemplateService = new EmailTemplateService();
