# Runbook Atlas

[![CI Test & Deploy to GitHub Pages](https://github.com/username/runbook-atlas/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/username/runbook-atlas/actions/workflows/deploy-pages.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

**Runbook Atlas** is an enterprise-ready, open-source technical reference and support workspace designed for IT administrators, SREs, and support engineers. It converts any technical topic—including **Tableau Next**, **Data 360**, **Salesforce CRM**, **Salesforce Platform Admin**, **Tableau Server**, and **Linux**—into a simplified, clutter-free operational runbook with dependencies, takeaways, limitations, copyable commands, interactive troubleshooting checklists, log directories, trusted official documentation and video links, a **1–10 confidence & sufficiency score**, full **CRUD management**, reusable **Email & Chat customer response templates**, **cross-device sync**, and a context-aware **multi-provider AI assistant**.

---

## 🎨 System Architecture & Request Flow

```mermaid
graph TD
    classDef client fill:#dbeafe,stroke:#1d4ed8,stroke-width:2px,color:#1e3a8a;
    classDef sync fill:#dcfce7,stroke:#16a34a,stroke-width:2px,color:#14532d;
    classDef gateway fill:#fae8ff,stroke:#9333ea,stroke-width:2px,color:#581c87;
    classDef ai fill:#ffedd5,stroke:#ea580c,stroke-width:2px,color:#7c2d12;
    classDef fallback fill:#fef9c3,stroke:#ca8a04,stroke-width:2px,color:#713f12;

    subgraph Client ["💻 Client SPA (React 19 + TypeScript)"]
        UI["🖥️ Runbook Library & CRUD Workspace"]
        MM["📊 Mind Map & Mermaid Visualizer"]
        TPL["✉️ Customer Response Templates Studio"]
        AST["🤖 Slide-Over AI Assistant Drawer"]
    end

    subgraph Sync ["☁️ Storage & Real-Time Sync"]
        LS["💾 LocalStorage (Guest Mode)"]
        FB["🔥 Firebase Auth & Cloud Firestore (/users/{uid}/...)"]
    end

    subgraph Gateway ["🛡️ Express Security Gateway"]
        ZOD["🔒 Zod Payload Validation & Rate Limiter"]
        SSRF["🛡️ SSRF Guard & Trusted URL Allowlist"]
    end

    subgraph AI ["🧠 Multi-Provider AI Engine"]
        PRIMARY["✨ Gemini Free Tier: gemini-4-hydrogen"]
        OR["🌐 OpenRouter / Custom OpenAI-Compatible API"]
    end

    subgraph Fallback ["⚡ Resilience & Fallback"]
        FB_LITE["🚀 Rate-Limit Fallback: gemini-3.1-flash-lite"]
    end

    UI --> LS
    UI --> FB
    UI --> ZOD
    ZOD --> SSRF
    SSRF --> PRIMARY
    SSRF --> OR
    PRIMARY -- "HTTP 429 / 503 (350ms backoff)" --> FB_LITE

    class UI,MM,TPL,AST client;
    class LS,FB sync;
    class ZOD,SSRF gateway;
    class PRIMARY,OR ai;
    class FB_LITE fallback;
```

---

## 🚀 Key Features (`F-01` – `F-15`)

1. **Simplified Runbook Engine (`F-01`)**: Summaries, dependencies, features, takeaways, limitations, copyable commands, troubleshooting checklists, and log directories.
2. **1–10 Confidence & Sufficiency Gate (`F-02`)**: Calibrated confidence score per response; flags *Needs More Details* with targeted follow-up questions whenever context is insufficient.
3. **Trusted Official Docs & Videos (`F-03`)**: Server-side allowlist restricting external references strictly to official vendor domains (`help.tableau.com`, `help.salesforce.com`, `youtube.com`, `man7.org`, etc.).
4. **Enterprise Presets (`F-04`)**: Pre-seeded starter guides for Tableau Next, Data 360, Salesforce CRM, Platform Admin, and Linux.
5. **Full Runbook & Template CRUD (`F-05`, `F-07`)**: Create, read, update, and delete runbooks and reusable **Email & Chat customer response templates** with dynamic variable fill (`{{customer_name}}`, `{{product}}`, `{{summary}}`, `{{official_link}}`).
6. **Mind Map & Mermaid Flowcharts (`F-06`)**: Interactive node mind map and live-rendered Mermaid flowchart per topic with SVG export.
7. **Multi-Provider AI & Rate-Limit Fallback (`F-08`)**: Gemini free tier (`gemini-4-hydrogen` with automatic fallback to `gemini-3.1-flash-lite` on `429`/`503`), OpenRouter, and custom OpenAI-compatible providers managed via server secrets.
8. **Slide-Over AI Assistant (`F-09`)**: Context-aware Q&A stream and **Diagnose Error Log** mode for pasting raw stack traces.
9. **Cross-Device Cloud Sync (`F-11`)**: Firebase Google Sign-In syncing data across desktop and mobile browsers.
10. **GitHub Pages CI/CD Automation (`F-15`)**: Automated GitHub Actions workflow testing, building, and deploying the static SPA.

---

## 🛠️ Quick Start & Development

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template
cp .env.example .env

# 3. Start full-stack development server on port 3000
npm run dev

# 4. Run automated unit and integration tests
npm test

# 5. Build static bundle for production / GitHub Pages
npm run build
```
