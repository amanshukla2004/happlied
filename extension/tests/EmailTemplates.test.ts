// @ts-nocheck
// 
import { describe, it, expect, beforeEach } from 'vitest';
import { emailTemplateService } from '../src/services/emailTemplateService';
import { buildGmailComposeUrl, renderEmailTemplate } from '../src/utils/gmailCompose';
import { UserProfile } from '../src/types/profile';
import { SavedJobRecord } from '../src/types/savedJob';

const mockProfile: UserProfile = {
  id: 'p1',
  personal: {
    firstName: 'Rohan',
    lastName: 'Mehta',
    fullName: 'Rohan Mehta',
    email: 'rohan@example.com',
    phone: '+91 9812345678',
  },
  address: {
    addressLine1: '',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    postalCode: '560102',
  },
  links: {
    linkedInUrl: 'https://linkedin.com/in/rohanmehta',
    githubUrl: 'https://github.com/rohanmehta',
    portfolioUrl: 'https://rohanmehta.dev',
    resumeDriveUrl: '',
  },
  preferences: {
    preferredTitles: ['Software Engineer'],
    employmentType: ['Full-time'],
    preferredLocations: ['Bengaluru'],
    workModel: 'Flexible',
    willingToRelocate: true,
    workAuthorizationStatus: 'Authorized',
    requiresVisaSponsorship: false,
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockJob: SavedJobRecord = {
  id: 'job-1',
  type: 'email',
  jobTitle: 'Software Engineer Intern',
  company: 'Beastlife',
  applyEmail: 'hrteam@beastlife.in',
  applyPhone: null,
  requiredSubject: null,
  requiredInstructions: null,
  formLink: null,
  formQuestions: [],
  deadline: null,
  summary: null,
  jobDescription: null,
  rawText: 'Apply at hrteam@beastlife.in',
  status: 'to-apply',
  extractionStatus: 'success',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('Saved Jobs Email Templates & Gmail Compose', () => {
  beforeEach(() => {
    localStorage.removeItem('happlied_email_templates');
    const store: Record<string, unknown> = {};
    (chrome.storage.local as any).get = (keys: string[], cb: (res: Record<string, unknown>) => void) => {
      const out: Record<string, unknown> = {};
      for (const k of keys) if (k in store) out[k] = store[k];
      cb(out);
    };
    (chrome.storage.local as any).set = (items: Record<string, unknown>, cb?: () => void) => {
      Object.assign(store, items);
      cb?.();
    };
  });

  it('seeds a default active template and enforces single-active invariant', async () => {
    const initial = await emailTemplateService.listTemplates();
    expect(initial.length).toBe(1);
    expect(initial[0].isActive).toBe(true);

    const afterAdd = await emailTemplateService.saveTemplate({
      name: 'Backend Cold Email',
      subject: 'Backend Application - {{jobTitle}}',
      body: 'Hi {{company}}, I am {{myName}}.',
      setActive: true,
    });

    expect(afterAdd.length).toBe(2);
    expect(afterAdd.filter((t) => t.isActive).length).toBe(1);
    expect(afterAdd.find((t) => t.name === 'Backend Cold Email')?.isActive).toBe(true);

    const switched = await emailTemplateService.setActiveTemplate(initial[0].id);
    expect(switched.filter((t) => t.isActive).length).toBe(1);
    expect(switched.find((t) => t.id === initial[0].id)?.isActive).toBe(true);

    const afterDelete = await emailTemplateService.deleteTemplate(initial[0].id);
    expect(afterDelete.length).toBe(1);
    expect(afterDelete[0].isActive).toBe(true);
  });

  it('interpolates placeholders, drops blank optional link lines, and prioritizes requiredSubject', () => {
    const renderedDefault = renderEmailTemplate(
      {
        subject: 'Application for {{jobTitle}} at {{company}}',
        body: 'Hi,\n- Portfolio: {{portfolioUrl}}\n- Resume: {{resumeDriveUrl}}\nRegards,\n{{myName}}',
      },
      mockJob,
      mockProfile
    );

    expect(renderedDefault.to).toBe('hrteam@beastlife.in');
    expect(renderedDefault.subject).toBe('Application for Software Engineer Intern at Beastlife');
    expect(renderedDefault.body).toContain('- Portfolio: https://rohanmehta.dev');
    expect(renderedDefault.body).not.toContain('Resume:');
    expect(renderedDefault.body).toContain('Rohan Mehta');

    const withRequiredSubject = renderEmailTemplate(
      { subject: 'Template Subject', body: 'Hello {{company}}' },
      { ...mockJob, requiredSubject: 'REF-42: SWE Intern Application' },
      mockProfile
    );
    expect(withRequiredSubject.subject).toBe('REF-42: SWE Intern Application');
  });

  it('builds a valid Gmail web compose URL', () => {
    const url = buildGmailComposeUrl({
      to: 'hrteam@beastlife.in',
      subject: 'Application for Software Engineer Intern at Beastlife',
      body: 'Hi Team,\nAttached is my profile.',
    });

    const parsed = new URL(url);
    expect(parsed.origin).toBe('https://mail.google.com');
    expect(parsed.pathname).toBe('/mail/');
    expect(parsed.searchParams.get('view')).toBe('cm');
    expect(parsed.searchParams.get('fs')).toBe('1');
    expect(parsed.searchParams.get('to')).toBe('hrteam@beastlife.in');
    expect(parsed.searchParams.get('su')).toBe('Application for Software Engineer Intern at Beastlife');
    expect(parsed.searchParams.get('body')).toBe('Hi Team,\nAttached is my profile.');
  });

  it('normalizes links missing https:// and caps overly long Gmail bodies', () => {
    const profileNoProto: UserProfile = {
      ...mockProfile,
      links: {
        ...mockProfile.links,
        githubUrl: 'github.com/rohanmehta',
        portfolioUrl: 'rohanmehta.dev',
      },
    };
    const rendered = renderEmailTemplate(
      { subject: 'Role at {{company}}', body: 'GitHub: {{githubUrl}}\nSite: {{portfolioUrl}}' },
      mockJob,
      profileNoProto
    );
    expect(rendered.body).toContain('GitHub: https://github.com/rohanmehta');
    expect(rendered.body).toContain('Site: https://rohanmehta.dev');

    const longBody = 'A'.repeat(5000);
    const url = buildGmailComposeUrl({ to: 'hr@example.com', subject: 'Test', body: longBody });
    const parsed = new URL(url);
    expect((parsed.searchParams.get('body') || '').length).toBeLessThanOrEqual(4000);
  });
});
