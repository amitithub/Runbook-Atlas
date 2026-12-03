# Runbook Atlas — Troubleshooting Guide

This guide covers common issues, error codes, rate limits, and diagnostic steps when operating Runbook Atlas.

---

## 1. Upstream AI Rate Limits (HTTP 429 / RESOURCE_EXHAUSTED)
* **Symptom**: AI generation or assistant turns return `429 Too Many Requests` or `RESOURCE_EXHAUSTED`.
* **Cause**: Free-tier Gemini quota limits reached on the primary model (`gemini-4-hydrogen`).
* **Resolution**: The app features automatic 350ms backoff and seamless failover to `gemini-3.1-flash-lite`. If rate limits persist across both models, configure a custom BYOK OpenRouter or OpenAI-compatible API key via **Settings** (`⚙️`).

## 2. Browser Extension Connection Issues
* **Symptom**: Browser extension fails to communicate with the local instance or pre-fill queries.
* **Cause**: Incorrect `VITE_API_BASE_URL` or extension permissions blocking local fetch.
* **Resolution**: Ensure the extension popup points to `https://ais-dev-r3ruf27vfmqz6lswx76xye-537727333113.asia-southeast1.run.app` or your local development URL (`http://localhost:3000`).

## 3. Firebase Cloud Sync Failures
* **Symptom**: Runbooks fail to sync across devices or authentication prompt fails.
* **Cause**: Missing or unverified Firebase configuration keys, or third-party cookie blocking in browser.
* **Resolution**: Sign in with Google via the sidebar. Ensure Firebase Auth popup blockers are disabled and third-party cookies are allowed in the preview environment.

## 4. Trusted URL Verification Block
* **Symptom**: Custom official help link added in editor is rejected.
* **Cause**: Link domain is not on the strict vendor allowlist (`help.tableau.com`, `help.salesforce.com`, `youtube.com`, `man7.org`, `freedesktop.org`).
* **Resolution**: Ensure official links use HTTPS and belong to approved corporate support and documentation portals.
