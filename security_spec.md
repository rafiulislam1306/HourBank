# Cadence Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants

1. **Strict User Ownership**: Every document under `/users/{userId}/...` can only be read or mutated by the authenticated, email-verified user whose `request.auth.uid == userId`, and `ownerId` inside every document must strictly equal `request.auth.uid` (immutable on update).
2. **Relational Consistency**:
   - A `MasteryBank` (`/users/{userId}/projects/{projectId}`) cannot be created unless its referenced `categoryId` exists (or is created in the same atomic batch via `existsAfter`) under `/users/{userId}/categories/{categoryId}`.
   - A `TimeSession` (`/users/{userId}/sessions/{sessionId}`) cannot be created unless its referenced `projectId` exists (or is created in the same atomic batch via `existsAfter`) under `/users/{userId}/projects/{projectId}`.
3. **Strict Schema & Bounds**: No shadow fields (`hasOnly`), exact types, bounded strings (`name <= 60/80`, `nextTinyStep <= 200`, `microGoal <= 160`, `note <= 500`), valid hex colors (`^#[0-9a-fA-F]{6}$`), positive bounded numeric durations (`1 <= durationSeconds <= 86400`), and server-verified timestamps (`request.time`).
4. **Path ID Hardening**: All document IDs (`categoryId`, `projectId`, `sessionId`) must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`. Settings document ID is restricted strictly to `'preferences'`.
5. **Query Enforcer**: Every `allow list` verifies `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Cross-User Read**: User B attempts `get` on `/users/userA/sessions/sess-1`.
2. **Identity Spoofing on Create**: User A writes `/users/userA/categories/cat-1` with `ownerId: "userB"`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` writes a `Category`.
4. **Shadow Field Injection (Ghost Field)**: User A creates a `MasteryBank` with an extra `isAdmin: true` key.
5. **Orphaned Project**: User A creates a `MasteryBank` referencing non-existent `categoryId: "missing-cat"`.
6. **Orphaned Session**: User A creates a `TimeSession` referencing non-existent `projectId: "missing-proj"`.
7. **Immutable Field Tampering**: User A updates a `TimeSession` attempting to change `createdAt` or `ownerId`.
8. **Value Poisoning (Oversized Note)**: User A writes a `TimeSession` with a 5,000-character `note`.
9. **Invalid Quality Enum**: User A writes a `TimeSession` with `quality: "junk"`.
10. **Inverted Timestamps**: User A writes a `TimeSession` with `endedAt < startedAt` or `durationSeconds: 0`.
11. **ID Poisoning**: User A creates a category with a 300-character ID containing invalid symbols.
12. **Client-Spoofed Timestamp**: User A creates a `Category` with a backdated `createdAt` instead of `serverTimestamp()`.
