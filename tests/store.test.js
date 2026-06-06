import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { JsonStore } from '../server/store.js';

async function temporaryStore() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gym-management-'));
  return { store: new JsonStore(path.join(dir, 'data.json')), dir };
}

test('store seeds default gym data on first read', async () => {
  const { store, dir } = await temporaryStore();
  const data = await store.read();
  assert.equal(data.members.length, 3);
  assert.equal(data.plans.length, 3);
  assert.equal(data.classes.length, 3);
  await rm(dir, { recursive: true, force: true });
});

test('store creates and updates a member', async () => {
  const { store, dir } = await temporaryStore();
  const member = await store.create('members', {
    name: 'Lena Ortiz',
    email: 'lena@example.com',
    phone: '+1 555 0199',
    planId: 'plan-pro',
    status: 'Active',
    joinedAt: '2026-06-06'
  });

  assert.ok(member.id);
  assert.equal(member.name, 'Lena Ortiz');

  const checkedIn = await store.update('members', member.id, { lastCheckIn: '2026-06-06' });
  assert.equal(checkedIn.lastCheckIn, '2026-06-06');
  await rm(dir, { recursive: true, force: true });
});

test('store removes records by id', async () => {
  const { store, dir } = await temporaryStore();
  const member = await store.create('members', {
    name: 'Kai Morgan',
    email: 'kai@example.com',
    phone: '+1 555 0109',
    planId: 'plan-basic',
    status: 'Active',
    joinedAt: '2026-06-06'
  });

  assert.equal(await store.remove('members', member.id), true);
  assert.equal(await store.remove('members', 'missing'), false);
  await rm(dir, { recursive: true, force: true });
});
