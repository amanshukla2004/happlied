/*
 * Purpose: Modal for managing Saved Jobs email templates, activating one template at a time, viewing the dynamic placeholders cheat sheet, and previewing rendered emails.
 * Main exports/functions: EmailTemplatesModal component.
 * Connections: Imports Modal, Button, EMAIL_TEMPLATE_VARIABLES, renderEmailTemplate; rendered by SavedJobsView.tsx.
 */
// @ts-nocheck

// 

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
  DEFAULT_EMAIL_TEMPLATE_CONTENT,
  EMAIL_TEMPLATE_VARIABLES,
  EmailTemplate,
} from '../../types/emailTemplate';
import { SavedJobRecord } from '../../types/savedJob';
import { UserProfile } from '../../types/profile';
import { renderEmailTemplate } from '../../utils/gmailCompose';
import { safeCopyToClipboard } from '../../utils/security';

interface EmailTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  templates: EmailTemplate[];
  profile?: UserProfile | null;
  sampleJob?: SavedJobRecord | null;
  onSaveTemplate: (input: {
    id?: string;
    name: string;
    subject: string;
    body: string;
    setActive?: boolean;
  }) => Promise<void>;
  onSetActive: (id: string) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
}

export const EmailTemplatesModal: React.FC<EmailTemplatesModalProps> = ({
  isOpen,
  onClose,
  templates,
  profile,
  sampleJob,
  onSaveTemplate,
  onSetActive,
  onDeleteTemplate,
}) => {
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [showCheatSheet, setShowCheatSheet] = useState(true);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const wasOpenRef = useRef(false);

  const loadTemplateIntoEditor = (tpl: EmailTemplate) => {
    setEditingId(tpl.id);
    setName(tpl.name);
    setSubject(tpl.subject);
    setBody(tpl.body);
  };

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    const active = templates.find((t) => t.isActive) || templates[0];
    if (active) {
      loadTemplateIntoEditor(active);
    } else {
      setEditingId(undefined);
      setName(DEFAULT_EMAIL_TEMPLATE_CONTENT.name);
      setSubject(DEFAULT_EMAIL_TEMPLATE_CONTENT.subject);
      setBody(DEFAULT_EMAIL_TEMPLATE_CONTENT.body);
    }
  }, [isOpen, templates]);

  const handleStartNew = () => {
    setEditingId(undefined);
    setName('');
    setSubject(DEFAULT_EMAIL_TEMPLATE_CONTENT.subject);
    setBody(DEFAULT_EMAIL_TEMPLATE_CONTENT.body);
  };

  const insertTokenIntoBody = (token: string) => {
    const el = bodyRef.current;
    if (!el) {
      setBody((prev) => (prev ? `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${token}` : token));
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleCopyToken = async (token: string) => {
    const ok = await safeCopyToClipboard(token);
    if (ok) {
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 1500);
    }
  };

  const handleSave = async (setActive: boolean) => {
    if (!name.trim() && !body.trim()) return;
    setIsSaving(true);
    try {
      await onSaveTemplate({
        id: editingId,
        name: name.trim() || 'Untitled Template',
        subject: subject.trim() || DEFAULT_EMAIL_TEMPLATE_CONTENT.subject,
        body,
        setActive,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const previewJob: Partial<SavedJobRecord> = sampleJob || {
    jobTitle: 'Software Engineer Intern',
    company: 'Beastlife',
    applyEmail: 'hrteam@beastlife.in',
    requiredSubject: '',
  };

  const previewRendered = renderEmailTemplate({ subject, body }, previewJob, profile);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Email Application Templates"
      maxWidth="1260px"
      style={{ width: 'min(1260px, 95vw)', maxHeight: '90vh', padding: '24px 28px' }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', width: '100%' }}>
        <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--muted)' }}>
          Manage reusable email templates for Saved Jobs. Only <strong>one template is active</strong> at a time — clicking <strong>Gmail</strong> on any job row opens Gmail Compose prefilled with your active template.
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '320px minmax(0, 1fr)',
            gap: '22px',
            alignItems: 'start',
            width: '100%',
          }}
        >
          {/* Left Column: Saved Templates + Dynamic Variables Sheet below it */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                background: 'var(--theme-bg)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
                padding: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text)' }}>
                  Saved Templates ({templates.length})
                </span>
                <Button variant="soft" size="sm" onClick={handleStartNew}>
                  <Plus size={13} style={{ marginRight: '4px' }} />
                  <span>New</span>
                </Button>
              </div>

              {templates.map((tpl) => {
                const isSelected = editingId === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    onClick={() => loadTemplateIntoEditor(tpl)}
                    style={{
                      padding: '10px',
                      borderRadius: '10px',
                      border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                      background: isSelected ? 'var(--surface)' : 'transparent',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {tpl.name}
                      </span>
                      {tpl.isActive && (
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            background: 'rgba(16, 185, 129, 0.14)',
                            color: '#059669',
                            flexShrink: 0,
                          }}
                        >
                          Active
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                      {!tpl.isActive ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSetActive(tpl.id);
                          }}
                          style={{
                            background: 'var(--hover)',
                            border: '1px solid var(--border)',
                            borderRadius: '6px',
                            padding: '2px 8px',
                            fontSize: '11px',
                            fontWeight: 600,
                            color: 'var(--text)',
                            cursor: 'pointer',
                          }}
                        >
                          Set Active
                        </button>
                      ) : (
                        <span style={{ fontSize: '11px', color: 'var(--muted)' }}>Used for Gmail button</span>
                      )}

                      {templates.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Delete ${tpl.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteTemplate(tpl.id);
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#dc2626',
                            cursor: 'pointer',
                            padding: '2px 4px',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dynamic Variables Cheat Sheet below Saved Templates */}
            {showCheatSheet && (
              <div
                style={{
                  background: 'var(--theme-bg)',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  maxHeight: '420px',
                  overflowY: 'auto',
                }}
              >
                <div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text)' }}>
                    Dynamic Variables Sheet
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '2px' }}>
                    Click any variable to insert into your email body
                  </div>
                </div>

                {(['Job', 'Profile', 'Links'] as const).map((cat) => (
                  <div key={cat} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {cat} Variables
                    </span>
                    {EMAIL_TEMPLATE_VARIABLES.filter((v) => v.category === cat).map((v) => (
                      <div
                        key={v.token}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          padding: '6px 8px',
                          borderRadius: '8px',
                          background: 'var(--surface)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => insertTokenIntoBody(v.token)}
                          title={`Click to insert ${v.token} (e.g. ${v.example})`}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            textAlign: 'left',
                            cursor: 'pointer',
                            overflow: 'hidden',
                            flex: 1,
                          }}
                        >
                          <code style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--primary)', display: 'block' }}>
                            {v.token}
                          </code>
                          <span style={{ fontSize: '10.5px', color: 'var(--muted)', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {v.label}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyToken(v.token)}
                          title={`Copy ${v.token}`}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--muted)',
                            padding: '4px',
                            flexShrink: 0,
                          }}
                        >
                          {copiedToken === v.token ? <Check size={12} color="#10B981" /> : <Copy size={12} />}
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Center: Full-width Editor + Live Preview */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px', color: 'var(--text)' }}>
                Template Name
              </label>
              <input
                className="input"
                style={{ width: '100%', boxSizing: 'border-box' }}
                placeholder="e.g. Cold Email — Backend Roles"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '8px', flexWrap: 'wrap' }}>
                <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text)' }}>
                  Default Subject
                </label>
                <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
                  Job&apos;s Required Subject overrides this automatically
                </span>
              </div>
              <input
                className="input"
                style={{ width: '100%', boxSizing: 'border-box' }}
                placeholder="Application for {{jobTitle}} at {{company}}"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text)' }}>
                  Email Body
                </label>
                <button
                  type="button"
                  onClick={() => setShowCheatSheet((v) => !v)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--primary)',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Sparkles size={12} />
                  <span>{showCheatSheet ? 'Hide Variables Sheet' : 'Show Variables Sheet'}</span>
                </button>
              </div>
              <textarea
                ref={bodyRef}
                className="input"
                rows={11}
                style={{
                  width: '100%',
                  minHeight: '240px',
                  boxSizing: 'border-box',
                  fontFamily: 'inherit',
                  fontSize: '13.5px',
                  lineHeight: 1.55,
                  padding: '10px 12px',
                  resize: 'vertical',
                }}
                placeholder="Write your email template here..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>

            {/* Live Preview */}
            <div
              style={{
                background: 'var(--theme-bg)',
                border: '1px dashed var(--border)',
                borderRadius: '12px',
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase' }}>
                Live Preview ({previewJob.company || 'Sample Job'})
              </span>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>
                Subject: {previewRendered.subject}
              </div>
              <pre
                style={{
                  margin: '4px 0 0',
                  fontFamily: 'inherit',
                  fontSize: '12.5px',
                  lineHeight: 1.5,
                  color: 'var(--text)',
                  whiteSpace: 'pre-wrap',
                  maxHeight: '180px',
                  overflowY: 'auto',
                }}
              >
                {previewRendered.body}
              </pre>
            </div>

            {/* Footer Save Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap', paddingTop: '4px' }}>
              <Button variant="soft" size="sm" onClick={onClose}>
                <span>Close</span>
              </Button>
              <Button
                variant="soft"
                size="sm"
                disabled={isSaving}
                onClick={() => handleSave(false)}
              >
                <span>{editingId ? 'Save Changes' : 'Save Template'}</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isSaving}
                onClick={() => handleSave(true)}
              >
                <span>Save & Set Active</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
