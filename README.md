# Runbook Atlas

[![CI Test & Deploy to GitHub Pages](https://github.com/amitithub/Runbook-Atlas/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/amitithub/Runbook-Atlas/actions/workflows/deploy-pages.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

**Runbook Atlas** is an enterprise technical reference, troubleshooting, and support response workspace built for SREs, IT administrators, and support engineers. It turns operational topics—such as **Tableau Next**, **Data 360**, **Salesforce CRM**, **Salesforce Platform Admin**, **Tableau Server**, and **Linux**—into structured runbooks with **Knowledge Base-first retrieval**, **inline SVG Flow & Visual Architecture diagrams**, **Chat & Email templates**, **Canned Comments**, **cross-device Firestore sync**, and configurable **AI Settings** powered exclusively by verified free-tier models (or custom endpoints).

---

## Documentation Index

| Document | Scope |
| :--- | :--- |
| [README.md](./README.md) | Overview, system architecture, core features, and quick start |
| [requirements.md](./requirements.md) | Tech stack, workspace modules, Knowledge Base, Templates, Canned Comments, and AI Settings specs |
| [implementation_guide.md](./implementation_guide.md) | Implemented capabilities and Phase 2 enterprise roadmap |
| [deployment.md](./deployment.md) | Container, Cloud Run, ECS, Azure Container Apps, and static GitHub Pages deployment |
| [security_spec.md](./security_spec.md) | Firestore security rules, URL/SSRF guards, and BYOK storage model |
| [troubleshooting.md](./troubleshooting.md) | Common runtime, AI provider, static-host (`405`), and Firestore sync resolutions |

---

## System Architecture & Request Flow

```mermaid
flowchart LR
    subgraph Client["Client SPA (React 19 + Vite + TypeScript)"]
        RB["Runbooks Workspace (Placeholder-First)"]
        KB["Knowledge Base Studio (CRUD + AI Assist)"]
        VIS["Visual Architecture & Flow Diagram (Inline SVG)"]
        TPL["Chat & Email Templates + Canned Comments"]
        AST["Slide-Over AI Assistant Drawer"]
        SET["AI Settings (Live Free Model Discovery + BYOK)"]
    end

    subgraph LocalOrCloud["Persistence & Sync"]
        LS["Browser LocalStorage (Guest & Offline Cache)"]
        FB["Firebase Auth + Cloud Firestore (/users/{uid}/...)"]
    end

    subgraph Gateway["Express Gateway (/api/*) or Direct BYOK Fallback"]
        ZOD["Zod Validation & Rate Limiter"]
        SSRF["SSRF Guard & Trusted URL Allowlist"]
        ROUTER["Multi-Provider AI Router"]
    end

    RB -->|"1. Check KB First"| KB
    AST -->|"1. Check KB First"| KB
    RB -->|"2. Generate if not in KB"| ZOD
    AST -->|"2. Query if not in KB"| ZOD
    KB -->|"AI Assist"| ZOD
    SET -->|"Configures Provider, Free Model & Key"| ZOD
    ZOD --> SSRF --> ROUTER
    RB --> LS
    RB --> FB
```

---

## Core Capabilities

| Area | Summary |
| :--- | :--- |
| **Knowledge Base-First Retrieval** | Before calling any AI model (`Generate Guide`, `Ask AI about this`, or `Ask Assistant`), Runbook Atlas searches your Knowledge Base (`findBestKnowledgeMatch`) and loads matching entries directly on screen with zero AI latency or token cost. |
| **Knowledge Base Studio** | Full CRUD for entries with **Topic Name**, **Summary**, **Help Article (URL)**, optional **Commands & Reference Snippets**, and inline **AI Assist** to draft or refine summaries and commands. |
| **Placeholder-First Runbooks** | Default view and post-sign-in workspace stay clean with placeholder inputs only (no auto-populated previous runbooks or auto-seeded cloud clutter). Includes saved-library sidebar search, `+ Manual` creation, OS filtering, interactive checklists, and Markdown/Print export. |
| **Visual Architecture & Flow Diagram** | Renders sanitized inline `<svg>` Mermaid flowcharts (Horizontal `LR` / Vertical `TD`, zoom `70%–160%`, SVG/Mermaid export) alongside a 6-domain **Visual Architecture** card view, auto-selecting the best representation per topic. |
| **Chat & Email Templates + Canned Comments** | Dedicated **Chat & Email Templates** (`Name`, `Use Case`, `Channel`, `Context`, `Email Subject`, `Sample Template`, placeholder-only live variables) separated from quick **Canned Comments** (full CRUD, search, one-click copy). |
| **AI Settings (Live Free Models & BYOK)** | Centralized **AI Settings** modal supporting **Google Gemini (Free Tier)**, **OpenRouter (Free Models Only)** with live `$0`-only catalog auto-refresh (`https://openrouter.ai/api/v1/models`), and **Custom OpenAI-Compatible** endpoints. Includes automatic `405` static-host BYOK fallback and `openrouter/free` / offline blueprint resilience. |
| **Browser Companion** | Manifest V3 starter download (`manifest.json`, `popup.html`) and zero-install Bookmarklet in the **Extensions** tab. |

---

## Quick Start & Commands

```bash
# 1. Install dependencies
npm ci

# 2. Optional: configure server-side secrets for local Express proxy
cp .env.example .env

# 3. Start full-stack server (Express API + Vite HMR on http://localhost:3000)
npm run dev

# 4. Run unit & integration tests (Vitest + Supertest)
npm test

# 5. TypeScript & Firestore security rules lint
npm run lint
npm run lint:rules

# 6. Build static production bundle (dist/)
npm run build
```

> [!TIP]
> On static hosting (e.g., GitHub Pages without a backend proxy), configure your provider, free model, and API key in **AI Settings** in the top bar—requests automatically route via direct browser BYOK fallback without hitting `405 Method Not Allowed`.
