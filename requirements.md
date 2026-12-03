# Runbook Atlas — Complete Requirements & Reference Guide

**Runbook Atlas** is an enterprise-grade, open-source technical reference and customer support platform designed for SREs, IT admins, and support engineers.

---

## 1. Technology Stack & Architecture Summary

| Technology | Purpose & Summary |
| :--- | :--- |
| **React 19 & TypeScript** | Modern component-driven UI library with strict type-safety, modular state management, and responsive SPA layout. |
| **Tailwind CSS v4** | Utility-first styling framework implementing the cosmic electric blue *spaceship.com* design theme. |
| **Three.js & WebGL** | Real-time 3D particle canvas background and interactive 3D architecture topology visualization. |
| **Node.js & Express** | Secure server-side API gateway handling authentication verification, Zod validation, and rate limiting. |
| **Google GenAI SDK (`@google/genai`)** | Modern TypeScript SDK powering structured runbook generation, search grounding, and Q&A assistant turns. |
| **Firebase Auth & Cloud Firestore** | Enterprise authentication (Google Sign-In) and real-time cross-device document synchronization. |
| **Mermaid.js** | Live-rendered client-side flowchart and topology diagrams with SVG export capabilities. |
| **Vitest & Supertest** | Automated unit testing framework and integration test suite covering the Express gateway and core utilities. |

---

## 2. Step-by-Step Build Instructions & Important Commands

```bash
# 1. Install all runtime and development dependencies
npm install

# 2. Configure environment variables (copy template)
cp .env.example .env

# 3. Start full-stack development server on port 3000 (Express middleware + Vite HMR)
npm run dev

# 4. Run automated test suite (Vitest + Supertest)
npm test

# 5. Build static production bundle for GitHub Pages / web deployment
npm run build
```

---

## 3. Quick Customer Response Templates (Chat & Email)

### Email Template: Initial Triage & Root-Cause Update
```text
Subject: [{{ticket_id}}] {{product}} — {{topic}} Triage Update

Hi {{customer_name}},

Thank you for reaching out regarding {{product}} ({{topic}}).

Here is a summary of our technical review:
{{summary}}

Recommended Next Step:
{{next_step}}

Official Knowledge Base Reference:
{{official_link}}

Please let me know once you have completed the check above or if you can share the exact error timestamp/log snippet so we can assist further.

Best regards,
{{agent_name}}
```

### Chat Template: Concise Live Chat Resolution
```text
Hi {{customer_name}} — for {{product}} ({{topic}}): {{summary}} Next step: {{next_step}} Help Article: {{official_link}}
```

---

## 4. Browser Extension & Bookmarklet Usage Guide

The platform includes a dedicated **Extensions & Installation Guide** tab providing everything needed for browser integration:
1. **Bookmarklet Quick Launcher**: Drag the pre-configured Bookmarklet link to your browser bookmarks bar. Whenever you are viewing any vendor documentation page or ticket in Jira/Salesforce, click the bookmarklet to instantly open Runbook Atlas pre-populated with that topic (`?q=topic`).
2. **Manifest V3 Starter Extension**: Download the packaged `extension-manifest-v3.zip` bundle containing `manifest.json`, `background.js`, and `popup.html`.
3. **Installation in Chrome / Edge / Brave**:
   - Navigate to `chrome://extensions`.
   - Enable **Developer mode** in the top right corner.
   - Click **Load unpacked** and select the unzipped extension directory.
   - Click the extension icon in your browser toolbar to query runbooks instantly while working on cases.

---

## 5. Knowledge Base & Intelligent Retrieval

The dedicated **Knowledge Base** tab provides:
- **Topic Name & Help Article fields**: Store structured knowledge records for quick reference.
- **Manual Command Editor / Web Pull**: Paste commands manually or pull live CLI/API snippets.
- **Intelligent KB Retrieval Fallback**: When generating runbooks or answering queries, the application checks local Knowledge Base entries first; if data exists in the KB, it populates instantly from local verified records before falling back to web search and AI generation.
- **Quick Search**: Real-time filtering across topic names, help articles, and command snippets.
