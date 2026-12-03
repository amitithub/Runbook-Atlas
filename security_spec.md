# Security & Firestore Specification

## 1. Firestore Security Invariants (`firestore.rules`)
1. **Owner-Only Access**: Every user document under `/users/{userId}/runbooks/{runbookId}`, `/users/{userId}/templates/{templateId}`, `/users/{userId}/knowledge/{entryId}`, and `/users/{userId}/cannedComments/{commentId}` requires an authenticated, email-verified user (`request.auth.uid == userId && incoming().ownerId == request.auth.uid`).
2. **Strict ID Validation**: Document IDs (`userId`, `runbookId`, `templateId`, `entryId`, `commentId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
3. **Zero Unauthenticated / Cross-User Access**: All reads, lists, creates, updates, and deletes outside the verified owner's path are denied by the default catch-all rule (`allow read, write: if false;`).
4. **Immutable Ownership & Server Timestamps**: `id`, `ownerId`, and `createdAt` cannot be modified on update; `createdAt` (on create) and `updatedAt` (on create & update) must equal `request.time`.
5. **Strict Schema Enforcement**: Every collection validates required keys (`hasAll`), disallowed shadow keys (`hasOnly`), field types, and bounded string/array lengths.

> **Compatibility Note**: When running against a Firebase project whose remote rules have not yet been redeployed with `/cannedComments` or extended optional fields, `src/services/storageService.ts` routes Canned Comments through the owner-scoped `/users/{userId}/templates` collection and gracefully falls back to the base-schema fields on `permission-denied`.

---

## 2. Application & AI Gateway Security Controls
- **Zod Request Validation & Rate Limiting**: `server/app.ts` validates all `/api/runbook`, `/api/chat`, and `/api/diagnose` payloads with strict length limits and enforces a per-IP sliding-window rate limiter (`30 req/min` default).
- **SSRF Protection**: `isPublicSafeHttpsUrl` in `src/utils/runbookUtils.ts` restricts custom OpenAI-compatible base URLs to public `https://` endpoints, blocking `http://`, `localhost`, loopback, RFC1918 private IPs, link-local cloud metadata (`169.254.169.254`), and `.local`/`.internal` hostnames.
- **Trusted Reference URL Allowlist**: `sanitizeHelpLinks` filters AI-generated and Runbook Editor links against `TRUSTED_DOC_DOMAINS` (`https://` only).
- **XSS-Safe Diagram Rendering**: `sanitizeMermaidCode` strips `click`, `href`, and `javascript:` directives; `TopicVisuals.tsx` uses Mermaid `securityLevel: 'strict'` and sanitizes rendered `<svg>` elements via `DOMParser` (removing `<script>`, `<iframe>`, `<object>`, `<embed>`, `on*` handlers, and `javascript:` URIs) before mounting.
- **BYOK Browser Key Handling**: User-provided BYOK API keys in **AI Settings** are stored only in browser storage for client-side fallback when server secrets are unset and are never committed to source control or returned by `/api/providers`.

---

## 3. Adversarial Firestore Rules Checklist (`npm run lint:rules`)
1. Unauthenticated read/write to `/users/u1/runbooks/rb1` -> **DENY**
2. Authenticated user `u2` attempting `get` or `list` on `/users/u1/runbooks` -> **DENY**
3. Authenticated user `u1` with `email_verified: false` attempting `create` -> **DENY**
4. Identity spoofing (`ownerId: "u2"` under `/users/u1/...`) -> **DENY**
5. Shadow field injection (`isAdmin: true`) -> **DENY**
6. Path/ID poisoning (`../` or >128 chars) -> **DENY**
7. Oversized `summary` (>2000 chars) or `body` (>4000 chars) -> **DENY**
8. Type poisoning on update (invalid `channel` or `confidenceScore` type) -> **DENY**
9. Immutable field tampering (`ownerId` or `createdAt` on update) -> **DENY**
10. Client-forged timestamps (`updatedAt != request.time`) -> **DENY**
11. Unbounded array injection (>100 `completedStepIds` or >20 `commands`) -> **DENY**
12. Unmatched collection writes (`/admins/u1`, `/public/doc`) -> **DENY**
