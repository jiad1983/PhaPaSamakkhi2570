# Security Specification — บัญชีผ้าป่าสามัคคี วัดประทุมวัน (บ้านตะกุย)

## 1. Data Invariants
1. **Master Gate**: Every transaction under `/events/{eventId}/transactions/{txId}` requires the parent `/events/{eventId}` to exist and the requesting user to be either an admin (`isAdmin()`) or an active committee member at `/events/{eventId}/members/{request.auth.uid}` with `status == 'active'`.
2. **Revocation**: Changing a committee member's `status` to `'revoked'` synchronously blocks all reads, creates, updates, and deletes on `/events/{eventId}/transactions`.
3. **No Self-Assigned Admin**: Non-admin users creating or updating their own `/events/{eventId}/members/{userId}` document can NEVER set `role: 'admin'`.
4. **No PII in Shared Collections**: Emails and personal identifiers live strictly in `/users/{userId}` (owner or admin read-only). Shared `/events`, `/members`, and `/transactions` documents contain no email, phone, or address fields.
5. **Category-Type Integrity**: Income entries (`type == 'income'`) must use one of `['sai', 'khru', 'general', 'online']`. Expense entries (`type == 'expense'`) must use one of `['expense_food', 'expense_equipment', 'expense_offering', 'expense_transport', 'expense_print', 'expense_other']`.
6. **Temporal & Identity Integrity**: `createdByUid` must equal `request.auth.uid` on create and remain immutable on update. `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create and update.
7. **Strict Amounts & Bounds**: `amount` must be a number strictly greater than `0` and `<= 50000000`. All strings enforce explicit `.size()` bounds matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Transaction**: Creating a transaction with an extra `isVerified: true` field -> `PERMISSION_DENIED` (`hasOnly` check).
2. **Identity Spoofing on Transaction**: Creating a transaction with `createdByUid: 'other_user_uid'` -> `PERMISSION_DENIED`.
3. **Negative or Zero Amount**: Creating a transaction with `amount: -500` or `amount: 0` -> `PERMISSION_DENIED`.
4. **Category/Type Mismatch**: Creating `type: 'expense'` with `category: 'sai'` -> `PERMISSION_DENIED`.
5. **Self-Promote to Admin**: Non-admin creating `/events/{eventId}/members/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
6. **Bypass Approval Gate**: Non-admin creating `/events/{eventId}/members/{uid}` with `status: 'active'` when `openCommitteeJoin == false` -> `PERMISSION_DENIED`.
7. **Email Spoofing Attack**: Request with `email: 'jiad_1983@hotmail.com'` and `email_verified: false` -> `PERMISSION_DENIED`.
8. **Cross-User PII Read**: Non-admin user reading `/users/other_uid` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Creating `/events/wat-prathumwan-2569/transactions/` with a 200-char ID or invalid symbols (`../bad`) -> `PERMISSION_DENIED`.
10. **Immutable Field Overwrite**: Updating a transaction to change `createdByUid` or `createdAt` -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Updating a transaction's `donorOrTitle` to a 500-char string or boolean -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Creating a transaction with a past client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
