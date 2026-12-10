// @ts-nocheck
// 
// 
import 'fake-indexeddb/auto';
import { vi } from 'vitest';

const storageData: Record<string, unknown> = {};

(globalThis as unknown as { __mockChromeStorageData: Record<string, unknown> }).__mockChromeStorageData = storageData;

(globalThis as unknown as { chrome: unknown }).chrome = {
  runtime: {
    id: 'test-extension-id',
    lastError: undefined as { message: string } | undefined,
    sendMessage: vi.fn((_msg: unknown, cb?: (res: unknown) => void) => {
      cb?.({ success: true });
      return Promise.resolve({ success: true });
    }),
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    onInstalled: { addListener: vi.fn() },
    onStartup: { addListener: vi.fn() },
    openOptionsPage: vi.fn(),
  },
  storage: {
    local: {
      get: vi.fn((keys: string | string[] | null, cb?: (items: Record<string, unknown>) => void) => {
        const result: Record<string, unknown> = {};
        if (keys === null) {
          Object.assign(result, storageData);
        } else if (Array.isArray(keys)) {
          for (const k of keys) {
            if (k in storageData) result[k] = storageData[k];
          }
        } else if (typeof keys === 'string') {
          if (keys in storageData) result[keys] = storageData[keys];
        }
        cb?.(result);
        return Promise.resolve(result);
      }),
      set: vi.fn((items: Record<string, unknown>, cb?: () => void) => {
        Object.assign(storageData, items);
        cb?.();
        return Promise.resolve();
      }),
      remove: vi.fn((keys: string | string[], cb?: () => void) => {
        const arr = Array.isArray(keys) ? keys : [keys];
        for (const k of arr) delete storageData[k];
        cb?.();
        return Promise.resolve();
      }),
      clear: vi.fn((cb?: () => void) => {
        for (const k of Object.keys(storageData)) delete storageData[k];
        cb?.();
        return Promise.resolve();
      }),
    },
    session: {
      remove: vi.fn(),
    },
    onChanged: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
  },
};
