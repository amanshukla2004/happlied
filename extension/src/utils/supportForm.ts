/**
 * Validates and formats an external support/feedback form URL,
 * appending the extension version query parameter when available.
 */
// @ts-nocheck

// 

export function resolveSupportFormUrl(
  rawUrl: string | undefined,
  extensionVersion?: string
): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return null;
    }

    const version =
      extensionVersion ??
      (typeof chrome !== 'undefined' && chrome.runtime?.getManifest
        ? chrome.runtime.getManifest().version
        : '');

    if (version && !url.searchParams.has('version')) {
      url.searchParams.set('version', version);
    }

    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Resolves the configured support form URL from Vite environment variables.
 */
export function getSupportFormUrl(): string | null {
  return resolveSupportFormUrl(import.meta.env.VITE_SUPPORT_FORM_URL);
}
