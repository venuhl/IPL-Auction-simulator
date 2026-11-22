# Security Specification — IPL Auction Simulator Firestore Rules

## 1. Data Invariants

1. **PII Isolation**: `/users/{userId}` documents contain user emails and are strictly readable and writable only by `request.auth.uid == userId` (or bootstrapped admin).
2. **Room Membership & Ownership**: Every `/rooms/{roomId}` document has an immutable `adminId` matching `request.auth.uid` on create and a bounded `memberIds` list (`size() <= 16`) containing the creator's UID.
3. **Master Gate on Subcollections**: Every subcollection under `/rooms/{roomId}` (`participants`, `auctionEvents`, `teamSquads`, `aiAnalyses`) verifies parent room existence and membership via `get(/databases/$(database)/documents/rooms/$(roomId))` on single-document reads and writes.
4. **Terminal State Locking**: Once a room reaches `phase == 'results'`, non-admin updates are blocked to preserve final auction integrity.
5. **Immutable Audit Events**: `/rooms/{roomId}/auctionEvents/{eventId}` documents are append-only (no client `update` or `delete`) with `actorId == request.auth.uid` and server timestamp `createdAt == request.time`.
6. **Path ID & Payload Size Hardening**: Every single-document target checks `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and every string and list enforces explicit `.size()` boundaries.
7. **Secure List Queries**: `allow list` rules evaluate `resource.data` directly without `get()` or `exists()`, preventing cross-room scraping.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Class | Target Path | Malicious Payload / Action | Expected Result |
|---|--------------|-------------|----------------------------|-----------------|
| 1 | PII Blanket Read | `/users/victimUid` | Authenticated user `attackerUid` calls `get` | `PERMISSION_DENIED` |
| 2 | Identity Spoofing | `/rooms/IPL-9999` | `attackerUid` creates room with `adminId: "victimUid"` | `PERMISSION_DENIED` |
| 3 | Ghost / Shadow Field | `/rooms/IPL-9999` | Valid room fields + `isSuperAdmin: true` | `PERMISSION_DENIED` |
| 4 | Unverified Email Write | `/rooms/IPL-9999` | `email_verified: false` attempts create | `PERMISSION_DENIED` |
| 5 | Path ID Poisoning | `/rooms/../../etc/passwd` or 500-char ID | Invalid document ID characters/length | `PERMISSION_DENIED` |
| 6 | Unbounded Array DoS | `/rooms/IPL-9999` | `memberIds` array with 25 entries (`> 16`) | `PERMISSION_DENIED` |
| 7 | Timestamp Forgery | `/rooms/IPL-9999` | Client supplies past date instead of `request.time` | `PERMISSION_DENIED` |
| 8 | Immutable Field Tamper | `/rooms/IPL-9999` | Non-admin updates `adminId` or `createdAt` | `PERMISSION_DENIED` |
| 9 | Terminal State Bypass | `/rooms/IPL-9999` (phase=`results`) | Room admin modifies `phase` back to `live` | `PERMISSION_DENIED` |
| 10 | Value Poisoning on Update | `/rooms/IPL-9999` | Update allowed key `phase` with `12345` or 500KB string | `PERMISSION_DENIED` |
| 11 | Orphan Subcollection Write | `/rooms/NONEXISTENT/auctionEvents/ev1` | Create event under nonexistent parent room | `PERMISSION_DENIED` |
| 12 | Cross-Room List Scraping | `/rooms` | Attacker queries all rooms without membership match | `PERMISSION_DENIED` |
