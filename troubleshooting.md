# Runbook Atlas — Troubleshooting Guide

Diagnostic reference for common issues across AI providers, static hosting, diagrams, and Firestore sync.

---

## 1. `GEMINI_API_KEY is not configured` or HTTP `405` on Static Hosting
* **Symptom**: Generating a guide or asking the assistant fails with `GEMINI_API_KEY is not configured` (when running locally without `.env`) or HTTP `405 Method Not Allowed` (when hosted statically on GitHub Pages without `VITE_API_BASE_URL`).
* **Cause**: No server-side API key or backend `/api/*` endpoint is configured, and no browser BYOK key is saved yet.
* **Resolution**:
  1. Open **AI Settings** in the top navigation bar.
  2. Select **Google Gemini (Free Tier)** or **OpenRouter (Free Models Only)**, pick an active free model, and paste your API key.
  3. Click **Save AI Settings**—your key persists locally in the browser and automatically handles direct BYOK fallback.
  4. For non-AI instant lookups, add your topic and commands to **Knowledge Base**; Runbook Atlas checks the Knowledge Base before calling any AI model.

## 2. OpenRouter `404` ("This model is unavailable for free") or Slow Responses
* **Symptom**: A previously saved `:free` model slug returns HTTP `404`, or generation feels slow.
* **Cause**: Free model slugs on OpenRouter rotate frequently, and large reasoning models take longer to complete.
* **Resolution**:
  - Open **AI Settings** and click **Refresh Free Models** to pull the current `$0` text-only catalog from `https://openrouter.ai/api/v1/models`.
  - Select **OpenRouter Free Auto-Router (`openrouter/free`)** or a lightweight Flash/Gemma model for fastest response times. If a specific slug still returns `404`/`429`/`503`, the client automatically retries with `openrouter/free`.

## 3. Gemini HTTP `402` ("Your prepayment credits are depleted")
* **Symptom**: Requests to Gemini return HTTP `402` referencing AI Studio billing/prepayment credits.
* **Cause**: Either a billed/preview model was selected or the Google AI Studio project associated with that API key has exhausted credits/free-tier quota.
* **Resolution**: Open **AI Settings**, switch to a free-tier Flash model (`gemini-2.5-flash` or `gemini-2.5-flash-lite`), or verify your project quota in Google AI Studio.

## 4. Firestore Sync `Missing or insufficient permissions`
* **Symptom**: Cloud sync reports a permission error after Google Sign-In.
* **Cause**: Remote Firestore security rules (`firestore.rules`) have not yet been deployed for newer fields/collections, or third-party cookies/popups are blocked.
* **Resolution**:
  - Ensure `firestore.rules` is deployed if managing your own Firebase project (`firebase deploy --only firestore:rules`).
  - Runbook Atlas automatically routes **Canned Comments** via `/users/{uid}/templates` and retries `permission-denied` schema additions (`summary`, `useCase`, `context`, `mac`) using base-schema compatibility in [storageService.ts](./src/services/storageService.ts).

## 5. Flow Diagram Appears Blank or Clipped
* **Symptom**: The Visual Architecture & Flow Diagram area renders empty or shows syntax fallback.
* **Resolution**:
  - Runbook Atlas renders Mermaid charts as sanitized inline `<svg>` elements (`TopicVisuals.tsx`). If a custom Mermaid snippet has invalid syntax, open **Edit** on the runbook and ensure node labels are quoted (e.g., `A["Step 1"] --> B["Step 2"]`).
  - Switch between **Horizontal**, **Vertical**, **Visual Architecture**, or adjust zoom (`70%–160%`) using the section toolbar.

## 6. Trusted Official URL Rejected in Runbook Editor
* **Symptom**: Adding a link in the Runbook Editor shows a trusted-domain validation error.
* **Cause**: Runbook Editor links must use `https://` and belong to `TRUSTED_DOC_DOMAINS` in `src/utils/runbookUtils.ts` (e.g., `help.tableau.com`, `help.salesforce.com`, `youtube.com`, `man7.org`, `freedesktop.org`).
* **Resolution**: Use an official HTTPS vendor documentation or video URL, or store internal HTTPS links inside **Knowledge Base Studio**.
