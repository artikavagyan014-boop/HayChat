# HayChat Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Isolation**: A user can only create/update their own `/users/{userId}`, `/users/{userId}/private/info`, and `/users/{userId}/groupRefs/{groupId}`. PII (`email`) is strictly isolated in `/users/{userId}/private/{docId}` and never stored on `/users/{userId}`.
2. **Post Authorship & Non-Empty Media**: Every `/posts/{postId}` must have `authorId == request.auth.uid`, valid `likesCount == 0` and `commentsCount == 0` on create, `createdAt == request.time`, and at least `content` or `imageUrl` non-empty. Group posts require active group membership.
3. **Atomic Like Sync**: Creating or deleting `/posts/{postId}/likes/{userId}` requires atomic `likesCount` increment/decrement (`±1`) on the parent post in the same batch.
4. **Atomic Comment Sync**: Creating or deleting `/posts/{postId}/comments/{commentId}` requires an existing parent post and atomic `commentsCount` update (`±1`) on the parent post in the same batch.
5. **Group Master Gate**: Only current members listed in `/groups/{groupId}/members/{uid}` can read or send messages in `/groups/{groupId}/messages/{messageId}` or view posts/details of private groups.
6. **Self-Joining Guard**: Non-creators can only join a public group (`isPrivate == false`) with `role == 'member'` and atomically increment `memberCount` by 1. No user can self-assign `role == 'admin'` on an existing group.
7. **Timestamp & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\\-]+$` (length <= 128). All `createdAt` / `updatedAt` timestamps strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **PII Leak Attempt**: User B reads `/users/userA/private/info` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile**: User A creates `/users/userA` with `{ ..., "isAdmin": true }` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Token with `email_verified: false` creates `/posts/p1` -> `PERMISSION_DENIED`.
4. **Author Spoofing**: User A creates `/posts/p1` with `authorId: "userB"` -> `PERMISSION_DENIED`.
5. **Initial Counter Poisoning**: User A creates `/posts/p1` with `likesCount: 9999` -> `PERMISSION_DENIED`.
6. **Empty Post Poisoning**: User A creates `/posts/p1` with `content: ""` and `imageUrl: ""` -> `PERMISSION_DENIED`.
7. **Non-Atomic Like Spam**: User A updates `/posts/p1` `likesCount` by `+10` directly without creating a like doc -> `PERMISSION_DENIED`.
8. **XSS Image URL Injection**: User A creates `/posts/p1` with `imageUrl: "javascript:alert(1)"` -> `PERMISSION_DENIED`.
9. **Self-Promotion in Group**: User B joins public group `g1` with `role: "admin"` -> `PERMISSION_DENIED`.
10. **Non-Member Chat Snooping**: Non-member User C lists `/groups/g1/messages` -> `PERMISSION_DENIED`.
11. **Non-Member Message Injection**: Non-member User C creates `/groups/g1/messages/m1` -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: User A creates `/groups/g1/messages/m1` with `createdAt` set to a forged past timestamp -> `PERMISSION_DENIED`.
