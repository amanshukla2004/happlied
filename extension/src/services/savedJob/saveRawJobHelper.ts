/*
 * Purpose: Shared helper for validating, bounding, saving, and extracting raw job text into SavedJobRepository.
 * Main exports/functions: buildSelectionJobText, saveRawJobFromText.
 * Connections: Imports JobExtractorService, savedJobRepository, boundTextInput, and SavedJobRecord; used by messageRouter.ts (SAVE_RAW_JOB) and serviceWorker.ts (contextMenus.onClicked).
 * Assumptions/risks: Safe to call in both MV3 service worker and Vitest environments; guards chrome.runtime.sendMessage availability.
 */
// @ts-nocheck

// 

import { JobExtractorService } from './jobExtractorService';
import { savedJobRepository } from './savedJobRepository';
import { SavedJobRecord } from '../../types/savedJob';
import { boundTextInput } from '../../utils/security';

function broadcastSavedJobsUpdated(): void {
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    try {
      chrome.runtime.sendMessage({ type: 'HAPPLIED_DATA_UPDATED' }, () => {
        void chrome.runtime?.lastError;
      });
    } catch {
      // Ignore when no extension UI listeners are open
    }
  }
}

/**
 * Formats highlighted webpage text for job extraction, optionally appending
 * the source HTTP(S) page URL if the selection does not already include a URL.
 */
export function buildSelectionJobText(selectionText: string, pageUrl?: string): string {
  const boundedSelection = boundTextInput(selectionText, 50000);
  if (!boundedSelection) {
    return '';
  }

  const trimmedUrl = (pageUrl || '').trim();
  const isHttpUrl = /^https?:\/\//i.test(trimmedUrl);
  const alreadyHasUrl = /https?:\/\/[^\s]+/i.test(boundedSelection);

  if (isHttpUrl && !alreadyHasUrl) {
    return boundTextInput(`${boundedSelection}\nURL: ${trimmedUrl}`, 50000);
  }

  return boundedSelection;
}

/**
 * Saves raw job text into IndexedDB using immediate heuristic extraction,
 * broadcasts a UI update, and then runs full AI/heuristic extraction.
 */
export async function saveRawJobFromText(
  rawInput: unknown
): Promise<{ success: true; data: SavedJobRecord } | { success: false; error: string }> {
  const rawText = boundTextInput(typeof rawInput === 'string' ? rawInput : '', 50000);
  if (!rawText) {
    return { success: false, error: 'Cannot save empty job text' };
  }

  const now = new Date().toISOString();
  const newId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  // Deterministic heuristic extraction for immediate non-blocking UI display
  const initialExtraction = JobExtractorService.extractHeuristically(rawText);
  const initialRecord: SavedJobRecord = {
    id: newId,
    rawText,
    ...initialExtraction,
    status: 'to-apply',
    extractionStatus: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  const savedRecord = await savedJobRepository.save(initialRecord);
  broadcastSavedJobsUpdated();
  const targetId = savedRecord.id;

  let finalRecord = savedRecord;
  try {
    const extracted = await JobExtractorService.extract(rawText);
    finalRecord = await savedJobRepository.update(targetId, {
      ...extracted,
      status: extracted.extractionStatus === 'failed' ? 'needs-review' : 'to-apply',
    });
  } catch (bgErr) {
    console.warn('[saveRawJobFromText] Background job extraction error:', bgErr);
    try {
      finalRecord = await savedJobRepository.update(targetId, {
        extractionStatus: 'failed',
        extractionError: bgErr instanceof Error ? bgErr.message : String(bgErr),
        status: 'needs-review',
      });
    } catch (updateErr) {
      console.warn('[saveRawJobFromText] Failed to mark extraction error:', updateErr);
    }
  }

  broadcastSavedJobsUpdated();
  return { success: true, data: finalRecord };
}
