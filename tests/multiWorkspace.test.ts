import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WORKSPACE_ID,
  DEFAULT_WORKSPACE_NAME,
  DEFAULT_WORKSPACE_SLUG,
  MAX_OWNED_WORKSPACES_PER_USER,
  toWorkspaceSlug,
  withWorkspaceFilter
} from '../api/lib/tenantScope.js';
import { signSessionToken, verifySessionToken } from '../api/lib/workspaceContext.js';

test('default workspace Coach ecosystem constants and slug helper', () => {
  assert.equal(DEFAULT_WORKSPACE_ID, 'ws-default');
  assert.equal(DEFAULT_WORKSPACE_NAME, 'Coach ecosystem');
  assert.equal(DEFAULT_WORKSPACE_SLUG, 'coach-ecosystem');
  assert.equal(MAX_OWNED_WORKSPACES_PER_USER, 2);
  assert.equal(toWorkspaceSlug('Coach ecosystem'), 'coach-ecosystem');
  assert.equal(toWorkspaceSlug('  Acme Product Ops! '), 'acme-product-ops');
});

test('withWorkspaceFilter preserves legacy un-migrated docs on ws-default and isolates custom workspaces', () => {
  const defaultFilter = withWorkspaceFilter({ isDeleted: { $ne: true } }, 'ws-default');
  assert.ok(Array.isArray(defaultFilter.$and));
  assert.equal(defaultFilter.$and.length, 2);

  const customFilter = withWorkspaceFilter({ isDeleted: { $ne: true } }, 'ws-12345');
  assert.ok(Array.isArray(customFilter.$and));
  assert.deepEqual(customFilter.$and[1], { workspaceId: 'ws-12345' });
});

test('signSessionToken and verifySessionToken round-trip and reject tampering', () => {
  const token = signSessionToken({ userId: 'user-1', email: 'Akash@Company.com' });
  const decoded = verifySessionToken(token);
  assert.ok(decoded);
  assert.equal(decoded?.userId, 'user-1');
  assert.equal(decoded?.email, 'akash@company.com');

  const tampered = `${token.slice(0, -4)}xxxx`;
  assert.equal(verifySessionToken(tampered), null);
});
