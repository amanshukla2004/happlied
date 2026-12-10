// @ts-nocheck
// 
// 
import { describe, it, expect, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import { escapeCsvCell } from '../../extension/src/utils/csvExport';
import { storageService } from '../../extension/src/services/storage/storageService';
import { chromeStorageClient } from '../../extension/src/services/storage/chromeStorage';
import { profileService } from '../../extension/src/services/profileService';
import { ResumeParserService } from '../../extension/src/services/pdf/resumeParserService';
import { PDFParserService } from '../../extension/src/services/pdf/pdfParserService';

describe('Property-Based Invariants (fast-check)', () => {
  beforeEach(async () => {
    await storageService.wipeAllData();
  });

  it('INV-DATA-06: escapeCsvCell neutralizes formula triggers and produces valid RFC 4180 cells', () => {
    const formulaTriggerArb = fc.oneof(
      fc.string({ maxLength: 200 }),
      fc.constantFrom('=CMD()', '+1+1', '-2+3', '@SUM(A1)', '\t=1', '\r=1', ' =CMD()', '  +1+1', 'a,"b"\nc', '日本語=テスト')
    );
    fc.assert(
      fc.property(formulaTriggerArb, (raw) => {
        const escaped = escapeCsvCell(raw);
        expect(escaped.startsWith('"')).toBe(true);
        expect(escaped.endsWith('"')).toBe(true);

        // Unquote RFC 4180 cell
        const inner = escaped.slice(1, -1).replace(/""/g, '"');

        // Must never start with raw or whitespace-prefixed formula trigger (=, +, -, @, \t, \r)
        if (/^\s*[=+\-@\t\r]/.test(raw)) {
          expect(inner.startsWith("'")).toBe(true);
          expect(inner.slice(1)).toBe(raw);
        } else {
          expect(inner).toBe(raw);
        }
      }),
      { numRuns: 300 }
    );
  });

  it('INV-SEC-01: exportAllData never leaks aiApiKey in serialized JSON', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 8, maxLength: 64 }).filter((s) => !s.includes(' ') && /^[a-zA-Z0-9_-]+$/.test(s)),
        async (secretKey) => {
          const uniqueKey = `gsk_secret_${secretKey}`;
          await chromeStorageClient.saveSettings({
            aiEnabled: true,
            aiProvider: 'groq',
            aiApiKey: uniqueKey,
          });
          const exported = await storageService.exportAllData();
          const serialized = JSON.stringify(exported);
          expect(serialized).not.toContain(uniqueKey);
          expect((exported.settings as Record<string, unknown>).aiApiKey).toBeUndefined();
        }
      ),
      { numRuns: 20 }
    );
  });

  it('INV-DATA-02: importAllData rejects invalid non-object backups without wiping existing profile', async () => {
    await profileService.updateProfile({
      personal: {
        firstName: 'Ada',
        lastName: 'Lovelace',
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '+1 5550101',
      },
    });

    const invalidInputs = [null, undefined, '', 'corrupt', 123, true, [], ['a']];
    for (const bad of invalidInputs) {
      await expect(storageService.importAllData(bad as never)).rejects.toThrow();
      const after = await profileService.getProfile();
      expect(after.personal.email).toBe('ada@example.com');
    }
  });

  it('INV-SEC-02: importAllData strips prototype pollution keys and never overwrites aiApiKey', async () => {
    await chromeStorageClient.saveSettings({ aiApiKey: 'gsk_keep_my_key' });

    const maliciousJson = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted2":true}},"settings":{"theme":"dark","aiApiKey":"gsk_attacker_key"}}'
    );

    await storageService.importAllData(maliciousJson);

    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted2).toBeUndefined();
    const settings = await chromeStorageClient.getSettings();
    expect(settings.aiApiKey).toBe('gsk_keep_my_key');
  });

  it('INV-DATA-05: importAllData migrates legacy v1.0.x Saved applications to savedJobs', async () => {
    await storageService.importAllData({
      version: '1.0.0',
      applications: [
        {
          id: 'legacy-app-1',
          companyName: 'Acme Corp',
          jobTitle: 'Backend Engineer',
          jobUrl: 'https://acme.example/jobs/1',
          platform: 'Greenhouse',
          applicationDate: '2025-01-15',
          status: 'Saved',
          notes: 'Legacy saved job',
          createdAt: '2025-01-15T00:00:00.000Z',
          updatedAt: '2025-01-15T00:00:00.000Z',
        },
      ],
    });
    const exported = await storageService.exportAllData();
    expect(exported.savedJobs?.some((j) => j.company === 'Acme Corp' && j.jobTitle === 'Backend Engineer')).toBe(true);
  });

  it('INV-PDF-01: PDFParserService rejects empty, encrypted, and non-PDF binary buffers cleanly', async () => {
    await expect(PDFParserService.extractText(new Uint8Array(0))).rejects.toThrow(/empty/i);
    // PNG header
    await expect(PDFParserService.extractText(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))).rejects.toThrow();
    // ZIP/DOCX header
    await expect(PDFParserService.extractText(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]))).rejects.toThrow();
    // Encrypted PDF
    const encBytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<< /Encrypt 2 0 R >>\nendobj');
    await expect(PDFParserService.extractText(encBytes)).rejects.toThrow(/encrypted|password/i);
  });

  it('INV-PDF-01: ResumeParserService.parse never throws on arbitrary unicode or adversarial text', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 1000 }), (text) => {
        const parsed = ResumeParserService.parse(text);
        expect(Array.isArray(parsed.education)).toBe(true);
        expect(Array.isArray(parsed.experience)).toBe(true);
        expect(Array.isArray(parsed.projects)).toBe(true);
        expect(Array.isArray(parsed.skills)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });
});
