// @ts-nocheck
// 
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SavedJobsView } from '../src/options/views/SavedJobsView';
import { SavedJobRecord } from '../src/types/savedJob';
import * as csvExport from '../src/utils/csvExport';

const makeJob = (id: string, title: string, company: string): SavedJobRecord => ({
  id,
  type: 'form',
  jobTitle: title,
  company,
  applyEmail: null,
  applyPhone: null,
  requiredSubject: null,
  requiredInstructions: null,
  formLink: `https://example.com/${id}`,
  formQuestions: [],
  deadline: null,
  summary: `${title} at ${company}`,
  jobDescription: null,
  rawText: `${title} at ${company}`,
  status: 'to-apply',
  extractionStatus: 'success',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

describe('SavedJobsView Export & Select All/Deselect All', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('supports Select All / Deselect All and exports selected jobs to CSV and JSON', () => {
    const downloadSpy = vi.spyOn(csvExport, 'downloadTextFile').mockImplementation(() => {});
    const jobs = [makeJob('j1', 'SDE-1', 'Alpha'), makeJob('j2', 'Frontend Intern', 'Beta')];

    render(
      <SavedJobsView
        savedJobs={jobs}
        onUpdateJob={vi.fn()}
        onDeleteJob={vi.fn()}
        onRerunExtraction={vi.fn()}
        onSaveRawJob={vi.fn()}
      />
    );

    // Select All button is visible in header
    const selectAllBtn = screen.getByRole('button', { name: /Select All \(2\)/i });
    fireEvent.click(selectAllBtn);

    // Export CSV (2) & Export JSON (2) buttons appear
    fireEvent.click(screen.getByRole('button', { name: /Export CSV \(2\)/i }));
    expect(downloadSpy).toHaveBeenCalledTimes(1);
    expect(downloadSpy.mock.calls[0][0]).toContain('SDE-1');
    expect(downloadSpy.mock.calls[0][0]).toContain('Frontend Intern');
    expect(downloadSpy.mock.calls[0][1]).toMatch(/^happlied_saved_jobs_\d{4}-\d{2}-\d{2}\.csv$/);

    fireEvent.click(screen.getByRole('button', { name: /Export JSON \(2\)/i }));
    expect(downloadSpy).toHaveBeenCalledTimes(2);
    const parsed = JSON.parse(downloadSpy.mock.calls[1][0]);
    expect(parsed).toHaveLength(2);
    expect(downloadSpy.mock.calls[1][1]).toMatch(/^happlied_saved_jobs_\d{4}-\d{2}-\d{2}\.json$/);

    // Deselect All clears selection
    const deselectBtn = screen.getAllByRole('button', { name: /Deselect All/i })[0];
    fireEvent.click(deselectBtn);
    expect(screen.getByRole('button', { name: /Select All \(2\)/i })).toBeTruthy();
  });
});
