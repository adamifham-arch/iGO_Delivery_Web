import test from 'node:test';
import assert from 'node:assert/strict';
import { packagesForWorkspace } from '../src/workspacePackages.js';

const own = { id: 'own', partnerId: 'catalogue' };
const other = { id: 'other', partnerId: 'boss-baby' };
const unknown = { id: 'unknown' };
const all = [other, own, unknown];

test('linked admin Partner Workspace only uses rows belonging to the linked partner', () => {
  assert.deepEqual(packagesForWorkspace(all, 'Partner', 'admin', 'catalogue'), [own]);
  assert.deepEqual(packagesForWorkspace(all, 'Partner', 'admin', 'boss-baby'), [other]);
  assert.deepEqual(packagesForWorkspace([own], 'Partner', 'admin', 'catalogue'), [own]);
});

test('linked admin Partner Workspace stays empty until a linked partner is resolved', () => {
  assert.deepEqual(packagesForWorkspace(all, 'Partner', 'admin', undefined), []);
  assert.deepEqual(packagesForWorkspace(all, 'Partner', 'admin', 'missing'), []);
});

test('Admin, Finance and Driver workspaces keep their data and regular partner rows stay unchanged', () => {
  for (const workspace of ['Admin', 'Finance', 'Driver']) {
    assert.equal(packagesForWorkspace(all, workspace, 'admin', 'catalogue'), all);
  }
  const regularPartnerRows = [own];
  assert.equal(packagesForWorkspace(regularPartnerRows, 'Partner', 'partner', undefined), regularPartnerRows);
});
