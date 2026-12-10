// @ts-nocheck
// 
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { buildSelectionJobText, saveRawJobFromText } from '../src/services/savedJob/saveRawJobHelper';
import { savedJobRepository } from '../src/services/savedJob/savedJobRepository';
import { indexedDBClient } from '../src/services/storage/indexedDB';
import { JobExtractorService } from '../src/services/savedJob/jobExtractorService';

describe('saveRawJobHelper', () => {
  beforeEach(async () => {
    await indexedDBClient.clearAllStores();
    vi.restoreAllMocks();
  });

  describe('buildSelectionJobText', () => {
    it('returns empty string for blank or whitespace-only selection', () => {
      expect(buildSelectionJobText('   \n\t  ', 'https://example.com/jobs/1')).toBe('');
    });

    it('appends HTTP(S) pageUrl when selection does not already contain a URL', () => {
      const result = buildSelectionJobText(
        'Frontend Engineer at Acme Corp\nApply at jobs@acme.com',
        'https://acme.com/careers/frontend'
      );
      expect(result).toContain('Frontend Engineer at Acme Corp');
      expect(result).toContain('URL: https://acme.com/careers/frontend');
    });

    it('does not append pageUrl when selection already contains a URL', () => {
      const text = 'Apply here: https://forms.gle/abc123 for QA Intern at BetaLabs';
      const result = buildSelectionJobText(text, 'https://linkedin.com/feed/123');
      expect(result).toBe(text);
    });

    it('ignores non-HTTP URLs such as chrome:// or javascript:', () => {
      const text = 'Backend Developer at Gamma';
      expect(buildSelectionJobText(text, 'chrome://extensions')).toBe(text);
      expect(buildSelectionJobText(text, 'javascript:alert(1)')).toBe(text);
      expect(buildSelectionJobText(text, 'file:///C:/temp/job.html')).toBe(text);
    });
  });

  describe('saveRawJobFromText', () => {
    it('rejects empty or non-string input', async () => {
      expect(await saveRawJobFromText('')).toEqual({
        success: false,
        error: 'Cannot save empty job text',
      });
      expect(await saveRawJobFromText(null)).toEqual({
        success: false,
        error: 'Cannot save empty job text',
      });
    });

    it('saves extracted job into IndexedDB and marks status to-apply on success', async () => {
      const res = await saveRawJobFromText(
        'Role: QA Intern\nCompany: TechCorp\nEmail: jobs@techcorp.com\nSubject: QA Intern Application'
      );

      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.jobTitle).toBe('QA Intern');
        expect(res.data.company).toBe('TechCorp');
        expect(res.data.applyEmail).toBe('jobs@techcorp.com');
        expect(res.data.status).toBe('to-apply');

        const stored = await savedJobRepository.getById(res.data.id);
        expect(stored).not.toBeNull();
        expect(stored?.jobTitle).toBe('QA Intern');
      }
    });

    it('marks job as needs-review if extraction throws', async () => {
      vi.spyOn(JobExtractorService, 'extract').mockRejectedValueOnce(new Error('LLM timeout'));

      const res = await saveRawJobFromText('Hiring Software Engineer at Delta Inc');
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.extractionStatus).toBe('failed');
        expect(res.data.extractionError).toBe('LLM timeout');
        expect(res.data.status).toBe('needs-review');
      }
    });
  });
});
