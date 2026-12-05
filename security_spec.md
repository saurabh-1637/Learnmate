# LearnMate AI — Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Owner-Scoped Profiles (`/users/{userId}`)**: A student profile document can only be read, created, or updated by the verified authenticated user whose `request.auth.uid` equals both `{userId}` and `uid` inside the payload. `createdAt` and `uid` are immutable after creation, and `practiceSessions` cannot decrease.
2. **Strict PII Isolation (`/users/{userId}/private/info`)**: Email addresses and provider metadata are isolated in a private subcollection accessible exclusively by the verified owner (`request.auth.uid == userId`). Parent `/users/{userId}` must exist (or be created atomically via `existsAfter`).
3. **Owner-Scoped Sessions & Terminal State Lock (`/users/{userId}/sessions/{sessionId}`)**: Every learning session must reference a valid parent `/users/{userId}` document owned by `request.auth.uid`, enforce `turnsUsed <= 3` and `hintsUsed <= 2`, and lock permanently once `status == 'completed'`.
4. **Temporal & Schema Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. Shadow fields, oversized strings, and `javascript:`/`data:` URLs are rejected.

## 2. The "Dirty Dozen" Payloads

1. **Unauthenticated Create**: Create `/users/user_1` with `request.auth == null`. -> **PERMISSION_DENIED**
2. **Unverified Email Write**: Create `/users/user_1` with `request.auth.token.email_verified == false`. -> **PERMISSION_DENIED**
3. **Identity Spoofing (Owner Mismatch)**: Authenticated as `user_1`, create `/users/user_1` with `uid: "user_2"`. -> **PERMISSION_DENIED**
4. **Cross-User PII Read**: Authenticated as `user_2`, read `/users/user_1/private/info`. -> **PERMISSION_DENIED**
5. **Shadow / Ghost Field Injection**: Create `/users/user_1` including extra field `isAdmin: true`. -> **PERMISSION_DENIED**
6. **ID Poisoning**: Create `/users/user_1/sessions/invalid$id..with..dots` or 1.5KB ID string. -> **PERMISSION_DENIED**
7. **Timestamp Forgery**: Create `/users/user_1` with client-supplied `createdAt` not equal to `request.time`. -> **PERMISSION_DENIED**
8. **XSS URL Injection**: Update `/users/user_1` with `photoUrl: "javascript:alert(1)"`. -> **PERMISSION_DENIED**
9. **Immutable Field Mutation**: Update `/users/user_1` attempting to modify `createdAt` or `uid`. -> **PERMISSION_DENIED**
10. **Terminal State Bypass**: Update `/users/user_1/sessions/sess_1` after `status == 'completed'`. -> **PERMISSION_DENIED**
11. **Value Poisoning / Bounds Exhaustion**: Update `/users/user_1/sessions/sess_1` with `turnsUsed: 99` or 500-char `topic`. -> **PERMISSION_DENIED**
12. **Blanket List Scraping**: Query `/users` or `/users/user_1/private` without owner scope. -> **PERMISSION_DENIED**
