# Runbook Atlas — Requirements & Functional Reference

**Runbook Atlas** is a structured operational runbook, knowledge base, and customer-response workstation for SREs, platform administrators, and technical support engineers.

---

## 1. Technology Stack

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Frontend UI** | React 19 + TypeScript + Vite | Modular SPA workspace (`Runbooks`, `Templates`, `Knowledge Base`, `Extensions`) |
| **Styling & Motion** | Tailwind CSS v4 + Lucide Icons | Responsive light/dark theme, hairline-bordered cards, print stylesheet |
| **Diagrams** | Mermaid.js (Strict + DOMParser SVG) | Inline sanitized `<svg>` flowcharts (`LR`/`TD`, zoom) and 6-domain Visual Architecture cards |
| **Backend Proxy** | Node.js + Express + Zod | `/api/health`, `/api/providers`, `/api/runbook`, `/api/chat`, `/api/diagnose`, rate limiting, SSRF protection |
| **AI Providers** | `@google/genai` + OpenRouter + Custom HTTPS | Free-tier Gemini, live `$0`-only OpenRouter catalog, and custom OpenAI-compatible endpoints |
| **Cloud Sync** | Firebase Auth (Google) + Cloud Firestore | Real-time per-user sync across devices with local guest storage fallback |
| **Testing & Lint** | Vitest + Supertest + ESLint + `tsc` | Unit tests (`runbookUtils`, `apiClient`), Express API tests, and `firestore.rules` linting |

---

## 2. Workspace Modules & Functional Requirements

### 2.1 Runbooks Workspace (`src/App.tsx`, `src/components/RunbookView.tsx`)
- **Placeholder-First UX**: Both the default load and freshly signed-in accounts display empty placeholder inputs (`Product / Platform`, `Topic or Issue to Simplify`) without pre-loading previous runbooks onto the main canvas.
- **Knowledge Base-First Lookup**: Submitting the generator bar, clicking `Load from KB now`, or clicking `Ask AI about this` always queries Knowledge Base entries (`findBestKnowledgeMatch`) before calling any AI model.
- **Runbook Structure**: Executive summary (with Text-to-Speech), verified official help links (strict HTTPS domain allowlist), dependencies, core features, key takeaways, limitations, expected behavior badge, OS-filtered syntax/example commands, interactive troubleshooting checklist, and log directories.
- **Export & Editing**: Full CRUD via `RunbookEditorModal`, Markdown (`.md`) download, and print-ready layout.

### 2.2 Visual Architecture & Flow Diagram (`src/components/TopicVisuals.tsx`)
- **Smart Mode Selection**: `pickBestVisualMode` chooses **Flow Diagram** or **Visual Architecture** automatically based on the topic and diagram structure, while allowing instant manual toggling.
- **Inline Vector Rendering**: Mermaid renders with `securityLevel: 'strict'` and `useMaxWidth: false`, is sanitized through `DOMParser` (`sanitizeSvgElement`), and is mounted inline as an `<svg>` element (preventing blank `blob:` image collapse).
- **Controls**: Horizontal (`LR`) / Vertical (`TD`) toggle, `70%`–`160%` zoom, compact (`235px`) / expanded (`400px`) viewport height, Mermaid source copy, and `.svg` download.

### 2.3 Knowledge Base Studio (`src/components/KnowledgeStudio.tsx`)
- **Fields**: `Topic Name`, `Summary`, `Help Article (URL)`, and optional `Commands & Reference Snippets`.
- **Full CRUD**: Create (placeholder-only inputs), Search/Read, Edit, and Delete (with confirmation).
- **Inline AI Assist**: `AI Assist` drafts or enhances the `Summary` and `Commands & Reference Snippets` from the `Topic Name` and `Help Article (URL)` using the provider and model configured in **AI Settings**.

### 2.4 Chat & Email Templates + Canned Comments (`src/components/TemplatesStudio.tsx`)
- **Chat & Email Templates Section**:
  - Dedicated creation buttons (`New Chat Template`, `New Email Template`) and channel filter (`All`, `Chat`, `Email`).
  - Fields: `Name`, `Use Case`, `Channel` (`chat` | `email`), `Context`, `Email Subject` (for Email), and `Sample Template`.
  - Live `{{variable}}` interpolation (`{{customer_name}}`, `{{ticket_id}}`, `{{agent_name}}`, `{{next_step}}`, `{{product}}`, `{{topic}}`, `{{summary}}`, `{{official_link}}`) with placeholder-only fill inputs and one-click copy.
- **Canned Comments Section**:
  - Separate searchable section for short reusable replies (`Title / Label`, `Category`, `Comment Text`) with full CRUD and one-click `Copy Comment`.

### 2.5 AI Settings & Free-Only Model Discovery (`src/components/SettingsModal.tsx`, `src/services/apiClient.ts`)
- **Centralized Configuration**: All provider, free model, and API key controls live in **AI Settings** (accessible from the top header; no model selectors clutter the Runbooks or Assistant views).
- **Live Free Model Refresh**:
  - **OpenRouter**: Fetches `https://openrouter.ai/api/v1/models` and filters strictly to `$0` prompt + `$0` completion text models (`filterFreeOpenRouterModels`), placing `openrouter/free` first and excluding paid or non-text models.
  - **Google Gemini**: Filters via `generativelanguage.googleapis.com/v1beta/models` (or free-tier defaults `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-2.0-flash`) to free-tier Flash text models.
  - **Custom**: Accepts a public HTTPS base URL (SSRF-guarded) and custom model name.
- **Resilience**: Persists BYOK settings locally across reloads, falls back cleanly on static-host HTTP `405`/`404` or unconfigured server `400` responses, and auto-retries `openrouter/free` if a specific OpenRouter `:free` slug returns `404`/`429`/`503`.

### 2.6 Extensions (`src/components/ExtensionsHub.tsx`)
- Displays browser extension compatibility across Chrome, Edge, Firefox, Safari, and Internet Explorer (EoL).
- Provides downloadable Manifest V3 starter files (`manifest.json`, `popup.html`) and a copyable `?q=` selection Bookmarklet.

---

## 3. Build & Verification Commands

```bash
npm ci               # Install dependencies
npm run dev          # Full-stack dev server (http://localhost:3000)
npm test             # Run Vitest unit & Supertest integration tests
npm run lint         # TypeScript check (tsc --noEmit)
npm run lint:rules   # ESLint check on firestore.rules
npm run build        # Build production static bundle (dist/)
```
