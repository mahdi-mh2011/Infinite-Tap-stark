# Security Specification — Infinite Tap (STARK)

## 1. Data Invariants
- Collection `/players/{uid}` stores each authenticated player's private save data.
- A player document ID `{uid}` must strictly match `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and equal `request.auth.uid`.
- No user can read, create, update, delete, or list another user's `/players/{uid}` document.
- `uid` and `createdAt` are immutable after document creation.
- `createdAt` (on create) and `updatedAt` (on create and update) must strictly equal `request.time`.
- `displayName` is a non-empty string with length 1..50.
- Numeric balances (`points`, `totalPointsEarned`, `cash`) must be non-negative numbers.
- Bounded arrays: `pets.size() <= 200`, `equippedPetIds.size() <= 3`, `quests.size() <= 20`.
- `settings` must contain only the 5 boolean preference keys.
- `stats` must contain only the 5 non-negative numeric counter keys.
- No shadow/extra fields allowed on create or update.
- All other paths are denied by default (`match /{document=**}`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read of `/players/userA` → PERMISSION_DENIED.
2. Unauthenticated write to `/players/userA` → PERMISSION_DENIED.
3. Authenticated `userB` reading `/players/userA` → PERMISSION_DENIED.
4. Authenticated `userB` listing `/players` → PERMISSION_DENIED.
5. Create `/players/userA` with spoofed `uid: "userB"` → PERMISSION_DENIED.
6. Create `/players/userA` with shadow field `isAdmin: true` → PERMISSION_DENIED.
7. Create `/players/userA` with client-forged `createdAt: "2020-01-01"` → PERMISSION_DENIED.
8. Create `/players/userA` with invalid ID containing spaces/symbols → PERMISSION_DENIED.
9. Update `/players/userA` changing `uid` or `createdAt` → PERMISSION_DENIED.
10. Update `/players/userA` setting negative `cash: -50` or `points: -10` → PERMISSION_DENIED.
11. Update `/players/userA` with `equippedPetIds` having 4 items (`> 3`) → PERMISSION_DENIED.
12. Update `/players/userA` with `displayName` string longer than 50 characters → PERMISSION_DENIED.
