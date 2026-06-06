import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JsonStore } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(payload));
}

function sendEmpty(res, statusCode = 204) {
  res.writeHead(statusCode, { 'Access-Control-Allow-Origin': '*' });
  res.end();
}

function notFound(res, message = 'Not found') {
  sendJson(res, 404, { message });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('Request body is too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function validateMember(payload, partial = false) {
  const required = ['name', 'email', 'phone', 'planId'];
  for (const field of required) {
    if (!partial && !payload[field]) throw new Error(`${field} is required`);
  }
  if (payload.name !== undefined && String(payload.name).trim().length < 2) throw new Error('name must be at least 2 characters');
  if (payload.email !== undefined && !String(payload.email).includes('@')) throw new Error('email must be valid');
  if (payload.phone !== undefined && String(payload.phone).trim().length < 7) throw new Error('phone must be at least 7 characters');
  if (payload.status !== undefined && !['Active', 'Paused', 'Cancelled'].includes(payload.status)) throw new Error('status is invalid');

  return {
    ...(payload.name !== undefined ? { name: String(payload.name).trim() } : {}),
    ...(payload.email !== undefined ? { email: String(payload.email).trim() } : {}),
    ...(payload.phone !== undefined ? { phone: String(payload.phone).trim() } : {}),
    ...(payload.planId !== undefined ? { planId: String(payload.planId).trim() } : {}),
    status: payload.status ?? 'Active',
    ...(payload.joinedAt !== undefined ? { joinedAt: String(payload.joinedAt) } : partial ? {} : { joinedAt: new Date().toISOString().slice(0, 10) }),
    ...(payload.lastCheckIn !== undefined ? { lastCheckIn: payload.lastCheckIn } : {})
  };
}

function dashboardMetrics(data) {
  const totalCapacity = data.classes.reduce((total, session) => total + session.capacity, 0);
  const enrolled = data.classes.reduce((total, session) => total + session.enrolled, 0);
  return {
    activeMembers: data.members.filter((member) => member.status === 'Active').length,
    revenue: data.payments.filter((payment) => payment.status === 'Paid').reduce((total, payment) => total + payment.amount, 0),
    duePayments: data.payments.filter((payment) => payment.status === 'Due').length,
    classFillRate: totalCapacity ? Math.round((enrolled / totalCapacity) * 100) : 0
  };
}

async function handleApi(req, res, store, pathname) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  if (req.method === 'GET' && pathname === '/api/health') return sendJson(res, 200, { status: 'ok', service: 'gym-management' });
  if (req.method === 'GET' && pathname === '/api/dashboard') return sendJson(res, 200, dashboardMetrics(await store.read()));

  const collectionMatch = pathname.match(/^\/api\/(members|plans|classes|payments)$/);
  if (req.method === 'GET' && collectionMatch) return sendJson(res, 200, await store.list(collectionMatch[1]));

  if (req.method === 'POST' && pathname === '/api/members') {
    const created = await store.create('members', validateMember(await readBody(req)));
    return sendJson(res, 201, created);
  }

  const memberMatch = pathname.match(/^\/api\/members\/([^/]+)$/);
  if (memberMatch && req.method === 'PATCH') {
    const updated = await store.update('members', memberMatch[1], validateMember(await readBody(req), true));
    return updated ? sendJson(res, 200, updated) : notFound(res, 'Member not found');
  }
  if (memberMatch && req.method === 'DELETE') {
    const removed = await store.remove('members', memberMatch[1]);
    return removed ? sendEmpty(res) : notFound(res, 'Member not found');
  }

  if (req.method === 'POST' && pathname === '/api/check-ins') {
    const payload = await readBody(req);
    if (!payload.memberId) throw new Error('memberId is required');
    const checkedInAt = payload.checkedInAt ?? new Date().toISOString().slice(0, 10);
    const updated = await store.update('members', String(payload.memberId), { lastCheckIn: checkedInAt, status: 'Active' });
    return updated ? sendJson(res, 201, { id: `${payload.memberId}-${checkedInAt}`, member: updated, checkedInAt }) : notFound(res, 'Member not found');
  }

  return notFound(res);
}

async function serveStatic(req, res, pathname) {
  const baseDir = process.env.NODE_ENV === 'production' ? path.join(rootDir, 'dist') : rootDir;
  const requested = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(baseDir, requested));

  if (!filePath.startsWith(baseDir)) return notFound(res);

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) throw new Error('Not a file');
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] ?? 'application/octet-stream' });
    createReadStream(filePath).pipe(res);
  } catch {
    const fallback = path.join(baseDir, 'index.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    createReadStream(fallback).pipe(res);
  }
}

export function createApp(store = new JsonStore()) {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, store, url.pathname);
      return await serveStatic(req, res, url.pathname);
    } catch (error) {
      const statusCode = ['Invalid JSON body', 'Request body is too large'].includes(error.message) || error.message.includes('required') || error.message.includes('valid')
        ? 400
        : 500;
      if (statusCode === 500) console.error(error);
      return sendJson(res, statusCode, { message: error.message });
    }
  });
}
