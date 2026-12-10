// @ts-nocheck
// 
// 
import { describe, it, expect, beforeEach } from 'vitest';
import { escapeCsvCell } from '../../extension/src/utils/csvExport';
import { storageService } from '../../extension/src/services/storage/storageService';
import { profileService } from '../../extension/src/services/profileService';

describe('Confirmed Bug Reproductions (expected to FAIL until fixed)', () => {
  beforeEach(async () => {
    await storageService.wipeAllData();
  });

  it('BUG-01 (INV-DATA-06): escapeCsvCell fails to neutralize leading-whitespace formula triggers ("  +1+1", " =CMD()")', () => {
    const escaped = escapeCsvCell('  +1+1');
    const inner = escaped.slice(1, -1).replace(/""/g, '"');
    expect(inner.startsWith("'")).toBe(true);
  });

  it('BUG-04 (INV-DATA-02): importAllData mutates IndexedDB before chrome.storage.local.set fails, leaving partial/corrupted state', async () => {
    await profileService.updateProfile({
      personal: {
        firstName: 'Original',
        lastName: 'User',
        fullName: 'Original User',
        email: 'orig@example.com',
        phone: '+1 5550000',
      },
    });

    const origSet = chrome.storage.local.set;
    (chrome.storage.local.set as any) = (_items: Record<string, unknown>, cb?: () => void) => {
      (chrome.runtime as any).lastError = { message: 'QUOTA_BYTES quota exceeded' };
      cb?.();
      (chrome.runtime as any).lastError = undefined;
    };

    try {
      await expect(
        storageService.importAllData({
          profile: {
            id: 'default-profile',
            personal: {
              firstName: 'Corrupted',
              lastName: 'Overwrite',
              fullName: 'Corrupted Overwrite',
              email: 'corrupt@example.com',
              phone: '+1 9999999',
            },
            address: { addressLine1: '', city: '', state: '', country: '', postalCode: '' },
            links: { linkedInUrl: '', githubUrl: '' },
            preferences: {
              preferredTitles: [],
              employmentType: ['Full-time'],
              preferredLocations: [],
              workModel: 'Flexible',
              willingToRelocate: false,
              workAuthorizationStatus: '',
              requiresVisaSponsorship: false,
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          achievements: ['Trigger chrome.storage.local.set failure'],
        })
      ).rejects.toThrow(/quota/i);

      // Atomic restore invariant: existing profile must NOT have been overwritten!
      profileService.clearCache();
      const after = await profileService.getProfile();
      expect(after.personal.firstName).toBe('Original');
    } finally {
      chrome.storage.local.set = origSet;
    }
  });
});
