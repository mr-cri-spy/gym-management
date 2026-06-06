const state = {
  dashboard: null,
  members: [],
  plans: [],
  classes: [],
  payments: [],
  message: ''
};

const api = {
  async get(path) {
    const response = await fetch(`/api/${path}`);
    if (!response.ok) throw new Error(`Failed to load ${path}`);
    return response.json();
  },
  async post(path, body) {
    const response = await fetch(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!response.ok) throw new Error(`Failed to save ${path}`);
    return response.json();
  }
};

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function planOptions() {
  return state.plans
    .map((plan) => `<option value="${escapeHtml(plan.id)}">${escapeHtml(plan.name)} - $${plan.price}/${escapeHtml(plan.billingCycle)}</option>`)
    .join('');
}

function render() {
  const planById = Object.fromEntries(state.plans.map((plan) => [plan.id, plan]));
  const dueMembers = new Set(state.payments.filter((payment) => payment.status === 'Due').map((payment) => payment.memberId));

  document.getElementById('root').innerHTML = `
    <main>
      <section class="hero">
        <div>
          <p class="eyebrow">Full-stack fitness operations</p>
          <h1>GymFlow Management</h1>
          <p class="hero-copy">Manage memberships, plan revenue, classes, attendance, and payment follow-up from one deployment-ready dashboard.</p>
        </div>
        <div class="hero-panel">
          <span>Today's focus</span>
          <strong>${state.dashboard?.duePayments ?? 0} payment follow-ups</strong>
          <small>${state.dashboard?.classFillRate ?? 0}% class fill rate</small>
        </div>
      </section>

      <section class="stats-grid">
        ${statCard('Active members', state.dashboard?.activeMembers ?? '—', '#20c997')}
        ${statCard('Collected revenue', `$${state.dashboard?.revenue ?? 0}`, '#7c5cff')}
        ${statCard('Due payments', state.dashboard?.duePayments ?? '—', '#ff8a4c')}
        ${statCard('Class fill rate', `${state.dashboard?.classFillRate ?? 0}%`, '#2f80ed')}
      </section>

      ${state.message ? `<div class="toast">${escapeHtml(state.message)}</div>` : ''}

      <section class="workspace">
        <form class="panel" id="member-form">
          <h2>Add a member</h2>
          <label>Full name<input name="name" required /></label>
          <label>Email<input name="email" type="email" required /></label>
          <label>Phone<input name="phone" required /></label>
          <label>Plan<select name="planId">${planOptions()}</select></label>
          <button type="submit">Create membership</button>
        </form>

        <section class="panel wide">
          <div class="panel-heading"><h2>Members</h2><span>${state.members.length} total</span></div>
          <div class="table">
            ${state.members.map((member) => memberRow(member, planById, dueMembers)).join('')}
          </div>
        </section>
      </section>

      <section class="cards-row">
        <section class="panel">
          <h2>Upcoming classes</h2>
          ${state.classes.map(classCard).join('')}
        </section>
        <section class="panel">
          <h2>Membership plans</h2>
          ${state.plans.map(planCard).join('')}
        </section>
      </section>
    </main>`;

  document.getElementById('member-form').addEventListener('submit', addMember);
  document.querySelectorAll('[data-check-in]').forEach((button) => {
    button.addEventListener('click', () => checkIn(button.dataset.checkIn));
  });
}

function statCard(label, value, accent) {
  return `<article class="stat-card"><span>${escapeHtml(label)}</span><strong style="color:${accent}">${escapeHtml(value)}</strong></article>`;
}

function memberRow(member, planById, dueMembers) {
  const badgeClass = member.status === 'Active' ? 'badge active' : 'badge';
  return `<div class="row">
    <div><strong>${escapeHtml(member.name)}</strong><small>${escapeHtml(member.email)}</small></div>
    <span>${escapeHtml(planById[member.planId]?.name ?? 'No plan')}</span>
    <span class="${badgeClass}">${escapeHtml(member.status)}</span>
    <span>${escapeHtml(member.lastCheckIn ?? 'No check-in')}</span>
    <button class="ghost" data-check-in="${escapeHtml(member.id)}">Check in</button>
    ${dueMembers.has(member.id) ? '<span class="badge due">Payment due</span>' : ''}
  </div>`;
}

function classCard(session) {
  return `<article class="class-card">
    <div><strong>${escapeHtml(session.title)}</strong><small>${new Date(session.startsAt).toLocaleString()} · Coach ${escapeHtml(session.coach)}</small></div>
    <span>${session.enrolled}/${session.capacity}</span>
  </article>`;
}

function planCard(plan) {
  return `<article class="plan-card">
    <div><strong>${escapeHtml(plan.name)}</strong><small>${escapeHtml(plan.perks.join(' · '))}</small></div>
    <span>$${plan.price}</span>
  </article>`;
}

async function loadData() {
  const [dashboard, members, plans, classes, payments] = await Promise.all([
    api.get('dashboard'),
    api.get('members'),
    api.get('plans'),
    api.get('classes'),
    api.get('payments')
  ]);
  Object.assign(state, { dashboard, members, plans, classes, payments });
  render();
}

async function addMember(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  await api.post('members', {
    name: form.get('name'),
    email: form.get('email'),
    phone: form.get('phone'),
    planId: form.get('planId'),
    status: 'Active'
  });
  state.message = 'Member added successfully.';
  await loadData();
}

async function checkIn(memberId) {
  await api.post('check-ins', { memberId });
  state.message = 'Check-in recorded.';
  await loadData();
}

loadData().catch((error) => {
  state.message = error.message;
  render();
});
