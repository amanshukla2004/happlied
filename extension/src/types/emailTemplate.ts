/*
 * Purpose: Defines EmailTemplate types and dynamic placeholder metadata for happlied Saved Jobs Gmail apply.
 * Main exports/functions: EmailTemplate, EmailTemplateVariable, EMAIL_TEMPLATE_VARIABLES, DEFAULT_EMAIL_TEMPLATE.
 * Connections: Imported by gmailCompose.ts, emailTemplateService.ts, EmailTemplatesModal.tsx, and SavedJobsView.tsx.
 */
// @ts-nocheck

// 


export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmailTemplateVariable {
  token: string;
  label: string;
  example: string;
  category: 'Job' | 'Profile' | 'Links';
}

export const EMAIL_TEMPLATE_VARIABLES: EmailTemplateVariable[] = [
  { token: '{{jobTitle}}', label: 'Job Title', example: 'Software Engineer Intern', category: 'Job' },
  { token: '{{company}}', label: 'Company Name', example: 'Beastlife', category: 'Job' },
  { token: '{{requiredSubject}}', label: 'Required Subject (from job post)', example: 'Application for SWE Intern', category: 'Job' },
  { token: '{{myName}}', label: 'Your Full Name', example: 'Rohan Mehta', category: 'Profile' },
  { token: '{{myEmail}}', label: 'Your Email', example: 'rohan@example.com', category: 'Profile' },
  { token: '{{myPhone}}', label: 'Your Phone', example: '+91 9812345678', category: 'Profile' },
  { token: '{{linkedInUrl}}', label: 'LinkedIn URL', example: 'https://linkedin.com/in/...', category: 'Links' },
  { token: '{{githubUrl}}', label: 'GitHub URL', example: 'https://github.com/...', category: 'Links' },
  { token: '{{portfolioUrl}}', label: 'Portfolio / Website URL', example: 'https://rohanmehta.dev', category: 'Links' },
  { token: '{{resumeDriveUrl}}', label: 'Resume Drive Link', example: 'https://drive.google.com/...', category: 'Links' },
  { token: '{{leetcodeUrl}}', label: 'LeetCode URL', example: 'https://leetcode.com/...', category: 'Links' },
  { token: '{{codeforcesUrl}}', label: 'Codeforces URL', example: 'https://codeforces.com/...', category: 'Links' },
];

export const DEFAULT_EMAIL_TEMPLATE_ID = 'tpl-default-standard';

export const DEFAULT_EMAIL_TEMPLATE_CONTENT = {
  name: 'Standard Job Application',
  subject: 'Application for {{jobTitle}} at {{company}}',
  body: `Hi Hiring Team,

I am writing to apply for the {{jobTitle}} position at {{company}}.

Here are my details and links for your reference:
• Portfolio: {{portfolioUrl}}
• GitHub: {{githubUrl}}
• LinkedIn: {{linkedInUrl}}
• Resume: {{resumeDriveUrl}}

I would welcome the opportunity to discuss how my background aligns with your team. Thank you for your time and consideration.

Best regards,
{{myName}}
{{myPhone}}
{{myEmail}}`,
};
