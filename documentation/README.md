# happlied (ApplyMate) Documentation

Welcome to the centralized technical documentation for **happlied** (`v1.0.7`), a privacy-first, local-first Chrome Extension (Manifest V3) for intelligent job application autofill, resume parsing, saved-job extraction, and application pipeline tracking.

---

## Quick Navigation

### Getting Started
- [Setup and Development](getting-started/setup-and-development.md) — Prerequisites, local build, unpacked Chrome installation, npm scripts, and extending canonical fields or ATS adapters.
- [Extension Configuration](getting-started/extension-configuration.md) — Manifest V3 permissions, CSP, environment variables (`VITE_SUPPORT_FORM_URL`), settings (`jobmate_settings`), and themes.

### Architecture & Design
- [System Architecture](architecture/system-architecture.md) — High-level architecture, MV3 runtime surfaces, component responsibilities, and lifecycle diagrams.
- [Messaging and IPC](architecture/messaging-and-ipc.md) — Typed `ExtensionMessage` contracts, `MessageRouter` security boundaries, multi-frame targeting, and timeouts.
- [Storage and Data Models](architecture/storage-and-data-models.md) — IndexedDB (`JobMateDB` v2 across 9 object stores), `chrome.storage.local` / `session`, multi-profile scoping, and backup/restore.
- [ADR 001: Local-First MV3 & Client-Side RAG](architecture/adr/001-local-first-mv3-and-rag.md) — Architectural rationale for local-first storage, IIFE content script bundling, and 5-stage client RAG.

### Features
- [Autofill & ATS Adapters](features/autofill-and-adapters.md) — `DOMScanner`, `LabelExtractor`, `FieldMatcher`, `AutofillEngine`, and the 9 adapters (8 ATS + Generic).
- [AI Contextual RAG & Cover Letters](features/ai-contextual-rag.md) — 5-stage `AIService` pipeline, Answer Bank similarity matching, JD skill-gap analysis, and BYOK Groq/Gemini integration.
- [Resume & PDF Parsing](features/resume-pdf-parsing.md) — Client-side `PDFParserService` (`pdfjs-dist` worker + layout reconstruction) and heuristic `ResumeParserService`.
- [Profiles & Career Vault](features/profiles-and-career-vault.md) — Multi-profile CRUD, 19-section Options Dashboard, Onboarding Wizard, Answer Bank, Certificates, and Email Templates.
- [Saved Jobs & Application Pipeline](features/saved-jobs-and-pipeline.md) — Context menu `"Save to happlied"`, Quick Save, `JobExtractorService` (Zod v4), `SavedJobRepository` deduplication, and CSV export.

### Testing, Security & Deployment
- [Testing Strategy & Automation](testing/testing-strategy.md) — Unit/integration tests (`extension/tests/`), property/E2E tests (`tests/`), Playwright suite (`playwright-suite/`), and audit suite (`audit-tests/`).
- [Manual QA & Troubleshooting](testing/manual-qa-and-troubleshooting.md) — Manual QA checklists, MV3 service-worker debugging, and known edge-case resolutions.
- [Security Architecture](security-and-privacy/security-architecture.md) — Threat boundaries, sender validation, prototype-pollution stripping, CSV `CWE-1236` defense, and AI prompt isolation.
- [Privacy Policy](security-and-privacy/privacy-policy.md) — Canonical privacy disclosure aligned with `manifest.json` and `aiConfig.ts`.
- [Release & CI/CD](deployment/release-and-ci.md) — GitHub Actions quality gate, `verifyRelease.js`, Chrome Web Store packaging, and rollback procedures.
- [Quality & MV3 Constraints](deployment/constraints.md) — Enforced MV3 invariants, storage quotas, and quality gate floor.

### Maintenance
- [Documentation Maintenance Guide](maintenance/documentation-maintenance.md) — Module-to-document mapping, update triggers, and guidelines for developers and AI agents.
