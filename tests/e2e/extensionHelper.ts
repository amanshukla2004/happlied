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
      const safeName = urlPath === '/' ? 'greenhouse.html' : urlPath.replace(/^\/+/, '');
      const filePath = path.join(FIXTURES_DIR, safeName);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'happlied-pw-'));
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
  await extPage.evaluate(async () => {
    const dbReq = indexedDB.open('JobMateDB', 2);
    await new Promise<void>((resolve, reject) => {
      dbReq.onupgradeneeded = () => {
        const db = dbReq.result;
        const stores = ['profiles', 'education', 'experience', 'skills', 'resumes', 'projects', 'answers', 'applications', 'saved_jobs'];
        for (const s of stores) {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
        }
      };
      dbReq.onsuccess = () => {
        const db = dbReq.result;
        const tx = db.transaction(['profiles', 'experience', 'education'], 'readwrite');
        tx.objectStore('profiles').put({
          id: 'default-profile',
          personal: {
            firstName: 'Ada',
            lastName: 'Lovelace',
            fullName: 'Ada Lovelace',
            email: 'ada.lovelace@example.com',
            phone: '+1 555-0199',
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
          },
          preferences: {
            preferredTitles: ['Software Engineer'],
            employmentType: ['Full-time'],
            preferredLocations: ['London'],
            workModel: 'Remote',
            willingToRelocate: true,
            workAuthorizationStatus: 'Authorized',
            requiresVisaSponsorship: false,
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        tx.objectStore('experience').put({
          id: 'exp-1',
          companyName: 'Analytical Engines Ltd',
          roleTitle: 'Lead Mathematician',
          startDate: '2022-01',
          endDate: 'Present',
          isCurrent: true,
          description: 'Built compiler algorithms',
        });
        tx.objectStore('experience').put({
          id: 'exp-2',
          companyName: 'Babbage Labs',
          roleTitle: 'Junior Engineer',
          startDate: '2020-01',
          endDate: '2021-12',
          isCurrent: false,
          description: 'Early prototypes',
        });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      dbReq.onerror = () => reject(dbReq.error);
    });
  });
}
