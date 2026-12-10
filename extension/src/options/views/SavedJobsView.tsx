/*
 * Purpose: Options view for browsing, searching, filtering by type/status, and managing saved job postings.
 * Main exports/functions: SavedJobsViewProps interface, SavedJobsView component.
 * Connections: Imports SavedJobRecord/SavedJobStatus (types/savedJob.ts), SavedJobDetailModal, safeOpenExternalUrl (utils/security.ts), and UI primitives; rendered by Options.tsx (backed by savedJobRepository).
 * Assumptions/risks: Relies on parent Options.tsx callbacks for updates, deletion, and AI re-extraction.
 */
// @ts-nocheck

// 

import React, { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { SavedJobRecord, SavedJobStatus } from '../../types/savedJob';
import { UserProfile } from '../../types/profile';
import { EmailTemplate } from '../../types/emailTemplate';
import { SavedJobDetailModal } from './SavedJobDetailModal';
import { EmailTemplatesModal } from './EmailTemplatesModal';
import { safeOpenExternalUrl, safeCopyToClipboard } from '../../utils/security';
import { savedJobRepository } from '../../services/savedJob/savedJobRepository';
import { emailTemplateService } from '../../services/emailTemplateService';
import { buildGmailComposeUrl, renderEmailTemplate } from '../../utils/gmailCompose';
import { downloadTextFile } from '../../utils/csvExport';
import {
  BookmarkPlus,
  Search,
  Copy,
  ExternalLink,
  Check,
  Trash2,
  Eye,
  Sparkles,
  Phone,
  Download,
  Mail,
} from 'lucide-react';

export interface SavedJobsViewProps {
  savedJobs: SavedJobRecord[];
  profile?: UserProfile | null;
  onUpdateJob: (id: string, partial: Partial<SavedJobRecord>) => Promise<void>;
  onDeleteJob: (id: string) => Promise<void>;
  onRerunExtraction: (id: string) => Promise<void>;
  onSaveRawJob: (text: string) => Promise<void>;
}

export const SavedJobsView: React.FC<SavedJobsViewProps> = ({
  savedJobs,
  profile,
  onUpdateJob,
  onDeleteJob,
  onRerunExtraction,
  onSaveRawJob,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');

  // Inline Quick Save Box in Dashboard
  const [showQuickSave, setShowQuickSave] = useState(false);
  const [quickSaveText, setQuickSaveText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Detail Modal
  const [selectedJob, setSelectedJob] = useState<SavedJobRecord | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Email Templates Modal
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);

  useEffect(() => {
    emailTemplateService.listTemplates().then(setTemplates).catch(() => {});
  }, []);

  useEffect(() => {
    const validIds = new Set(savedJobs.map((j) => j.id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [savedJobs]);

  const activeTemplate = templates.find((t) => t.isActive) || templates[0] || null;

  const handleOpenGmail = async (job: SavedJobRecord, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!job.applyEmail) return;
    const tpl = activeTemplate || (await emailTemplateService.getActiveTemplate());
    if (!tpl) {
      setShowTemplatesModal(true);
      return;
    }
    const rendered = renderEmailTemplate(tpl, job, profile);
    const url = buildGmailComposeUrl(rendered);
    safeOpenExternalUrl(url);
  };

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const handleCopy = async (e: React.MouseEvent, text: string, key: string) => {
    e.stopPropagation();
    const success = await safeCopyToClipboard(text);
    if (success) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const handleQuickSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSaveText.trim() || isSaving) return;
    setIsSaving(true);
    try {
      await onSaveRawJob(quickSaveText.trim());
      setQuickSaveText('');
      setShowQuickSave(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (e: React.MouseEvent, job: SavedJobRecord) => {
    e.stopPropagation();
    const nextStatus: SavedJobStatus =
      job.status === 'applied' ? 'to-apply' : job.status === 'to-apply' ? 'review' : 'applied';
    await onUpdateJob(job.id, { status: nextStatus });
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (window.confirm('Delete this saved job?')) {
      await onDeleteJob(id);
      setSelectedIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (selectedJob?.id === id) {
        setSelectedJob(null);
      }
    }
  };

  const formatRelativeDate = (dateStr: string) => {
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays <= 0) return 'Today';
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
      return new Date(dateStr).toLocaleDateString('en', { month: 'short', day: 'numeric' });
    } catch {
      return 'Recently';
    }
  };

  // Filtered Jobs
  const filteredJobs = savedJobs.filter((job) => {
    // Type filter
    if (selectedType !== 'All' && job.type !== selectedType.toLowerCase()) {
      return false;
    }
    // Status filter
    if (selectedStatus !== 'All') {
      const statusKey = selectedStatus.toLowerCase().replace(/\s+/g, '-');
      if (job.status !== statusKey) {
        return false;
      }
    }
    // Search query
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (job.jobTitle || '').toLowerCase().includes(q) ||
      (job.company || '').toLowerCase().includes(q) ||
      (job.applyEmail || '').toLowerCase().includes(q) ||
      (job.requiredSubject || '').toLowerCase().includes(q) ||
      (job.summary || '').toLowerCase().includes(q) ||
      (job.jobDescription || '').toLowerCase().includes(q) ||
      job.rawText.toLowerCase().includes(q)
    );
  });

  const PAGE_SIZE = 25;
  const [currentPage, setCurrentPage] = useState(1);

  const allFilteredSelected =
    filteredJobs.length > 0 && filteredJobs.every((job) => selectedIds.has(job.id));

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedType, selectedStatus]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedJobs = filteredJobs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredJobs.map((job) => job.id)));
    }
  };

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    if (
      !window.confirm(
        `Are you sure you want to permanently delete ${count} selected saved job${count > 1 ? 's' : ''}?`
      )
    ) {
      return;
    }

    setIsBulkDeleting(true);
    try {
      for (const id of Array.from(selectedIds)) {
        await onDeleteJob(id);
      }
      setSelectedIds(new Set());
      if (selectedJob && selectedIds.has(selectedJob.id)) {
        setSelectedJob(null);
      }
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const getJobsToExport = (): SavedJobRecord[] => {
    if (selectedIds.size > 0) {
      return savedJobs.filter((j) => selectedIds.has(j.id));
    }
    return filteredJobs;
  };

  const handleExportCSV = () => {
    const jobs = getJobsToExport();
    if (jobs.length === 0) return;
    const csv = savedJobRepository.exportToCSV(jobs);
    downloadTextFile(
      csv,
      `happlied_saved_jobs_${new Date().toISOString().split('T')[0]}.csv`,
      'text/csv;charset=utf-8;'
    );
  };

  const handleExportJSON = () => {
    const jobs = getJobsToExport();
    if (jobs.length === 0) return;
    const json = savedJobRepository.exportToJSON(jobs);
    downloadTextFile(
      json,
      `happlied_saved_jobs_${new Date().toISOString().split('T')[0]}.json`,
      'application/json;charset=utf-8;'
    );
  };

  const totalCount = savedJobs.length;
  const toApplyCount = savedJobs.filter((j) => j.status === 'to-apply').length;
  const appliedCount = savedJobs.filter((j) => j.status === 'applied').length;
  const reviewCount = savedJobs.filter((j) => j.status === 'review' || j.status === 'needs-review').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* View Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 800, margin: 0, color: 'var(--ink)' }}>
              Saved Job List
            </h2>
            <span
              style={{
                background: '#AEAC78',
                color: '#FCF0DA',
                padding: '2px 8px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              {totalCount} saved
            </span>
          </div>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '13.5px' }}>
            Extracted opportunities, emails, and forms ready for one-click action.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {filteredJobs.length > 0 && (
            <Button variant="soft" size="sm" onClick={toggleSelectAll}>
              <span>{allFilteredSelected ? 'Deselect All' : `Select All (${filteredJobs.length})`}</span>
            </Button>
          )}
          <Button
            variant="soft"
            size="sm"
            onClick={handleExportCSV}
            disabled={getJobsToExport().length === 0}
          >
            <Download size={14} style={{ marginRight: '5px' }} />
            <span>{selectedIds.size > 0 ? `Export CSV (${selectedIds.size})` : 'Export CSV'}</span>
          </Button>
          <Button
            variant="soft"
            size="sm"
            onClick={handleExportJSON}
            disabled={getJobsToExport().length === 0}
          >
            <Download size={14} style={{ marginRight: '5px' }} />
            <span>{selectedIds.size > 0 ? `Export JSON (${selectedIds.size})` : 'Export JSON'}</span>
          </Button>
          <Button
            variant="soft"
            size="sm"
            onClick={() => setShowTemplatesModal(true)}
            title={activeTemplate ? `Active template: ${activeTemplate.name}` : 'Manage email templates'}
          >
            <Mail size={14} style={{ marginRight: '5px' }} />
            <span>{activeTemplate ? `Email Templates (${activeTemplate.name})` : 'Email Templates'}</span>
          </Button>
          <button
            onClick={() => setShowQuickSave(!showQuickSave)}
            style={{
              background: '#4C4541',
              color: '#FCF0DA',
              border: 'none',
              borderRadius: '10px',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(76, 69, 65, 0.15)',
            }}
          >
            <BookmarkPlus size={16} />
            <span>{showQuickSave ? 'Close Box' : 'Quick Save Job'}</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Save Form */}
      {showQuickSave && (
        <div
          style={{
            background: 'var(--surface)',
            border: '1.5px solid #AEAC78',
            borderRadius: '14px',
            padding: '16px',
            boxShadow: 'var(--shadow)',
          }}
        >
          <form onSubmit={handleQuickSave} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text)' }}>
                Paste Raw Job Details, Email Application, or Form Link
              </span>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={12} color="#F2C46A" />
                <span>Zero-loss local storage + Structured extraction</span>
              </span>
            </div>

            <textarea
              rows={4}
              value={quickSaveText}
              onChange={(e) => setQuickSaveText(e.target.value)}
              placeholder="Paste any job posting text, email instructions ('Email resume to jobs@xyz.com with subject Application - Role'), or Google Form / Lever / Ashby link..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                fontSize: '13px',
                color: 'var(--text)',
                outline: 'none',
              }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setShowQuickSave(false)}
                style={{
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '6px 14px',
                  fontSize: '12.5px',
                  cursor: 'pointer',
                  color: 'var(--text)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!quickSaveText.trim() || isSaving}
                style={{
                  background: 'var(--theme)',
                  color: 'var(--btn-t)',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 16px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: quickSaveText.trim() && !isSaving ? 'pointer' : 'not-allowed',
                }}
              >
                {isSaving ? 'Saving...' : 'Save & Extract'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {/* Search */}
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--muted)',
            }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved jobs by title, company, email, subject, or keywords..."
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '9px 12px 9px 36px',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              color: 'var(--text)',
              fontSize: '13px',
              outline: 'none',
            }}
          />
        </div>

        {/* Filters */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          {/* Category Chips */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted)' }}>Type:</span>
            {['All', 'Email', 'Form', 'Phone', 'Other'].map((type) => (
              <button
                key={type}
                onClick={() => setSelectedType(type)}
                style={{
                  border: selectedType === type ? '1.5px solid #AEAC78' : '1px solid var(--border)',
                  background: selectedType === type ? 'var(--hover)' : 'var(--surface)',
                  color: selectedType === type ? 'var(--theme)' : 'var(--text-secondary)',
                  borderRadius: '999px',
                  padding: '3px 10px',
                  fontSize: '11.5px',
                  fontWeight: selectedType === type ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                {type}
              </button>
            ))}
          </div>

          {/* Status Chips */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted)' }}>Status:</span>
            {[
              { label: 'All', count: totalCount },
              { label: 'To Apply', count: toApplyCount },
              { label: 'Review', count: reviewCount },
              { label: 'Applied', count: appliedCount },
            ].map(({ label, count }) => (
              <button
                key={label}
                onClick={() => setSelectedStatus(label)}
                style={{
                  border: selectedStatus === label ? '1.5px solid #F2C46A' : '1px solid var(--border)',
                  background: selectedStatus === label ? 'var(--hover)' : 'var(--surface)',
                  color: selectedStatus === label ? 'var(--theme)' : 'var(--text-secondary)',
                  borderRadius: '999px',
                  padding: '3px 10px',
                  fontSize: '11.5px',
                  fontWeight: selectedStatus === label ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                {label} ({count})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Gmail Template Banner for instant discoverability */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          padding: '8px 14px',
          borderRadius: '10px',
          background: 'var(--surface)',
          border: '1px solid var(--border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '12.5px' }}>
          <Mail size={14} style={{ color: '#c5221f' }} />
          <span style={{ color: 'var(--muted)' }}>Active Gmail Template:</span>
          <strong style={{ color: 'var(--text)' }}>{activeTemplate?.name || 'Standard Job Application'}</strong>
          <span style={{ color: 'var(--muted)', fontSize: '11.5px' }}>
            — Prefills To, Subject &amp; Body when you click <strong>Gmail</strong>
          </span>
        </div>
        <Button variant="soft" size="sm" onClick={() => setShowTemplatesModal(true)}>
          <span>Customize / Switch Template</span>
        </Button>
      </div>

      {/* Bulk Selection Action Banner */}
      {selectedIds.size > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            borderRadius: '12px',
            background: 'var(--hover)',
            border: '1.5px solid var(--accent-active)',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>
              {selectedIds.size} of {filteredJobs.length} saved job{selectedIds.size > 1 ? 's' : ''} selected
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {!allFilteredSelected && (
              <button
                type="button"
                onClick={toggleSelectAll}
                style={{
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  color: 'var(--text)',
                }}
              >
                Select All ({filteredJobs.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              style={{
                background: 'transparent',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                color: 'var(--text)',
              }}
            >
              Deselect All
            </button>
            <button
              type="button"
              disabled={isBulkDeleting}
              onClick={handleBulkDelete}
              style={{
                background: '#DC2626',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                padding: '6px 14px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: isBulkDeleting ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                opacity: isBulkDeleting ? 0.7 : 1,
                boxShadow: '0 1px 3px rgba(220, 38, 38, 0.3)',
              }}
            >
              <Trash2 size={14} />
              <span>{isBulkDeleting ? 'Deleting...' : `Delete Selected (${selectedIds.size})`}</span>
            </button>
          </div>
        </div>
      )}

      {/* TABLE VIEW: [checkbox][job title][company][deadline][quick action][time][status][open] */}
      {filteredJobs.length === 0 ? (
        <div
          style={{
            background: 'var(--surface)',
            border: '1px dashed var(--border)',
            borderRadius: '14px',
            padding: '40px 20px',
            textAlign: 'center',
          }}
        >
          <BookmarkPlus size={36} style={{ color: '#AEAC78', margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px', color: 'var(--text)' }}>
            No saved jobs match your filter
          </h3>
          <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Use the "Save this Job" button on any webpage or paste a job posting above.
          </p>
          <Button variant="primary" size="sm" onClick={() => setShowQuickSave(true)}>
            + Add Your First Saved Job
          </Button>
        </div>
      ) : (
        <div className="app-table-wrap">
          <table className="app-table">
            <thead>
              <tr>
                <th style={{ width: '42px', textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all saved jobs"
                    style={{
                      cursor: 'pointer',
                      width: '16px',
                      height: '16px',
                      accentColor: '#AEAC78',
                    }}
                  />
                </th>
                <th style={{ minWidth: '180px' }}>Job Title</th>
                <th style={{ minWidth: '140px' }}>Company</th>
                <th style={{ minWidth: '110px' }}>Deadline</th>
                <th style={{ minWidth: '180px' }}>Quick Action</th>
                <th style={{ minWidth: '90px' }}>Time</th>
                <th style={{ minWidth: '100px' }}>Status</th>
                <th style={{ width: '90px', textAlign: 'center' }}>Open</th>
              </tr>
            </thead>
            <tbody>
              {paginatedJobs.map((job) => {
                const categoryLabel = job.type ? job.type.toUpperCase() : 'OTHER';
                let categoryBg = 'rgba(76, 69, 65, 0.08)';
                let categoryColor = 'var(--text-secondary)';
                if (job.type === 'email') {
                  categoryBg = '#FDF1D6';
                  categoryColor = '#B45309';
                } else if (job.type === 'form') {
                  categoryBg = '#EAEBD9';
                  categoryColor = '#166534';
                } else if (job.type === 'phone') {
                  categoryBg = '#E0F2FE';
                  categoryColor = '#0369A1';
                }

                const isApplied = job.status === 'applied';
                const isReview = job.status === 'review' || job.status === 'needs-review';
                const isSelected = selectedIds.has(job.id);

                return (
                  <tr
                    key={job.id}
                    onClick={() => setSelectedJob(job)}
                    style={{
                      cursor: 'pointer',
                      background: isSelected ? 'var(--hover)' : undefined,
                    }}
                  >
                    {/* Checkbox */}
                    <td style={{ width: '42px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectItem(job.id)}
                        aria-label={`Select ${job.jobTitle || 'job'} at ${job.company || ''}`}
                        style={{
                          cursor: 'pointer',
                          width: '16px',
                          height: '16px',
                          accentColor: '#AEAC78',
                        }}
                      />
                    </td>

                    {/* [job title] */}
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              background: categoryBg,
                              color: categoryColor,
                              padding: '1px 6px',
                              borderRadius: '4px',
                            }}
                          >
                            {categoryLabel}
                          </span>
                          <span
                            style={{
                              fontWeight: 700,
                              fontSize: '13.5px',
                              color: 'var(--text)',
                              lineHeight: 1.3,
                            }}
                          >
                            {job.jobTitle || 'Opportunity'}
                          </span>
                        </div>
                        {job.summary && (
                          <span
                            style={{
                              fontSize: '11.5px',
                              color: 'var(--text-secondary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              maxWidth: '240px',
                            }}
                          >
                            {job.summary}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* [company] */}
                    <td>
                      <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text)' }}>
                        {job.company || '—'}
                      </span>
                    </td>

                    {/* [deadline] */}
                    <td>
                      {job.deadline ? (
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: 600,
                            color: '#B45309',
                            background: '#FDF1D6',
                            padding: '2px 7px',
                            borderRadius: '5px',
                          }}
                        >
                          {job.deadline}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>—</span>
                      )}
                    </td>

                    {/* [quick action: (link to form/ copies email)] */}
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        {job.formLink && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              safeOpenExternalUrl(job.formLink!);
                            }}
                            title="Open application form link"
                            style={{
                              background: 'var(--hover)',
                              border: '1px solid var(--border)',
                              color: 'var(--text)',
                              borderRadius: '6px',
                              padding: '3px 8px',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <ExternalLink size={11} />
                            <span>Form</span>
                          </button>
                        )}

                        {job.applyEmail && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => handleCopy(e, job.applyEmail!, `email-${job.id}`)}
                              title={`Copy email: ${job.applyEmail}`}
                              style={{
                                background: 'var(--hover)',
                                border: '1px solid var(--border)',
                                color: 'var(--text)',
                                borderRadius: '6px',
                                padding: '3px 8px',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              {copiedKey === `email-${job.id}` ? (
                                <Check size={11} color="#10B981" />
                              ) : (
                                <Copy size={11} />
                              )}
                              <span>{copiedKey === `email-${job.id}` ? 'Copied' : 'Email'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleOpenGmail(job, e)}
                              title={activeTemplate ? `Open Gmail with "${activeTemplate.name}"` : 'Open Gmail compose'}
                              style={{
                                background: 'rgba(234, 67, 53, 0.1)',
                                border: '1px solid rgba(234, 67, 53, 0.35)',
                                color: '#c5221f',
                                borderRadius: '6px',
                                padding: '3px 8px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <Mail size={11} />
                              <span>Gmail</span>
                            </button>
                          </>
                        )}

                        {job.applyPhone && (
                          <button
                            type="button"
                            onClick={(e) => handleCopy(e, job.applyPhone!, `phone-${job.id}`)}
                            title={`Copy phone: ${job.applyPhone}`}
                            style={{
                              background: 'var(--hover)',
                              border: '1px solid var(--border)',
                              color: 'var(--text)',
                              borderRadius: '6px',
                              padding: '3px 8px',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            {copiedKey === `phone-${job.id}` ? (
                              <Check size={11} color="#10B981" />
                            ) : (
                              <Phone size={11} />
                            )}
                            <span>{copiedKey === `phone-${job.id}` ? 'Copied' : 'Phone'}</span>
                          </button>
                        )}

                        {!job.formLink && !job.applyEmail && !job.applyPhone && (
                          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>No quick link</span>
                        )}
                      </div>
                    </td>

                    {/* [time] */}
                    <td>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {formatRelativeDate(job.createdAt)}
                      </span>
                    </td>

                    {/* [status] */}
                    <td>
                      <button
                        type="button"
                        onClick={(e) => handleToggleStatus(e, job)}
                        title="Click to toggle status (To Apply / Review / Applied)"
                        style={{
                          background: isApplied ? '#EAEBD9' : isReview ? '#FDF1D6' : 'var(--hover)',
                          color: isApplied ? '#166534' : isReview ? '#B45309' : 'var(--text)',
                          border: `1px solid ${isApplied ? '#AEAC78' : isReview ? '#F2C46A' : 'var(--border)'}`,
                          borderRadius: '999px',
                          padding: '3px 9px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isApplied ? 'Applied ✓' : isReview ? 'Needs Review' : 'To Apply'}
                      </button>
                    </td>

                    {/* [open] */}
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedJob(job);
                          }}
                          style={{
                            background: 'var(--hover)',
                            border: '1px solid var(--border)',
                            borderRadius: '6px',
                            padding: '4px 8px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            color: 'var(--text)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <Eye size={12} />
                          <span>Open</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDelete(e, job.id)}
                          title="Delete"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            color: '#EF4444',
                            padding: '4px',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredJobs.length > PAGE_SIZE && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                borderTop: '1px solid var(--border)',
                fontSize: '12.5px',
                color: 'var(--text-secondary)',
              }}
            >
              <span>
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredJobs.length)} of{' '}
                {filteredJobs.length}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span>
                  Page {safePage} of {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      {selectedJob && (
        <SavedJobDetailModal
          isOpen={Boolean(selectedJob)}
          onClose={() => setSelectedJob(null)}
          job={selectedJob}
          onUpdate={async (id, partial) => {
            await onUpdateJob(id, partial);
            setSelectedJob((prev) => (prev ? { ...prev, ...partial } : null));
          }}
          onDelete={onDeleteJob}
          onRerunExtraction={onRerunExtraction}
          onOpenGmail={(job) => handleOpenGmail(job)}
        />
      )}

      {/* Email Templates Modal */}
      <EmailTemplatesModal
        isOpen={showTemplatesModal}
        onClose={() => setShowTemplatesModal(false)}
        templates={templates}
        profile={profile}
        sampleJob={savedJobs.find((j) => Boolean(j.applyEmail)) || savedJobs[0] || null}
        onSaveTemplate={async (input) => {
          const next = await emailTemplateService.saveTemplate(input);
          setTemplates(next);
        }}
        onSetActive={async (id) => {
          const next = await emailTemplateService.setActiveTemplate(id);
          setTemplates(next);
        }}
        onDeleteTemplate={async (id) => {
          const next = await emailTemplateService.deleteTemplate(id);
          setTemplates(next);
        }}
      />
    </div>
  );
};
