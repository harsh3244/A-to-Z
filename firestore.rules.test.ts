import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const activeRules = fs.existsSync(rulesPath)
  ? fs.readFileSync(rulesPath, 'utf-8')
  : fs.readFileSync(draftPath, 'utf-8');

test('Dirty Dozen #1: Blocks self-assigned admin role on user profile create and update', () => {
  assert.match(activeRules, /incoming\(\)\.role in \['buyer', 'seller'\]/);
});

test('Dirty Dozen #2 & #5 & #6: Products enforce strict hasOnly keys, shop existence, and sellerId ownership', () => {
  assert.match(activeRules, /function isValidProduct\(data, productId\)/);
  assert.match(activeRules, /exists\(\/databases\/\$\(database\)\/documents\/shops\/\$\(incoming\(\)\.shopId\)\)/);
  assert.match(activeRules, /incoming\(\)\.sellerId == request\.auth\.uid/);
});

test('Dirty Dozen #3: Users PII collection restricts get to owner or admin and blocks blanket reads', () => {
  assert.match(activeRules, /match \/users\/\{userId\}[\s\S]*allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\)/);
  assert.doesNotMatch(activeRules, /allow read: if isSignedIn\(\);/);
});

test('Dirty Dozen #4: Admin email check mandates email_verified == true', () => {
  assert.match(activeRules, /function isVerifiedUser\(\)[\s\S]*request\.auth\.token\.email_verified == true/);
  assert.match(activeRules, /function isAdmin\(\)[\s\S]*isVerifiedUser\(\)/);
});

test('Dirty Dozen #7 & #8: Orders and disputes enforce terminal state locks and immutable totals', () => {
  assert.match(activeRules, /!\(existing\(\)\.status in \['cancelled', 'refunded'\]\)/);
  assert.match(activeRules, /incoming\(\)\.totalAmount == existing\(\)\.totalAmount/);
  assert.match(activeRules, /!\(existing\(\)\.status in \['resolved_refund', 'resolved_release'\]\)/);
});

test('Dirty Dozen #9: Payout creation and updates are restricted strictly to verified admins', () => {
  assert.match(activeRules, /match \/payouts\/\{payoutId\}[\s\S]*allow create:[\s\S]*isAdmin\(\)/);
  assert.match(activeRules, /match \/payouts\/\{payoutId\}[\s\S]*allow update:[\s\S]*isAdmin\(\)/);
});

test('Dirty Dozen #10 & #11 & #12: Path ID regex, bounded specs list, and server timestamp integrity', () => {
  assert.match(activeRules, /function isValidId\(id\)[\s\S]*id\.size\(\) <= 128/);
  assert.match(activeRules, /function isValidSpecsList\(specs\)[\s\S]*specs\.size\(\) <= 8/);
  assert.match(activeRules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(activeRules, /incoming\(\)\.updatedAt == request\.time/);
});

test('Management Access Control: Only super admin can approve management requests or grant admin records', () => {
  assert.match(activeRules, /function isSuperAdmin\(\)[\s\S]*harshvardhanhajgude3244u@gmail\.com/);
  assert.match(activeRules, /match \/management_requests\/\{requestId\}[\s\S]*incoming\(\)\.status == 'pending'/);
  assert.match(activeRules, /match \/management_requests\/\{requestId\}[\s\S]*allow update: if isSuperAdmin\(\)/);
  assert.match(activeRules, /match \/admins\/\{userId\}[\s\S]*allow create: if isSuperAdmin\(\)/);
});

