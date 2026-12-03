# Runbook Atlas — Implementation & Future Expansion Guide

This guide outlines the architectural roadmap and subsequent engineering phases for scaling **Runbook Atlas** in an enterprise environment.

## Phase 1: Core Operational MVP (Completed)
- [x] **Simplified Runbook Engine (`F-01`)**: Instant generation of structured summaries, dependencies, features, takeaways, limitations, commands, troubleshooting, and log paths.
- [x] **Confidence Scoring & Sufficiency Gate (`F-02`)**: 1–10 response scoring with automatic fallback to clarification questions when user context is insufficient.
- [x] **Trusted Official Sources (`F-03`)**: Curated HTTPS domain allowlist for Tableau, Salesforce, Linux, and developer documentation and videos.
- [x] **Full CRUD & Templates (`F-05`, `F-07`)**: Complete CRUD for runbooks and reusable Email/Chat customer response templates with live variable interpolation (`{{customer_name}}`, `{{product}}`, `{{summary}}`, `{{official_link}}`).
- [x] **Mind Map & Mermaid Flowcharts (`F-06`)**: Interactive node mind map and live-rendered Mermaid flowchart per topic with SVG export.
- [x] **Multi-Provider AI Gateway & BYOK (`F-08`, `F-15`)**: Gemini free-tier default with automatic `429`/`503` rate-limit fallback (`gemini-4-hydrogen` → `gemini-3.1-flash-lite`), OpenRouter, custom OpenAI-compatible providers, and in-app BYOK settings modal.
- [x] **Cross-Device Cloud Sync (`F-11`)**: Firebase Google Sign-In and Cloud Firestore owner-only real-time synchronization.
- [x] **Browser Extensions & Bookmarklet (`F-14`)**: Compatibility matrix across Chrome, Edge, Firefox, Safari, and IE (EoL), plus downloadable Manifest V3 starter bundle.
- [x] **Text-to-Speech (TTS)**: Browser Web Speech API reader for runbook summaries and assistant answers.

---

## Phase 2: Enterprise Scaling & Next Steps (Recommended Roadmap)

### 1. Webhook & Ticketing Integrations (`F-16`)
- **Objective**: Connect Runbook Atlas directly to enterprise support ticketing systems (Salesforce Service Cloud, ServiceNow, Zendesk, Jira Service Management).
- **Implementation**: Add an export action on every runbook to create a Jira ticket or Salesforce case pre-populated with the troubleshooting checklist and trusted help links.

### 2. Team Workspace & Role-Based Access Control (`F-17`)
- **Objective**: Allow organizations to group engineers into shared teams (e.g., `Tableau Tier-2 Support`, `Salesforce SREs`).
- **Implementation**: Extend Firestore security rules (`/teams/{teamId}/runbooks/{id}`) to permit read/write access for verified members of the organization domain.

### 3. Local Vector RAG Indexing (`F-18`)
- **Objective**: Index internal company markdown runbooks and Confluence pages locally using `@google/genai` embeddings (`gemini-embedding-2`) for hybrid offline semantic search.

### 4. Automated Extension Publishing (`F-19`)
- **Objective**: Publish the compiled Manifest V3 companion extension to the Chrome Web Store and Firefox Add-ons marketplace for one-click enterprise installation.
