import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDataFile = path.resolve(__dirname, '../data/gym-data.json');

export const seedData = {
  members: [
    {
      id: 'member-1',
      name: 'Avery Johnson',
      email: 'avery@example.com',
      phone: '+1 555 0101',
      planId: 'plan-pro',
      status: 'Active',
      joinedAt: '2026-01-12',
      lastCheckIn: '2026-06-05'
    },
    {
      id: 'member-2',
      name: 'Mia Chen',
      email: 'mia@example.com',
      phone: '+1 555 0102',
      planId: 'plan-basic',
      status: 'Active',
      joinedAt: '2026-02-08',
      lastCheckIn: '2026-06-03'
    },
    {
      id: 'member-3',
      name: 'Noah Patel',
      email: 'noah@example.com',
      phone: '+1 555 0103',
      planId: 'plan-elite',
      status: 'Paused',
      joinedAt: '2025-11-20',
      lastCheckIn: '2026-05-28'
    }
  ],
  plans: [
    { id: 'plan-basic', name: 'Basic', price: 39, billingCycle: 'Monthly', perks: ['Gym floor', 'Locker access'] },
    { id: 'plan-pro', name: 'Pro', price: 69, billingCycle: 'Monthly', perks: ['Classes', 'Gym floor', 'Locker access'] },
    { id: 'plan-elite', name: 'Elite', price: 119, billingCycle: 'Monthly', perks: ['Personal training', 'Classes', 'Nutrition consult'] }
  ],
  classes: [
    { id: 'class-1', title: 'HIIT Strength', coach: 'Jordan Lee', startsAt: '2026-06-08T07:00:00.000Z', capacity: 18, enrolled: 14 },
    { id: 'class-2', title: 'Yoga Flow', coach: 'Sam Rivera', startsAt: '2026-06-08T17:30:00.000Z', capacity: 22, enrolled: 19 },
    { id: 'class-3', title: 'Spin Burn', coach: 'Taylor Brooks', startsAt: '2026-06-09T12:00:00.000Z', capacity: 16, enrolled: 11 }
  ],
  payments: [
    { id: 'payment-1', memberId: 'member-1', amount: 69, status: 'Paid', paidAt: '2026-06-01' },
    { id: 'payment-2', memberId: 'member-2', amount: 39, status: 'Paid', paidAt: '2026-06-02' },
    { id: 'payment-3', memberId: 'member-3', amount: 119, status: 'Due', paidAt: null }
  ]
};

export class JsonStore {
  constructor(filePath = process.env.DATA_FILE || defaultDataFile) {
    this.filePath = path.resolve(filePath);
  }

  async ensure() {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      await fs.access(this.filePath);
    } catch {
      await this.write(seedData);
    }
  }

  async read() {
    await this.ensure();
    const raw = await fs.readFile(this.filePath, 'utf8');
    return JSON.parse(raw);
  }

  async write(data) {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, JSON.stringify(data, null, 2));
    return data;
  }

  async list(collection) {
    const data = await this.read();
    return data[collection] ?? [];
  }

  async create(collection, record) {
    const data = await this.read();
    const item = { id: randomUUID(), ...record };
    data[collection] = [...(data[collection] ?? []), item];
    await this.write(data);
    return item;
  }

  async update(collection, id, updates) {
    const data = await this.read();
    const items = data[collection] ?? [];
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return null;
    data[collection][index] = { ...items[index], ...updates, id };
    await this.write(data);
    return data[collection][index];
  }

  async remove(collection, id) {
    const data = await this.read();
    const originalLength = (data[collection] ?? []).length;
    data[collection] = (data[collection] ?? []).filter((item) => item.id !== id);
    await this.write(data);
    return data[collection].length < originalLength;
  }
}
