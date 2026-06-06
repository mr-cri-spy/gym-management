import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { JsonStore } from '../server/store.js';

async function runningServer() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gym-management-api-'));
  const app = createApp(new JsonStore(path.join(dir, 'data.json')));
  await new Promise((resolve) => app.listen(0, resolve));
  const { port } = app.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    async close() {
      await new Promise((resolve, reject) => app.close((error) => (error ? reject(error) : resolve())));
      await rm(dir, { recursive: true, force: true });
    }
  };
}

test('health endpoint responds with service status', async () => {
  const server = await runningServer();
  const response = await fetch(`${server.baseUrl}/api/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
  await server.close();
});

test('dashboard returns operating metrics', async () => {
  const server = await runningServer();
  const response = await fetch(`${server.baseUrl}/api/dashboard`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.activeMembers, 2);
  assert.equal(body.duePayments, 1);
  assert.equal(body.revenue, 108);
  await server.close();
});

test('members can be created and checked in', async () => {
  const server = await runningServer();
  const createResponse = await fetch(`${server.baseUrl}/api/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Lena Ortiz',
      email: 'lena@example.com',
      phone: '+1 555 0199',
      planId: 'plan-pro',
      status: 'Active'
    })
  });
  const created = await createResponse.json();
  assert.equal(createResponse.status, 201);
  assert.equal(created.name, 'Lena Ortiz');

  const checkInResponse = await fetch(`${server.baseUrl}/api/check-ins`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memberId: created.id, checkedInAt: '2026-06-06' })
  });
  const checkIn = await checkInResponse.json();
  assert.equal(checkInResponse.status, 201);
  assert.equal(checkIn.member.lastCheckIn, '2026-06-06');
  await server.close();
});
