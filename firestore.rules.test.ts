/**
 * Firestore Security Rules Verification Suite (Dirty Dozen Payloads)
 * Intended for Firebase Emulator Suite (@firebase/rules-unit-testing).
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: '1. Unauthenticated access to company document',
    auth: null,
    path: '/users/user1/companies/comp1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Cross-tenant list query by user2 on user1 companies',
    auth: { uid: 'user2', token: { email_verified: true } },
    path: '/users/user1/companies',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Unverified email user write attempt',
    auth: { uid: 'user1', token: { email_verified: false } },
    path: '/users/user1/companies/comp1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Shadow field injection (isAdmin: true) on UserProfile',
    auth: { uid: 'user1', token: { email_verified: true } },
    path: '/users/user1',
    operation: 'create',
    payload: { uid: 'user1', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Identity spoofing (ownerId mismatch) on Company create',
    auth: { uid: 'user1', token: { email_verified: true } },
    path: '/users/user1/companies/comp1',
    operation: 'create',
    payload: { id: 'comp1', ownerId: 'user2', name: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Invalid document ID (special characters)',
    auth: { uid: 'user1', token: { email_verified: true } },
    path: '/users/user1/companies/comp$invalid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Client-forged timestamp (not request.time)',
    auth: { uid: 'user1', token: { email_verified: true } },
    path: '/users/user1/companies/comp1',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Immutable ownerId mutation on update',
    auth: { uid: 'user1', token: { email_verified: true } },
    path: '/users/user1/companies/comp1',
    operation: 'update',
    payload: { ownerId: 'user2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Orphaned post creation for missing company',
    auth: { uid: 'user1', token: { email_verified: true } },
    path: '/users/user1/companies/missing_comp/posts/post1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Array overflow (>30 hashtags) on MarketingPost',
    auth: { uid: 'user1', token: { email_verified: true } },
    path: '/users/user1/companies/comp1/posts/post1',
    operation: 'create',
    payload: { hashtags: Array.from({ length: 31 }, (_, i) => `#tag${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Oversized caption (>3000 chars) on MarketingPost',
    auth: { uid: 'user1', token: { email_verified: true } },
    path: '/users/user1/companies/comp1/posts/post1',
    operation: 'create',
    payload: { caption: 'a'.repeat(3001) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Invalid enum value for platform',
    auth: { uid: 'user1', token: { email_verified: true } },
    path: '/users/user1/companies/comp1/posts/post1',
    operation: 'create',
    payload: { platform: 'InvalidNetwork' },
    expected: 'PERMISSION_DENIED',
  },
];
