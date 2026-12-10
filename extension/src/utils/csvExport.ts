/*
 * Purpose: Shared RFC 4180 CSV cell escaping (with CWE-1236 formula-injection protection) and client-side Blob file download helper.
 * Main exports/functions: escapeCsvCell, downloadTextFile.
 * Connections: Imported by applicationService.ts, savedJobRepository.ts, PipelineView.tsx, and SavedJobsView.tsx.
 * Assumptions/risks: downloadTextFile requires a browser DOM (document + URL.createObjectURL).
 */

/**
 * Escapes a CSV cell per RFC 4180 and prefixes formula-triggering characters
 * (`=`, `+`, `-`, `@`, `\t`, `\r`) to neutralize CSV formula injection (CWE-1236).
 */
export function escapeCsvCell(val?: string | null): string {
  const str = String(val ?? '');
  const safe = /^\s*[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Triggers a client-side file download from an in-memory string using a Blob URL.
 */
export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
