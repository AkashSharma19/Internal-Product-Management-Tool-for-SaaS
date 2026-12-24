import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toDisplayTaskId,
  resolveTaskIdParam,
  toTabUrlSlug,
  getUrlParamForTab,
  resolveValidTabParam
} from '../src/constants/tabs.js';
import {
  getStakeholderTabsFromSettings,
  resolveLegacyTaskId,
  getProductSourceLabel
} from '../api/lib/stakeholderHelpers.js';

const sampleTabs = [
  { id: 'tarun-meetings', label: 'Stakeholder 1' },
  { id: 'admin', label: 'Client Syncs' },
  { id: 'meetings', label: 'Learner Calls' },
  { id: 'stakeholder-17980001', label: 'Partner Reviews' }
];

test('toDisplayTaskId and resolveTaskIdParam mask and restore legacy prefixes', () => {
  assert.equal(toDisplayTaskId('prod-tarun-1793000233521'), 'prod-sh1-1793000233521');
  assert.equal(toDisplayTaskId('prod-call-123'), 'prod-sh2-123');
  assert.equal(toDisplayTaskId('prod-ama-456'), 'prod-sh3-456');
  assert.equal(toDisplayTaskId('prod-sh-789'), 'prod-sh-789');

  assert.equal(resolveTaskIdParam('prod-sh1-1793000233521'), 'prod-tarun-1793000233521');
  assert.equal(resolveTaskIdParam('prod-tarun-1793000233521'), 'prod-tarun-1793000233521');
  assert.equal(resolveTaskIdParam('prod-sh2-123'), 'prod-call-123');
  assert.equal(resolveTaskIdParam('prod-sh3-456'), 'prod-ama-456');

  assert.equal(resolveLegacyTaskId('prod-sh1-999'), 'prod-tarun-999');
  assert.equal(resolveLegacyTaskId('prod-tarun-999'), 'prod-tarun-999');
});

test('getUrlParamForTab and resolveValidTabParam support both slugs and legacy URLs', () => {
  assert.equal(toTabUrlSlug('Stakeholder 1'), 'stakeholder-1');
  assert.equal(getUrlParamForTab('tarun-meetings', sampleTabs), 'stakeholder-1');
  assert.equal(getUrlParamForTab('admin', sampleTabs), 'client-syncs');
  assert.equal(getUrlParamForTab('stakeholder-17980001', sampleTabs), 'partner-reviews');

  // New slug URLs resolve to internal IDs
  assert.equal(resolveValidTabParam('stakeholder-1', sampleTabs), 'tarun-meetings');
  assert.equal(resolveValidTabParam('client-syncs', sampleTabs), 'admin');
  assert.equal(resolveValidTabParam('partner-reviews', sampleTabs), 'stakeholder-17980001');

  // Already-shared legacy URLs still resolve
  assert.equal(resolveValidTabParam('tarun-meetings', sampleTabs), 'tarun-meetings');
  assert.equal(resolveValidTabParam('tarun-sir-meetings', sampleTabs), 'tarun-meetings');
  assert.equal(resolveValidTabParam('admin-calls', sampleTabs), 'admin');
  assert.equal(resolveValidTabParam('ama-meetings', sampleTabs), 'meetings');

  // Static non-stakeholder tabs resolve
  assert.equal(resolveValidTabParam('analytics', sampleTabs), 'analytics');
  assert.equal(resolveValidTabParam('unknown-nonexistent-tab', sampleTabs), null);
});

test('getStakeholderTabsFromSettings and getProductSourceLabel resolve configured labels', () => {
  const { labelMap } = getStakeholderTabsFromSettings({
    key: 'stakeholderTabs',
    value: JSON.stringify([
      { id: 'tarun-meetings', label: 'Exec Reviews', order: 0 },
      { id: 'stakeholder-42', label: 'Faculty Sync', order: 3 }
    ])
  });

  assert.equal(labelMap['tarun-meetings'], 'Exec Reviews');
  assert.equal(labelMap['admin'], 'Stakeholder 2');
  assert.equal(labelMap['stakeholder-42'], 'Faculty Sync');

  assert.equal(getProductSourceLabel({ id: 'prod-tarun-1' }, labelMap), 'Exec Reviews');
  assert.equal(getProductSourceLabel({ id: 'prod-call-1' }, labelMap), 'Stakeholder 2');
  assert.equal(
    getProductSourceLabel({ id: 'prod-sh-1', notes: 'Stakeholder Meeting ID: sh-1 | Tab: stakeholder-42' }, labelMap),
    'Faculty Sync'
  );
});
