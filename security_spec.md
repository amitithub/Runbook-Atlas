# Firestore Security Specification (Phase 0 TDD)

## Data Invariants
1. Every document under `/users/{userId}/runbooks/{runbookId}` and `/users/{userId}/templates/{templateId}` MUST belong strictly to the authenticated, email-verified user (`request.auth.uid == userId && incoming().ownerId == request.auth.uid`).
2. Document IDs (`userId`, `runbookId`, `templateId`) MUST match `^[a-zA-Z0-9_\-]+$` and be <= 128 characters.
3. No unauthenticated or cross-user read, list, create, update, or delete is permitted.
4. Immutable fields (`id`, `ownerId`, `createdAt`) cannot be modified after creation; `createdAt` (on create) and `updatedAt` (on create & update) MUST equal `request.time`.
5. No unknown/shadow fields are allowed (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update).

## The Dirty Dozen Adversarial Payloads (Must All Be Rejected)
1. Unauthenticated read/write to `/users/u1/runbooks/rb1` -> DENY.
2. Authenticated user `u2` attempting `get` or `list` on `/users/u1/runbooks` -> DENY.
3. Authenticated user `u1` with `email_verified: false` attempting `create` -> DENY.
4. Identity spoofing: `u1` creating runbook under `/users/u1/runbooks/rb1` with `ownerId: "u2"` -> DENY.
5. Shadow field injection: `u1` creating template with extra key `isAdmin: true` -> DENY.
6. ID poisoning: `u1` creating runbook with `runbookId` containing `../` or 500-char string -> DENY.
7. Oversized payload: `u1` setting `summary` > 2000 chars or `body` > 4000 chars -> DENY.
8. Type poisoning on update: `u1` updating `channel` to `"sms"` or `confidenceScore` to a string -> DENY.
9. Immutable field tampering: `u1` updating `ownerId` or `createdAt` -> DENY.
10. Client-forged timestamp: `u1` setting `updatedAt` to a past timestamp instead of `request.time` -> DENY.
11. Unbounded array injection: `u1` inserting 500 items into `completedStepIds` or `commands` -> DENY.
12. Unmatched collection write: `u1` attempting write to `/admins/u1` or `/public/doc` -> DENY (default catch-all).
