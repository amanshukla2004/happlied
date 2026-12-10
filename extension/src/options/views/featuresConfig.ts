/*
 * Purpose: Structured metadata configuration for the Features Discovery page ('Discover happlied'), centralizing Start Here steps, Toolkit cards, Hidden Gems, Privacy indicators, and verified shortcuts.
 * Main exports/functions: FeatureActionDestination, FeatureDetail, StartHereStep, ToolkitFeatureItem, HiddenGemItem, ShortcutItem, START_HERE_STEPS, TOOLKIT_FEATURES, HIDDEN_GEMS, PRIVACY_INDICATORS, DEFAULT_SHORTCUTS.
 * Connections: Imported by FeaturesView.tsx and FeaturesView.test.tsx.
 * Assumptions/risks: All actionDestination values must match valid SectionId routes in Options.tsx; shortcut defaults match extension/public/manifest.json.
 */

export type FeatureActionDestination =
  | 'overview'
  | 'profiles'
  | 'import'
  | 'personal'
  | 'address'
  | 'links'
  | 'prefs'
  | 'edu'
  | 'exp'
  | 'skills'
  | 'proj'
  | 'certs'
  | 'achievements'
  | 'vault'
  | 'answers'
  | 'pipeline'
  | 'saved-jobs'
  | 'settings';

export type FeatureIconKey =
  | 'userCheck'
  | 'zap'
  | 'panelRight'
  | 'sparkles'
  | 'bookmarkPlus'
  | 'briefcase'
  | 'highlighter'
  | 'copy'
  | 'mail'
  | 'fileText'
  | 'users'
  | 'refreshCw';

export interface FeatureDetail {
  benefit: string;
  capabilities: string[];
  howToUse: string[];
  shortcut?: string;
  ctaLabel: string;
  actionDestination?: FeatureActionDestination;
}

export interface StartHereStep {
  id: string;
  title: string;
  description: string;
  ctaLabel: string;
  icon: FeatureIconKey;
  badge?: string;
  actionDestination?: FeatureActionDestination;
  details: FeatureDetail;
}

export interface ToolkitFeatureItem {
  id: string;
  title: string;
  category: 'Autofill' | 'AI Copilot' | 'Capture' | 'Tracking';
  description: string;
  icon: FeatureIconKey;
  highlights: string[];
  actionLabel: string;
  actionDestination: FeatureActionDestination;
  shortcut?: string;
  availability: 'ready' | 'optional-ai';
  details: FeatureDetail;
}

export interface HiddenGemItem {
  id: string;
  title: string;
  description: string;
  icon: FeatureIconKey;
  actionDestination?: FeatureActionDestination;
  details: FeatureDetail;
}

export interface ShortcutItem {
  commandName: string;
  shortcut: string;
  action: string;
  description: string;
}

export const DEFAULT_SHORTCUTS: ShortcutItem[] = [
  {
    commandName: 'autofill_active_form',
    shortcut: 'Alt + A',
    action: 'Instant 1-Click Autofill',
    description: 'Scans the active job application page (including embedded frames) and fills matching profile fields.',
  },
];

export const START_HERE_STEPS: StartHereStep[] = [
  {
    id: 'start-profile',
    title: 'Complete Your Profile',
    description: 'Add your resume, experience, skills and reusable answers to make autofill more useful.',
    ctaLabel: 'Complete profile',
    icon: 'userCheck',
    actionDestination: 'import',
    details: {
      benefit: 'A complete profile powers accurate autofill, skill matching, and tailored answers.',
      capabilities: [
        'Import details from a PDF resume or AI chat JSON in seconds.',
        'Store personal info, education, work history, projects, and links.',
        'Save reusable responses in your Answer Bank for recurring questions.',
      ],
      howToUse: [
        'Open Import Profile to upload a PDF or paste AI-extracted JSON.',
        'Review Personal details, Education, and Experience for accuracy.',
        'Check the Overview readiness meter to spot any missing fields.',
      ],
      ctaLabel: 'Complete profile',
      actionDestination: 'import',
    },
  },
  {
    id: 'start-autofill',
    title: 'Try Instant Autofill',
    description: 'Fill supported application forms using your saved information instead of repeatedly typing it.',
    ctaLabel: 'Learn autofill',
    icon: 'zap',
    badge: 'Alt + A',
    details: {
      benefit: 'Populate entire application forms in one action across supported ATS portals.',
      capabilities: [
        'Works on Workday, Greenhouse, Lever, Ashby, LinkedIn, Google Forms, Oracle Cloud, and Zoho Recruit.',
        'Updates controlled React/Angular inputs so submitted values stick.',
        'Skips reference, manager, and previous-company fields to prevent wrong entries.',
      ],
      howToUse: [
        'Open any supported job application page in Chrome.',
        'Press Alt + A (or click the floating happlied pill on the right edge).',
        'Review the highlighted fields before submitting your application.',
      ],
      shortcut: 'Alt + A',
      ctaLabel: 'Review profile fields',
      actionDestination: 'personal',
    },
  },
  {
    id: 'start-sidepanel',
    title: 'Explore the Side Panel',
    description: 'Preview detected fields, edit answers, select what to fill and access helpful tools.',
    ctaLabel: 'Explore Side Panel',
    icon: 'panelRight',
    details: {
      benefit: 'Keep a live copilot docked next to any job posting while you apply.',
      capabilities: [
        'Scan a form first, inspect every detected field, and selectively fill.',
        'Switch between Autofill, Copy Vault, Resume/JD Match, AI Q&A, and Saved Answers.',
        'Highlight any detected field directly on the page to verify where values go.',
      ],
      howToUse: [
        'Navigate to a job application tab in Chrome.',
        'Click the happlied toolbar icon and choose Open Side Panel (or click the page pill).',
        'Use the tabs to preview fields, copy snippets, or draft tailored answers.',
      ],
      ctaLabel: 'Open Answer Bank',
      actionDestination: 'answers',
    },
  },
];

export const TOOLKIT_FEATURES: ToolkitFeatureItem[] = [
  {
    id: 'smart-autofill',
    title: 'Smart Autofill',
    category: 'Autofill',
    description: 'Fill supported forms faster with intelligent field detection and safer autofill.',
    icon: 'zap',
    highlights: [
      'Smart country, state and phone matching.',
      'Preview and selectively fill detected fields.',
      'Protection against filling inappropriate reference or manager fields.',
      'Multi-step and embedded form support where implemented.',
    ],
    actionLabel: 'Explore autofill',
    actionDestination: 'personal',
    shortcut: 'Alt + A',
    availability: 'ready',
    details: {
      benefit: 'Accurate, framework-safe form filling without clobbering third-party fields.',
      capabilities: [
        'Matches state/province abbreviations and splits phone country codes automatically.',
        'Handles embedded ATS iframes and multi-step portals like Workday and Greenhouse.',
        'Disqualifies reference, supervisor, and previous-employer fields from personal auto-fill.',
      ],
      howToUse: [
        'Ensure your Personal, Address, Links, and Preferences tabs are up to date.',
        'Press Alt + A on a job form or open the Side Panel to preview before filling.',
        'Submit once you have verified all populated inputs.',
      ],
      shortcut: 'Alt + A',
      ctaLabel: 'Explore autofill',
      actionDestination: 'personal',
    },
  },
  {
    id: 'ai-copilot',
    title: 'AI Job Copilot',
    category: 'AI Copilot',
    description: 'Understand how your profile matches a role and prepare stronger application responses.',
    icon: 'sparkles',
    highlights: [
      'Resume and job description matching.',
      'Matched and missing skills.',
      'Tailoring suggestions.',
      'AI-assisted answers and cover letters.',
    ],
    actionLabel: 'Explore AI tools',
    actionDestination: 'settings',
    availability: 'optional-ai',
    details: {
      benefit: 'Compare your skills against a job description and draft grounded answers or cover letters.',
      capabilities: [
        'Works locally with deterministic matching, Answer Bank retrieval, and STAR synthesis.',
        'Optionally connects to your own Groq or Google Gemini API key when enabled in Settings.',
        'Generates 3-tone cover letters (Confident, Technical, Enthusiastic) in the Side Panel.',
      ],
      howToUse: [
        'Open the Side Panel on a job posting to run Resume/JD Match or AI Q&A.',
        'To use a remote LLM, enable AI in Settings and enter your own API key.',
        'Review and personalize any drafted text before pasting into your application.',
      ],
      ctaLabel: 'Explore AI tools',
      actionDestination: 'settings',
    },
  },
  {
    id: 'save-jobs',
    title: 'Save Jobs Anywhere',
    category: 'Capture',
    description: 'Capture job opportunities and organize important application details.',
    icon: 'bookmarkPlus',
    highlights: [
      'Context-menu job capture.',
      'Save current page or pasted job text.',
      'Extract relevant job information.',
      'Re-extract missing information when supported.',
    ],
    actionLabel: 'Explore saved jobs',
    actionDestination: 'saved-jobs',
    availability: 'ready',
    details: {
      benefit: 'Turn messy job posts from LinkedIn, messaging apps, or career pages into structured cards.',
      capabilities: [
        'Highlight text on any webpage and right-click "Save to happlied".',
        'Quick-save pasted job text or the active tab directly from the extension popup.',
        'Automatically extracts role, company, deadline, apply email, subject line, and form links.',
      ],
      howToUse: [
        'Highlight a job description anywhere on the web and right-click "Save to happlied".',
        'Open Saved Jobs in the dashboard to filter by type (Email, Form, Phone) or status.',
        'Click any saved job card to view details, launch Gmail compose, or re-run extraction.',
      ],
      ctaLabel: 'Explore saved jobs',
      actionDestination: 'saved-jobs',
    },
  },
  {
    id: 'app-tracker',
    title: 'Application Tracker',
    category: 'Tracking',
    description: 'Keep your job search organized from application to interview and beyond.',
    icon: 'briefcase',
    highlights: [
      'Track application stages.',
      'Search and filter records.',
      'Review saved opportunities.',
      'Export application data when supported.',
    ],
    actionLabel: 'Open tracker',
    actionDestination: 'pipeline',
    availability: 'ready',
    details: {
      benefit: 'Maintain a clean, searchable pipeline of every role you apply to.',
      capabilities: [
        'Update stages across Applied, Interview, Offer, and Rejected.',
        'Search by company, role, or platform with 25-row pagination for large lists.',
        'Export filtered application records to a spreadsheet-safe CSV file.',
      ],
      howToUse: [
        'Open Application Tracker from the Track section in the sidebar.',
        'Filter by status or platform, or click "+ Add" to log an application manually.',
        'Use Export CSV anytime to download a clean copy of your pipeline.',
      ],
      ctaLabel: 'Open tracker',
      actionDestination: 'pipeline',
    },
  },
];

export const HIDDEN_GEMS: HiddenGemItem[] = [
  {
    id: 'gem-highlight',
    title: 'Field Highlighting',
    description: 'Locate a detected field directly on the application page.',
    icon: 'highlighter',
    details: {
      benefit: 'Never guess which form box a mapped value belongs to.',
      capabilities: [
        'Scrolls smoothly to the target input on the active webpage.',
        'Outlines the exact field in muted sage so you can verify it visually.',
        'Works across standard inputs and embedded frames from the Side Panel.',
      ],
      howToUse: [
        'Open the Side Panel on a job application page and click Scan Form.',
        'Hover or trigger highlight on any detected field row.',
        'Watch the webpage scroll and outline the matching input.',
      ],
      ctaLabel: 'Open Settings',
      actionDestination: 'settings',
    },
  },
  {
    id: 'gem-copy-vault',
    title: 'Copy Vault',
    description: 'Copy skills, projects, education, links and saved answers quickly.',
    icon: 'copy',
    details: {
      benefit: 'One-click clipboard access when a custom portal blocks automated filling.',
      capabilities: [
        'Organizes personal info, links, education, experience, projects, and skills.',
        'Copies clean formatted text with a single click from the Side Panel.',
        'Pairs with Saved Answers for fast manual pasting.',
      ],
      howToUse: [
        'Open the Side Panel next to any webpage.',
        'Switch to the Copy Vault tab.',
        'Click any item to copy it straight to your clipboard.',
      ],
      ctaLabel: 'Open Answer Bank',
      actionDestination: 'answers',
    },
  },
  {
    id: 'gem-gmail',
    title: 'Gmail Applications',
    description: 'Prepare application emails with reusable templates and profile details.',
    icon: 'mail',
    actionDestination: 'saved-jobs',
    details: {
      benefit: 'Draft polished email applications in seconds for roles that ask you to email a recruiter.',
      capabilities: [
        'Interpolates placeholders like {{company}}, {{jobTitle}}, {{myName}}, and {{linkedInUrl}}.',
        'Automatically omits empty labeled lines when optional profile links are blank.',
        'Opens a pre-filled Gmail Web Compose tab directly from Saved Jobs.',
      ],
      howToUse: [
        'Open Saved Jobs and click Email Templates to customize your template.',
        'Select any email-type saved job card.',
        'Click the Gmail Compose action to open a ready-to-review draft.',
      ],
      ctaLabel: 'Open Saved Jobs',
      actionDestination: 'saved-jobs',
    },
  },
  {
    id: 'gem-resume-import',
    title: 'Resume Import',
    description: 'Extract supported resume details from a PDF locally.',
    icon: 'fileText',
    actionDestination: 'import',
    details: {
      benefit: 'Bootstrap your profile from an existing PDF resume without uploading it to a server.',
      capabilities: [
        'Reconstructs single- and two-column PDF reading order locally in the browser.',
        'Extracts contact details, links, education, experience, projects, and skills.',
        'Also supports AI Chat Import if you prefer pasting JSON from ChatGPT or Claude.',
      ],
      howToUse: [
        'Go to Import Profile in the sidebar.',
        'Choose Upload PDF to parse locally, or Fill everything with AI chat.',
        'Review and save the extracted sections to your active profile.',
      ],
      ctaLabel: 'Go to Import Profile',
      actionDestination: 'import',
    },
  },
  {
    id: 'gem-multi-profile',
    title: 'Multiple Profiles',
    description: 'Maintain separate career profiles for different roles.',
    icon: 'users',
    actionDestination: 'profiles',
    details: {
      benefit: 'Keep tailored resumes, skills, and experience for different job tracks.',
      capabilities: [
        'Create, rename, switch, and delete separate candidate profiles.',
        'Scopes education, experience, skills, projects, and certificates per profile.',
        'Switch the active profile anytime from the top-right header dropdown.',
      ],
      howToUse: [
        'Use the Profile selector in the top-right header or open Profiles.',
        'Click + New to create a role-specific profile (e.g., Frontend vs. Backend).',
        'Switch profiles before running autofill on a matching job.',
      ],
      ctaLabel: 'Manage Profiles',
      actionDestination: 'profiles',
    },
  },
  {
    id: 'gem-reextract',
    title: 'AI Re-extraction',
    description: 'Reprocess saved job descriptions to recover missing details.',
    icon: 'refreshCw',
    actionDestination: 'saved-jobs',
    details: {
      benefit: 'Clean up saved job posts that were captured with missing company, role, or deadline fields.',
      capabilities: [
        'Re-runs extraction on the stored raw job text inside Saved Jobs.',
        'Uses your configured AI provider when enabled, or local heuristic fallback.',
        'Updates the saved job card status once extraction completes.',
      ],
      howToUse: [
        'Open Saved Jobs and click a job card that needs review.',
        'Click Re-run Extraction inside the job detail modal.',
        'Verify the updated role, company, and application link.',
      ],
      ctaLabel: 'Open Saved Jobs',
      actionDestination: 'saved-jobs',
    },
  },
];

export const PRIVACY_INDICATORS = [
  {
    id: 'local-storage',
    label: 'Local-first storage',
    detail: 'Profiles, resumes, and job history stay in your browser (IndexedDB & chrome.storage.local).',
  },
  {
    id: 'backup-restore',
    label: 'Backup and restore',
    detail: 'Export JSON backups anytime (API keys are automatically stripped) and restore safely.',
  },
  {
    id: 'export-delete',
    label: 'Export and delete controls',
    detail: 'Download CSVs or wipe all local extension data in Settings whenever you choose.',
  },
];
