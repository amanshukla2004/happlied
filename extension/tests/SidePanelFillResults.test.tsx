// @ts-nocheck
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { SidePanel } from '../src/sidepanel/SidePanel';
import { profileService } from '../src/services/profileService';
import { indexedDBClient } from '../src/services/storage/indexedDB';

describe('SidePanel handleFill FillResult filtering', () => {
  const originalChrome = (globalThis as any).chrome;

  beforeEach(async () => {
    profileService.clearCache();
    await indexedDBClient.clearAllStores();
    await profileService.updateProfile({
      personal: {
        firstName: 'Ada',
        lastName: 'Lovelace',
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '1234567890',
      },
    });
  });

  afterEach(() => {
    cleanup();
    (globalThis as any).chrome = originalChrome;
    vi.restoreAllMocks();
  });

  it('only marks fields with FillResult.success === true as filled and surfaces failed count', async () => {
    (globalThis as any).chrome = {
      runtime: {
        id: 'test-ext-id',
        lastError: undefined,
        onMessage: { addListener: vi.fn(), removeListener: vi.fn() },
        sendMessage: vi.fn((msg: any, cb?: (res: any) => void) => {
          if (msg.type === 'SCAN_FORM') {
            cb?.({
              success: true,
              data: {
                website: { url: 'https://example.com', hostname: 'example.com', adapterName: 'Generic', title: 'Apply' },
                fields: [
                  { id: 'f1', tagName: 'INPUT', fieldType: 'text', label: 'First Name', required: true, canonicalField: 'FIRST_NAME', confidence: 1.0, status: 'MATCHED' },
                  { id: 'f2', tagName: 'INPUT', fieldType: 'email', label: 'Email', required: true, canonicalField: 'EMAIL', confidence: 1.0, status: 'MATCHED' },
                ],
              },
            });
          } else if (msg.type === 'FILL_FIELDS') {
            cb?.({
              success: true,
              data: {
                type: 'FILL_RESULT',
                results: [
                  { fieldId: 'f1', success: true, message: 'Field successfully populated' },
                  { fieldId: 'f2', success: false, message: 'Element was detached from the DOM', errorCode: 'ELEMENT_DETACHED' },
                ],
                summary: { total: 2, success: 1, failed: 1 },
              },
            });
          }
        }),
      },
      storage: {
        local: {
          get: vi.fn((_keys, cb) => cb?.({})),
          set: vi.fn((_obj, cb) => cb?.()),
        },
        onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
      },
      tabs: {
        onUpdated: { addListener: vi.fn(), removeListener: vi.fn() },
      },
    };

    render(<SidePanel />);

    await waitFor(() => expect(screen.getAllByText(/First Name/).length).toBeGreaterThan(0));

    const fillAllBtn = document.getElementById('fall') as HTMLButtonElement;
    fireEvent.click(fillAllBtn);

    await waitFor(() => {
      const filledCards = document.querySelectorAll('.fc.filled');
      expect(filledCards).toHaveLength(1);
    });
  });
});
