// @ts-nocheck
// 
import { describe, it, expect, afterEach } from 'vitest';
import { resolveSupportFormUrl } from '../src/utils/supportForm';

describe('resolveSupportFormUrl', () => {
  const originalGetManifest = chrome.runtime.getManifest;

  afterEach(() => {
    chrome.runtime.getManifest = originalGetManifest;
  });

  it('returns null when URL is undefined, empty, or whitespace', () => {
    expect(resolveSupportFormUrl(undefined, '1.0.6')).toBeNull();
    expect(resolveSupportFormUrl('', '1.0.6')).toBeNull();
    expect(resolveSupportFormUrl('   ', '1.0.6')).toBeNull();
  });

  it('returns null for malformed URLs', () => {
    expect(resolveSupportFormUrl('not-a-valid-url', '1.0.6')).toBeNull();
  });

  it('rejects non-http(s) URLs such as javascript: or data:', () => {
    expect(resolveSupportFormUrl('javascript:alert(1)', '1.0.6')).toBeNull();
    expect(resolveSupportFormUrl('data:text/html,hi', '1.0.6')).toBeNull();
  });

  it('appends version query parameter when version is provided', () => {
    expect(resolveSupportFormUrl('https://tally.so/r/Kp6GXD', '1.0.6')).toBe(
      'https://tally.so/r/Kp6GXD?version=1.0.6'
    );
  });

  it('preserves existing query parameters when appending version', () => {
    expect(resolveSupportFormUrl('https://tally.so/r/Kp6GXD?source=options', '1.0.6')).toBe(
      'https://tally.so/r/Kp6GXD?source=options&version=1.0.6'
    );
  });

  it('does not overwrite an existing version parameter on the URL', () => {
    expect(resolveSupportFormUrl('https://tally.so/r/Kp6GXD?version=0.9.0', '1.0.6')).toBe(
      'https://tally.so/r/Kp6GXD?version=0.9.0'
    );
  });

  it('reads extension version from chrome.runtime.getManifest() when version is omitted', () => {
    chrome.runtime.getManifest = () => ({ version: '2.1.0' } as chrome.runtime.Manifest);
    expect(resolveSupportFormUrl('https://tally.so/r/Kp6GXD')).toBe(
      'https://tally.so/r/Kp6GXD?version=2.1.0'
    );
  });
});
