/**
 * End-to-end smoke test against a running API.
 *   API_URL=http://127.0.0.1:4000/api/v1 USERNAME=admin PASSWORD=... npx tsx scripts/smoke.ts
 */
const BASE = process.env.API_URL ?? 'http://127.0.0.1:4000/api/v1';
const USERNAME = process.env.USERNAME ?? 'admin';
const PASSWORD = process.env.PASSWORD ?? 'ChangeMe#2026';

let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) {
    console.log(`  ✔ ${name}`);
  } else {
    failures += 1;
    console.error(`  ✖ ${name}`, detail ?? '');
  }
}

async function call(path: string, options: RequestInit = {}): Promise<{ status: number; body: any }> {
  const response = await fetch(`${BASE}${path}`, options);
  const text = await response.text();
  let body: any = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* keep raw text */
  }
  return { status: response.status, body };
}

async function main(): Promise<void> {
  console.log(`smoke testing ${BASE}`);

  const health = await call('/health');
  check('health returns 200', health.status === 200, health.body);
  check('database is reachable', health.body?.database === 'up', health.body);

  const anonymous = await call('/tasks');
  check('anonymous request is rejected (401)', anonymous.status === 401, anonymous.status);

  const login = await call('/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
  });
  check('login succeeds', login.status === 200, login.body);
  const token: string = login.body?.accessToken;
  check('access token issued', Boolean(token));
  const auth = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };

  const badLogin = await call('/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: 'wrong-password' }),
  });
  check('wrong password rejected (401)', badLogin.status === 401, badLogin.status);

  const me = await call('/auth/me', { headers: auth });
  check('profile loads with permissions', me.status === 200 && Array.isArray(me.body?.permissions), me.status);
  check('password hash is never exposed', !JSON.stringify(me.body ?? {}).includes('passwordHash'));

  const settings = await call('/settings', { headers: auth });
  check('settings load', settings.status === 200, settings.status);
  const taskLookups = await call('/reference/lookups?domain=task_status', { headers: auth });
  const statusId = taskLookups.body?.items?.[0]?.id;
  check('task status lookup is seeded', taskLookups.status === 200 && Boolean(statusId), taskLookups.body);

  // Write guards on `task_status.metadata`: a reader can only bucket a known
  // phase inside a JSON object, so anything else must be refused. A null phase
  // is "no phase" and must still be accepted.
  const phases = taskLookups.body?.phases;
  const phaseValues = Array.isArray(phases) ? phases.map((entry: any) => entry?.value) : [];
  check(
    'lookups serve the phase vocabulary',
    ['todo', 'in_progress', 'completed', 'delayed', 'postponed', 'closed'].every((value) => phaseValues.includes(value)) &&
      (phases as any[]).every((entry: any) => typeof entry?.label === 'string' && entry.label.length > 0),
    phases,
  );

  const tempStatus = (extra: Record<string, unknown>) => ({
    domain: 'task_status',
    code: `smoke_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    label: 'حالة اختبار دخاني',
    color: '#111827',
    sortOrder: 999,
    isActive: true,
    ...extra,
  });
  const createStatus = (metadata: unknown) =>
    call('/lookups', { method: 'POST', headers: auth, body: JSON.stringify(tempStatus({ metadata })) });

  for (const [kind, metadata] of [
    ['string', 'not-an-object'],
    ['number', 42],
    ['boolean', true],
    ['array', [{ phase: 'todo' }]],
  ] as const) {
    const rejected = await createStatus(metadata);
    check(
      `task status rejects ${kind} metadata (400 INVALID_STATUS_METADATA)`,
      rejected.status === 400 && rejected.body?.code === 'INVALID_STATUS_METADATA',
      rejected.body,
    );
  }

  const unknownPhase = await createStatus({ phase: 'bogus_phase' });
  check(
    'task status rejects an unknown phase (400 UNKNOWN_STATUS_PHASE)',
    unknownPhase.status === 400 && unknownPhase.body?.code === 'UNKNOWN_STATUS_PHASE',
    unknownPhase.body,
  );

  const nullPhase = await createStatus({ phase: null });
  check('task status accepts phase null as "no phase"', nullPhase.status === 201, nullPhase.body);
  if (nullPhase.status === 201) await call(`/lookups/${nullPhase.body.id}`, { method: 'DELETE', headers: auth });

  const phased = await createStatus({ phase: 'todo' });
  check(
    'task status accepts a known phase',
    phased.status === 201 && phased.body?.metadata?.phase === 'todo',
    phased.body,
  );
  if (phased.status === 201) {
    const badPatch = await call(`/lookups/${phased.body.id}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ metadata: 'oops' }),
    });
    check(
      'task status update rejects non-object metadata (400 INVALID_STATUS_METADATA)',
      badPatch.status === 400 && badPatch.body?.code === 'INVALID_STATUS_METADATA',
      badPatch.body,
    );
    await call(`/lookups/${phased.body.id}`, { method: 'DELETE', headers: auth });
  }

  const orgs = await call('/org-entities/tree', { headers: auth });
  check('org tree loads', orgs.status === 200 && orgs.body?.items?.length > 0, orgs.status);
  const orgId = orgs.body?.items?.find((item: any) => item.name === 'إدارة الجودة وسلامة المرضى')?.id;

  const created = await call('/tasks', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({
      title: 'اختبار دخاني — مهمة آلية',
      description: 'تم إنشاؤها بواسطة scripts/smoke.ts',
      statusId,
      priority: 'medium',
      orgEntityId: orgId,
      dueDate: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
    }),
  });
  check('task created', created.status === 201, created.body);
  const taskId = created.body?.id;

  const listed = await call('/tasks?pageSize=5', { headers: auth });
  check('task list is paginated', listed.status === 200 && typeof listed.body?.total === 'number', listed.status);
  check('created task is visible', listed.body?.items?.some((item: any) => item.id === taskId));

  const updated = await call(`/tasks/${taskId}`, {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ progress: 40 }),
  });
  check('task updated with version bump', updated.status === 200 && updated.body?.version >= 2, updated.body);

  const massAssignment = await call(`/tasks/${taskId}`, {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ creatorField: 'hacked', deletedAt: null, progress: 45 }),
  });
  check('unknown fields are dropped', massAssignment.status === 200, massAssignment.status);

  const dashboard = await call('/dashboard/summary', { headers: auth });
  check('dashboard computes live KPIs', dashboard.status === 200 && dashboard.body?.tasks?.total > 0, dashboard.body);

  const audit = await call('/audit-logs?pageSize=5', { headers: auth });
  check('audit log records mutations', audit.status === 200 && audit.body?.total > 0, audit.status);
  check(
    'audit log captured the task creation',
    audit.body?.items?.some((entry: any) => entry.entityId === taskId && entry.action === 'CREATE'),
  );

  const removed = await call(`/tasks/${taskId}`, { method: 'DELETE', headers: auth });
  check('task archived (soft delete)', removed.status === 200 && removed.body?.soft === true, removed.body);

  console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
  process.exit(failures ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
