# MarketMate AI — Security Specification

## 1. Data Invariants
1. **Strict Account Isolation**: Every user's profile (`/users/{userId}`) and all subcollections (`/companies`, `/posts`, `/planner`, `/campaigns`, `/feedback`) can only be accessed when `request.auth != null`, `request.auth.uid == userId`, and `request.auth.token.email_verified == true` for writes.
2. **Master Gate Integrity**: Subcollection writes under `/users/{userId}/companies/{companyId}/...` verify parent existence (`exists(...)` on `/users/{userId}` or `/companies/{companyId}`), and enforce `incoming().ownerId == userId` and `incoming().companyId == companyId`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId`, `id`, `companyId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **No Shadow Fields or Oversized Payloads**: Every write enforces `keys().hasAll(...)` and `keys().hasOnly(...)`, strict string `.size()` limits, bounded arrays (`<= 30` hashtags, `<= 100` lexicon terms), and `isValidId()` regex checks on document IDs.
5. **No Blanket List Queries**: `allow list` never uses `get()` or `exists()` and explicitly verifies `resource.data.ownerId == request.auth.uid`.

## 2. Dirty Dozen Attack Payloads
1. Unauthenticated read/write to `/users/u1/companies/c1`.
2. Cross-tenant `get` or `list` by authenticated user `u2` against `/users/u1/companies`.
3. Unverified email user (`email_verified: false`) attempting `create` on `/users/u1/companies/c1`.
4. Shadow field injection (`isAdmin: true` or `extraField: "hack"`) on `UserProfile` or `Company` create/update.
5. Identity spoofing (`ownerId: "victim_uid"`) inside `/users/u1/companies/c1`.
6. Path variable poisoning (`companyId` exceeding 128 chars or containing `$` / `.` characters).
7. Temporal tampering (`createdAt` or `updatedAt` set to a client-chosen past timestamp instead of `request.time`).
8. Immutable field mutation (`ownerId` or `createdAt` altered during `update`).
9. Orphaned subcollection write (`/users/u1/companies/nonexistent/posts/p1`).
10. Array overflow (`hashtags` array with 31+ items or non-string element at index 0).
11. Oversized caption/notes string (> 3000 chars on post caption or > 2000 chars on company notes).
12. Invalid enum value (`mainGoal: "WorldDomination"` or `platform: "UnknownNet"`).
