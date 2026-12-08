# Kora Direct — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `users/{userId}` holds email, phone, and shipping addresses and is readable/writable ONLY by `userId` or a verified admin. Public seller profiles live in `shops/{shopId}` with zero personal PII.
2. **No Self-Assigned Admin Privileges**: A user creating `users/{userId}` can only choose `role in ['buyer', 'seller']`. Users cannot elevate their `role` to `'admin'` on create or update.
3. **Shop Ownership Integrity**: A product in `products/{productId}` MUST reference an existing `shops/{shopId}` whose `ownerId == request.auth.uid` (unless admin). `sellerId` and `shopId` are immutable after creation.
4. **Order Party Isolation**: An order in `orders/{orderId}` can ONLY be read by its `buyerId`, `sellerId`, or a verified admin. Line items in `orders/{orderId}/items/{itemId}` enforce the Master Gate by fetching parent `/orders/{orderId}`.
5. **Terminal State Locking**: Once an order reaches `cancelled` or `refunded`, or a dispute reaches `resolved_refund` / `resolved_release`, or a payout reaches `paid`, non-admin users cannot modify the document.
6. **Strict Timestamp & Boundary Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. All string fields enforce `.size()` caps, IDs match `^[a-zA-Z0-9_-]+$`, and `specs` arrays are bounded to `<= 8` items.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Admin Escalation (users create)**: Creating `/users/{uid}` with `{ role: "admin" }` as a regular verified user -> `PERMISSION_DENIED`.
2. **Ghost Field Injection (products create)**: Creating `/products/{id}` with extra field `{ isFeaturedOverride: true }` -> `PERMISSION_DENIED`.
3. **PII Cross-User Read (users get)**: User B reading `/users/userA` -> `PERMISSION_DENIED`.
4. **Unverified Admin Email Spoof**: Request with admin email but `email_verified: false` -> `PERMISSION_DENIED`.
5. **Orphan Product Creation**: Creating `/products/{id}` referencing a non-existent `shopId` or another seller's `shopId` -> `PERMISSION_DENIED`.
6. **Seller Identity Spoofing (products create)**: Setting `sellerId` to another user's UID -> `PERMISSION_DENIED`.
7. **Buyer Price/Status Tampering (orders update)**: Buyer modifying `totalAmount`, `paymentStatus`, or skipping order status to `refunded` -> `PERMISSION_DENIED`.
8. **Terminal Dispute Tampering**: Buyer or Seller updating a `resolved_refund` dispute -> `PERMISSION_DENIED`.
9. **Unauthorized Payout Creation/Approval**: Seller creating or marking their own payout as `paid` -> `PERMISSION_DENIED`.
10. **ID Poisoning Attack**: Writing to `/products/{1500-char-junk-id}` or invalid punctuation ID -> `PERMISSION_DENIED`.
11. **Unbounded Array / Payload Bloat**: Submitting `specs` with 25 items or a 5KB title string -> `PERMISSION_DENIED`.
12. **Client-Forged Timestamp**: Submitting `createdAt` or `updatedAt` != `request.time` -> `PERMISSION_DENIED`.
