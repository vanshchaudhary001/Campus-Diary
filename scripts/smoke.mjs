/**
 * Live smoke check against a running CampusPilot server.
 *
 *   node scripts/smoke.mjs [baseUrl]
 *
 * Exercises the real HTTP surface the browser uses: health → fixture extraction →
 * review-confirm → duplicate protection → planner preview → apply. Exits non-zero
 * on the first failed assertion, so it is safe to use as a pre-demo check.
 */
const BASE = process.argv[2] || 'http://127.0.0.1:4000';

let checks = 0;
let demoToken = '';

function ok(condition, label, detail) {
  checks++;
  if (!condition) {
    console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
    process.exit(1);
  }
  console.log(`ok    ${label}`);
}

async function call(path, options) {
  const response = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(demoToken ? { Authorization: `Bearer ${demoToken}` } : {}),
    },
    ...options,
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

console.log(`Smoke-checking ${BASE}\n`);

const health = await call('/api/health');
ok(health.status === 200, 'health responds 200', `got ${health.status}`);
ok(health.body?.database === 'connected', 'database is connected');
ok(['covexcode', 'gemini', 'fixture'].includes(health.body?.ai?.provider), 'AI provider reported');
ok(
  !JSON.stringify(health.body).toLowerCase().includes('key='),
  'health leaks no credentials'
);
console.log(
  `      AI mode=${health.body.ai.mode} liveConfigured=${health.body.ai.liveConfigured}\n`
);

const demo = await call('/api/v1/auth/demo', { method: 'POST' });
ok(demo.status === 200 && Boolean(demo.body?.token), 'isolated demo session is available');
demoToken = demo.body.token;

const samples = await call('/api/v1/notices/samples');
ok(samples.status === 200 && Array.isArray(samples.body.data), 'sample notices available');
const caseA = samples.body.data.find((s) => s.id === 'case-a-dsa-ieee');
ok(Boolean(caseA), 'Case A sample is present');

const before = await call('/api/v1/tasks');
const tasksBefore = before.body.data.length;
const dsaBefore = before.body.data.filter((t) => t.title.includes('Assignment 5')).length;

const extract = await call('/api/v1/notices/extract', {
  method: 'POST',
  body: JSON.stringify({ text: caseA.text, mode: 'fixture', referenceTimezone: 'Asia/Kolkata' }),
});
ok(extract.status === 200, 'fixture extraction succeeds', JSON.stringify(extract.body?.error));
ok(extract.body.data.provider === 'fixture', 'extraction is labelled as a fixture, not AI');
ok(extract.body.data.model === null, 'fixture result carries no fake model name');
ok(extract.body.data.items.length === 2, 'two obligations extracted', `got ${extract.body.data.items.length}`);

const taskItem = extract.body.data.items.find((i) => i.kind === 'task');
const eventItem = extract.body.data.items.find((i) => i.kind === 'event');
ok(taskItem?.dueAt === '2026-11-30T12:30:00.000Z', 'task deadline is 18:00 IST', taskItem?.dueAt);
ok(taskItem?.estimatedMinutes === 90, 'task estimate is 90 minutes');
ok(eventItem?.location === 'Room B-204', 'event location preserved');

const afterExtract = await call('/api/v1/tasks');
ok(
  afterExtract.body.data.length === tasksBefore,
  'extraction alone writes no tasks (review gate holds)'
);

const noticeId = extract.body.data.noticeId;
const confirm = await call(`/api/v1/notices/${noticeId}/confirm`, {
  method: 'POST',
  body: JSON.stringify({ items: extract.body.data.items }),
});
ok(
  confirm.status === 201 || confirm.body?.data?.alreadyConfirmed === true,
  'confirmation accepted',
  JSON.stringify(confirm.body?.error)
);
ok(confirm.body.data.savedTasksCount === 1, 'exactly one task saved');
ok(confirm.body.data.savedEventsCount === 1, 'exactly one event saved');

const confirmAgain = await call(`/api/v1/notices/${noticeId}/confirm`, {
  method: 'POST',
  body: JSON.stringify({ items: extract.body.data.items }),
});
ok(confirmAgain.body?.data?.alreadyConfirmed === true, 'repeat confirmation is idempotent');

const tasksAfter = await call('/api/v1/tasks');
const dsa = tasksAfter.body.data.filter((t) => t.title.includes('Assignment 5'));
ok(dsa.length === dsaBefore + 1, 'no duplicate task was created', `found ${dsa.length}, expected ${dsaBefore + 1}`);

const preview = await call('/api/v1/plans/preview', {
  method: 'POST',
  body: JSON.stringify({ horizonDays: 7 }),
});
ok(preview.status === 200, 'planner preview succeeds', JSON.stringify(preview.body?.error));
const plan = preview.body.data;
ok(typeof plan.inputRevision === 'string' && plan.inputRevision.length >= 8, 'plan carries a revision');
ok(
  plan.totalRemainingMinutes ===
    plan.totalPreservedMinutes + plan.totalScheduledMinutes + plan.totalUnscheduledMinutes,
  'conservation holds: remaining = preserved + scheduled + unscheduled'
);
ok(Array.isArray(plan.conflicts), 'plan reports conflicts');

const apply = await call('/api/v1/plans/apply', {
  method: 'POST',
  body: JSON.stringify({ planId: plan.id, inputRevision: plan.inputRevision }),
});
ok(apply.status === 200 && apply.body.data.success, 'plan applies', JSON.stringify(apply.body?.error));

const current = await call('/api/v1/plans/current');
ok(Array.isArray(current.body.data?.sessions), 'applied plan is readable');

const dashboard = await call('/api/v1/dashboard');
ok(dashboard.status === 200, 'dashboard responds');

// Copilot may send private workspace context to a configured external AI
// provider. This local smoke script deliberately never triggers that call.

const analytics = await call('/api/v1/analytics');
ok(analytics.status === 200, 'analytics responds');

const exportIcs = await fetch(`${BASE}/api/v1/events/export.ics`, {
  headers: { Authorization: `Bearer ${demoToken}` },
});
ok(exportIcs.status === 200, 'iCalendar export responds');
const icsBody = await exportIcs.text();
ok(icsBody.includes('BEGIN:VCALENDAR'), 'iCalendar export is a valid VCALENDAR');

console.log(`\n${checks} checks passed against the running server.`);
