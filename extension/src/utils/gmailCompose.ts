/*
 * Purpose: Interpolates EmailTemplate placeholders with SavedJobRecord + UserProfile data and builds Gmail web compose URLs.
 * Main exports/functions: renderEmailTemplate, buildGmailComposeUrl.
 * Connections: Imports EmailTemplate (types/emailTemplate.ts), SavedJobRecord (types/savedJob.ts), UserProfile (types/profile.ts).
 */
// @ts-nocheck

// 

import { EmailTemplate } from '../types/emailTemplate';
import { SavedJobRecord } from '../types/savedJob';
import { UserProfile } from '../types/profile';

export interface RenderedEmail {
  to: string;
  subject: string;
  body: string;
}

function normalizeHttpUrl(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (/^(javascript|data|vbscript|file):/i.test(val)) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(val)) return `https://${val}`;
  return val;
}

function getPlaceholderMap(job: Partial<SavedJobRecord>, profile?: UserProfile | null): Record<string, string> {
  const fullName =
    profile?.personal?.fullName?.trim() ||
    `${profile?.personal?.firstName || ''} ${profile?.personal?.lastName || ''}`.trim();

  return {
    jobTitle: (job.jobTitle || '').trim() || 'the open role',
    company: (job.company || '').trim() || 'your team',
    requiredSubject: (job.requiredSubject || '').trim(),
    myName: fullName,
    myEmail: (profile?.personal?.email || '').trim(),
    myPhone: (profile?.personal?.phone || '').trim(),
    linkedInUrl: normalizeHttpUrl(profile?.links?.linkedInUrl),
    githubUrl: normalizeHttpUrl(profile?.links?.githubUrl),
    portfolioUrl: normalizeHttpUrl(profile?.links?.portfolioUrl || profile?.links?.personalWebsite),
    resumeDriveUrl: normalizeHttpUrl(profile?.links?.resumeDriveUrl),
    leetcodeUrl: normalizeHttpUrl(profile?.links?.leetcodeUrl),
    codeforcesUrl: normalizeHttpUrl(profile?.links?.codeforcesUrl),
  };
}

function interpolate(text: string, vars: Record<string, string>, stripEmptyLabeledLines = false): string {
  const lowerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(vars)) {
    lowerMap.set(k.toLowerCase(), v);
  }

  const lines = (text || '').split(/\r?\n/);
  const processed: string[] = [];

  for (const line of lines) {
    let hadToken = false;
    let allTokensEmpty = true;

    const replaced = line.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
      hadToken = true;
      const val = lowerMap.get(key.toLowerCase()) ?? '';
      if (val) allTokensEmpty = false;
      return val;
    });

    if (stripEmptyLabeledLines && hadToken && allTokensEmpty) {
      // Skip bullet/label lines whose dynamic value is blank (e.g. "- Portfolio: ")
      continue;
    }

    processed.push(replaced);
  }

  return processed.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Renders the active template using job + profile data.
 * If the saved job specifies a `requiredSubject`, that subject takes priority.
 */
export function renderEmailTemplate(
  template: Pick<EmailTemplate, 'subject' | 'body'>,
  job: Partial<SavedJobRecord>,
  profile?: UserProfile | null
): RenderedEmail {
  const vars = getPlaceholderMap(job, profile);
  const to = (job.applyEmail || '').trim();
  const requiredSubj = (job.requiredSubject || '').trim();
  const subject = requiredSubj || interpolate(template.subject, vars, false);
  const body = interpolate(template.body, vars, true);

  return { to, subject, body };
}

const MAX_GMAIL_BODY_CHARS = 4000;

/**
 * Builds a prefilled Gmail Web Compose URL (`https://mail.google.com/mail/?view=cm&fs=1...`).
 * Caps overly long bodies to avoid HTTP 414 URI Too Long errors in the browser.
 */
export function buildGmailComposeUrl({ to, subject, body }: RenderedEmail): string {
  const params = new URLSearchParams();
  params.set('view', 'cm');
  params.set('fs', '1');
  if (to) params.set('to', to);
  if (subject) params.set('su', subject);
  if (body) {
    const safeBody =
      body.length > MAX_GMAIL_BODY_CHARS
        ? `${body.slice(0, MAX_GMAIL_BODY_CHARS - 3).trimEnd()}...`
        : body;
    params.set('body', safeBody);
  }
  return `https://mail.google.com/mail/?${params.toString()}`;
}
