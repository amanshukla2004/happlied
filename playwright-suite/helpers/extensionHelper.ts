import { chromium, BrowserContext, Page, Worker } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const EXT_PATH = path.resolve(__dirname, '../../extension/dist');
export const FIXTURES_DIR = path.resolve(__dirname, '../fixtures');

export interface FixtureServer {
  server: http.Server;
  baseUrl: string;
  close: () => Promise<void>;
}

export async function startFixtureServer(): Promise<FixtureServer> {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let safeName = urlPath === '/' ? 'greenhouse.html' : urlPath.replace(/^\/+/, '');
      if (urlPath.includes('/forms/d/e/')) {
        safeName = 'google-forms.html';
      }
      const filePath = path.join(FIXTURES_DIR, safeName);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        const contentType =
          ext === '.pdf' ? 'application/pdf' : 'text/html; charset=utf-8';
        res.writeHead(200, { 'Content-Type': contentType });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

export async function launchExtensionContext(): Promise<{
  context: BrowserContext;
  extensionId: string;
  userDataDir: string;
  getServiceWorker: () => Promise<Worker>;
}> {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'happlied-suite-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    args: [
      `--disable-extensions-except=${EXT_PATH}`,
      `--load-extension=${EXT_PATH}`,
      '--no-sandbox',
    ],
  });

  const getServiceWorker = async (): Promise<Worker> => {
    let [sw] = context.serviceWorkers();
    if (!sw) {
      sw = await context.waitForEvent('serviceworker', { timeout: 10_000 });
    }
    return sw;
  };

  const sw = await getServiceWorker();
  const extensionId = new URL(sw.url()).host;

  return { context, extensionId, userDataDir, getServiceWorker };
}

export async function seedTestProfile(extPage: Page): Promise<void> {
  await seedFullProfile(extPage);
}

export async function seedFullProfile(extPage: Page): Promise<void> {
  await extPage.evaluate(async () => {
    const dbReq = indexedDB.open('JobMateDB', 2);
    await new Promise<void>((resolve, reject) => {
      dbReq.onupgradeneeded = () => {
        const db = dbReq.result;
        const stores = [
          'profiles',
          'education',
          'experience',
          'skills',
          'resumes',
          'projects',
          'answers',
          'applications',
          'saved_jobs',
        ];
        for (const s of stores) {
          if (!db.objectStoreNames.contains(s)) {
            db.createObjectStore(s, { keyPath: 'id' });
          }
        }
      };
      dbReq.onsuccess = () => {
        const db = dbReq.result;
        const storeNames = [
          'profiles',
          'experience',
          'education',
          'skills',
          'projects',
          'answers',
          'applications',
          'saved_jobs',
        ];
        const tx = db.transaction(storeNames, 'readwrite');
        const now = new Date().toISOString();

        tx.objectStore('profiles').put({
          id: 'default-profile',
          personal: {
            firstName: 'Ada',
            lastName: 'Lovelace',
            fullName: 'Ada Lovelace',
            email: 'ada.lovelace@example.com',
            phone: '+1 555-0199',
            summary: 'Mathematician and pioneer of computing algorithms.',
          },
          address: {
            addressLine1: '10 Downing St',
            city: 'London',
            state: 'England',
            country: 'United States',
            postalCode: 'SW1A 2AA',
          },
          links: {
            linkedInUrl: 'https://linkedin.com/in/adalovelace',
            githubUrl: 'https://github.com/ada',
            portfolioUrl: 'https://adalovelace.dev',
            websiteUrl: 'https://analyticalengines.org',
          },
          preferences: {
            preferredTitles: ['Software Engineer', 'Staff Engineer'],
            employmentType: ['Full-time'],
            preferredLocations: ['London', 'Remote'],
            workModel: 'Remote',
            willingToRelocate: true,
            workAuthorizationStatus: 'Authorized',
            requiresVisaSponsorship: false,
            desiredSalary: '180000',
            noticePeriod: '2 weeks',
          },
          createdAt: now,
          updatedAt: now,
        });

        tx.objectStore('experience').put({
          id: 'exp-1',
          companyName: 'Analytical Engines Ltd',
          roleTitle: 'Lead Mathematician',
          location: 'London',
          startDate: '2022-01',
          endDate: 'Present',
          isCurrent: true,
          description: 'Built compiler algorithms and symbolic computation engines.',
        });

        tx.objectStore('experience').put({
          id: 'exp-2',
          companyName: 'Babbage Labs',
          roleTitle: 'Junior Engineer',
          location: 'Cambridge',
          startDate: '2020-01',
          endDate: '2021-12',
          isCurrent: false,
          description: 'Early difference engine prototypes.',
        });

        tx.objectStore('education').put({
          id: 'edu-1',
          institution: 'University of London',
          degree: 'B.S.',
          fieldOfStudy: 'Mathematics & Computer Science',
          startDate: '2016-09',
          endDate: '2020-05',
          gpa: '3.95',
        });

        tx.objectStore('skills').put({
          id: 'skill-1',
          name: 'TypeScript',
          category: 'Language',
          proficiency: 'Expert',
        });

        tx.objectStore('skills').put({
          id: 'skill-2',
          name: 'Playwright',
          category: 'Testing',
          proficiency: 'Expert',
        });

        tx.objectStore('projects').put({
          id: 'proj-1',
          name: 'Bernoulli Engine',
          description: 'First published algorithm for computing Bernoulli numbers.',
          technologies: ['Assembly', 'Math'],
          url: 'https://github.com/ada/bernoulli',
        });

        tx.objectStore('answers').put({
          id: 'ans-1',
          question: 'Why do you want to work here?',
          answer: 'I enjoy solving foundational engineering problems at scale.',
          category: 'Motivation',
          createdAt: now,
          updatedAt: now,
        });

        tx.objectStore('applications').put({
          id: 'app-1',
          companyName: 'Analytical Engines Ltd',
          jobTitle: 'Senior Systems Engineer',
          jobUrl: 'https://example.com/jobs/1',
          platform: 'Greenhouse',
          status: 'Applied',
          appliedDate: now,
          updatedAt: now,
        });

        tx.objectStore('saved_jobs').put({
          id: 'sj-1',
          title: 'Principal Compiler Engineer',
          company: 'Difference Labs',
          location: 'Remote',
          url: 'https://example.com/jobs/2',
          rawText: 'Principal Compiler Engineer at Difference Labs (Remote). TypeScript & Rust.',
          status: 'Saved',
          createdAt: now,
          updatedAt: now,
        });

        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      dbReq.onerror = () => reject(dbReq.error);
    });

    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({
        happlied_onboarding_done: true,
        happlied_active_profile_id: 'default-profile',
        applymate_certificates: [
          {
            id: 'cert-1',
            name: 'AWS Solutions Architect',
            issuer: 'Amazon',
            issueDate: '2023-06',
          },
        ],
      });
    }
  });
}

export async function clearAllExtensionData(extPage: Page): Promise<void> {
  await extPage.evaluate(async () => {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.clear();
    }
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('JobMateDB');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });
}

export async function getTabIdForUrl(extPage: Page, urlPrefix: string): Promise<number> {
  const tabId = await extPage.evaluate(async (prefix) => {
    if (prefix === 'about:blank') {
      const blankTabs = await chrome.tabs.query({ url: 'about:blank' });
      if (blankTabs[0]?.id) return blankTabs[0].id;
    }
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => t.url?.startsWith(prefix) || t.pendingUrl?.startsWith(prefix))?.id;
  }, urlPrefix);
  if (!tabId) {
    throw new Error(`No tab found matching URL prefix: ${urlPrefix}`);
  }
  return tabId;
}

export async function sendRuntimeMessage<T = any>(extPage: Page, message: Record<string, unknown>): Promise<T> {
  return extPage.evaluate(async (msg) => {
    return chrome.runtime.sendMessage(msg);
  }, message);
}

export async function mockAiEndpoints(context: BrowserContext): Promise<void> {
  await context.route('https://api.groq.com/**', async (route) => {
    const body = route.request().postData() || '';
    const isJsonExtract = body.includes('firstName') || body.includes('experience');
    const content = isJsonExtract
      ? JSON.stringify({
          personal: { firstName: 'Grace', lastName: 'Hopper', email: 'grace@navy.mil', phone: '+1 555-0100' },
          experience: [{ companyName: 'UNIVAC', roleTitle: 'Director of Automatic Programming', startDate: '1949-01', endDate: '1971-01', isCurrent: false, description: 'Built COBOL compiler.' }],
          education: [{ institution: 'Yale University', degree: 'Ph.D.', fieldOfStudy: 'Mathematics', startDate: '1930-09', endDate: '1934-05' }],
          skills: ['COBOL', 'Compilers'],
        })
      : 'Mocked Groq AI response: I bring deep TypeScript and compiler systems experience.';

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        choices: [{ message: { content } }],
        data: [{ id: 'llama-3.3-70b-versatile' }],
      }),
    });
  });

  await context.route('https://generativelanguage.googleapis.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: 'Mocked Gemini AI response: Strong match for Senior TypeScript Engineer.' }],
            },
          },
        ],
        models: [{ name: 'models/gemini-2.5-flash' }],
      }),
    });
  });
}

export function createSamplePdfBuffer(): Buffer {
  const pdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 85 >>
stream
BT
/F1 12 Tf
72 720 Td
(Ada Lovelace - ada@example.com - TypeScript Engineer) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000376 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
446
%%EOF`;
  return Buffer.from(pdf, 'utf-8');
}
