# Runbook Atlas — Implementation & Roadmap Guide

This document tracks the implemented architecture of **Runbook Atlas** and the recommended next phases for enterprise scaling.

---

## Phase 1: Operational Platform (Completed)

- [x] **Structured Runbook Engine**: Generates and manages summaries, dependencies, core features, takeaways, limitations, expected behavior status, OS-scoped commands, interactive checklists, and log directories.
- [x] **Knowledge Base-First Retrieval & AI Assist**: Checks local/cloud Knowledge Base entries before invoking any AI model; includes `Topic Name`, `Summary`, `Help Article (URL)`, `Commands`, full CRUD, and inline `AI Assist`.
- [x] **Placeholder-First Workspace**: Default Runbooks canvas and freshly signed-in accounts start cleanly with placeholder inputs instead of auto-populating previous runbooks or sample data.
- [x] **Inline SVG Flow & Visual Architecture**: Sanitized inline `<svg>` Mermaid renderer (`Horizontal`/`Vertical`, zoom, `.svg` export) paired with a 6-domain **Visual Architecture** view, auto-selected per topic.
- [x] **Separated Chat/Email Templates & Canned Comments**: Distinct workflows for **Chat & Email Templates** (`Name`, `Use Case`, `Channel`, `Context`, `Sample Template`) and **Canned Comments** (`Title`, `Category`, `Comment Text`) with one-click copy.
- [x] **Centralized AI Settings & Live Free Models**: Single **AI Settings** dialog with auto-updated `$0` free-only OpenRouter discovery, free-tier Gemini Flash defaults, custom HTTPS provider support, persistent browser BYOK storage, and automatic `405` / `openrouter/free` fallback.
- [x] **Cross-Device Cloud Sync**: Firebase Google Sign-In and Firestore synchronization with compatibility handling for deployed security rules.
- [x] **Browser Companion**: Downloadable Manifest V3 starter (`manifest.json` + `popup.html`) and `?q=` Bookmarklet.
- [x] **Automated Verification**: Vitest unit & Supertest integration suites, `tsc --noEmit`, and `eslint firestore.rules`.

---

## Phase 2: Enterprise Expansion Roadmap

### 1. Ticketing & Incident Webhooks
- Push runbook summaries, verification commands, and canned replies directly into Salesforce Service Cloud, Jira Service Management, or ServiceNow tickets.

### 2. Shared Team Workspaces & RBAC
- Extend `/users/{userId}/...` Firestore paths to `/teams/{teamId}/...` collections with domain-verified team membership and read/editor roles.

### 3. Semantic Vector Search Across Internal Docs
- Index internal markdown runbooks and post-mortems locally using embeddings for hybrid semantic retrieval alongside exact Knowledge Base keyword matching.

### 4. Packaged Browser Extension Publishing
- Automate signing and publishing of the Manifest V3 companion bundle for Chrome Web Store and Mozilla Add-ons.
