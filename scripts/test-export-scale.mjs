// Export at realistic scale: thousands of learners/completions (bulk SQL), then
// the real export route, Tracking and Analytics code. Verifies no truncation,
// no duplicates, escaping/UTF-8, date-boundary filters, and exact
// reconciliation between export, Tracking and Analytics. Local only.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, dirname } from 'node:path'
import vm from 'node:vm'
import ts from 'typescript'
import { createClient } from '@supabase/supabase-js'

const LEARNERS = Number(process.env.SCALE_LEARNERS || 5000)
const settings = JSON.parse(execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(settings.API_URL).hostname), 'Local Supabase only')
const DB = settings.DB_URL
const psql = sql => execFileSync('psql', [DB, '-XAtq', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const options = { auth: { persistSession: false, autoRefreshToken: false } }
const service = createClient(settings.API_URL, settings.SERVICE_ROLE_KEY, options)
let currentClient
const nativeRequire = createRequire(import.meta.url)
const cache = new Map()
function load(path) {
  path = resolve(path)
  if (cache.has(path)) return cache.get(path)
  const exports = {}
  cache.set(path, exports)
  const localRequire = name => {
    if (name === 'server-only') return {}
    if (name === '@/lib/supabase/server') return { createServerClient: async () => currentClient }
    if (name === '@/lib/supabase/admin') return { createAdminClient: () => service }
    if (name === 'next/cache') return { revalidatePath() {} }
    if (name.startsWith('@/')) return load(resolve('src', name.slice(2)) + '.ts')
    if (name.startsWith('.')) return load(resolve(dirname(path), name) + '.ts')
    return nativeRequire(name)
  }
  vm.runInNewContext(ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, require: localRequire, process, console: { ...console, error() {} }, URL, Date, Map, Set, Intl, JSON, Request, Response, Buffer }, { filename: path })
  return exports
}
const exportRoute = load('src/app/api/reports/completions/route.ts')
const tracking = load('src/lib/actions/tracking.actions.ts')
const analytics = load('src/lib/actions/analytics.actions.ts')
const filters = load('src/lib/reporting/filters.ts')
const { parseCsv } = load('src/lib/reporting/csv.ts')

const run = crypto.randomUUID().replace(/-/g, '').slice(0, 10)
const password = 'ScaleExport9!'
let superId
const tag = `scale-${run}`

try {
  const created = await service.auth.admin.createUser({ email: `super-${tag}@scale.invalid`, password, email_confirm: true, user_metadata: { full_name: 'Scale Super' } })
  assert.equal(created.error, null)
  superId = created.data.user.id
  psql(`UPDATE public.users SET role = 'super_admin' WHERE id = '${superId}';`)

  const started = Date.now()
  psql(`
    -- Curriculum: one Track, five Modules, one session each taught by the Super Admin.
    INSERT INTO public.modules (id, title, is_published) VALUES ('${'aaaaaaaa-' + run.slice(0, 4)}-4000-8000-${run.slice(0, 10).padEnd(12, '0')}', 'Scale Track ${tag}', true);
    INSERT INTO public.modules (id, parent_id, title, module_code, module_order, is_published)
    SELECT md5('${tag}-m' || g)::uuid, '${'aaaaaaaa-' + run.slice(0, 4)}-4000-8000-${run.slice(0, 10).padEnd(12, '0')}', 'Module ' || g || ' ${tag}', 'SC' || g, g, true
    FROM generate_series(1, 5) g;
    INSERT INTO public.curriculum_sessions (id, module_id, title, starts_at, ends_at, status, created_by)
    SELECT md5('${tag}-s' || g)::uuid, md5('${tag}-m' || g)::uuid, 'Session ' || g, timestamptz '2026-02-01 10:00+00' + (g || ' days')::interval,
      timestamptz '2026-02-01 12:00+00' + (g || ' days')::interval, 'completed', '${superId}'
    FROM generate_series(1, 5) g;
    INSERT INTO public.session_teachers (session_id, admin_id, assigned_by)
    SELECT md5('${tag}-s' || g)::uuid, '${superId}', '${superId}' FROM generate_series(1, 5) g;
    -- Learners with awkward names (UTF-8, commas, quotes, newlines, formulas).
    INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data)
    SELECT md5('${tag}-l' || g)::uuid, 'l' || g || '-${tag}@scale.invalid', now(), jsonb_build_object('full_name',
      CASE g % 5 WHEN 0 THEN 'Zoë Ñúñez, "Jr" ' || g WHEN 1 THEN '=HYPERLINK("x") ' || g WHEN 2 THEN E'Line\\nBreak ' || g WHEN 3 THEN '学习者 ' || g ELSE 'Learner ' || g END)
    FROM generate_series(1, ${LEARNERS}) g;
    -- Completions: each learner completes Modules where (g + m) % 3 <> 0, spread over 2025-2026.
    INSERT INTO public.learner_progress (learner_id, module_id, status, started_at, completed_at, source_session_id, completion_method)
    SELECT md5('${tag}-l' || g)::uuid, md5('${tag}-m' || m)::uuid, 'completed',
      timestamptz '2025-01-01 00:00+00' + ((g * 7 + m * 13) % 600 || ' days')::interval,
      timestamptz '2025-01-01 00:00+00' + ((g * 7 + m * 13) % 600 || ' days')::interval + interval '1 hour',
      md5('${tag}-s' || m)::uuid, 'qr_attendance'
    FROM generate_series(1, ${LEARNERS}) g, generate_series(1, 5) m WHERE (g + m) % 3 <> 0;
    INSERT INTO public.session_attendances (session_id, learner_id, scanned_at, attendance_method, completion_granted_at, created_at)
    SELECT source_session_id, learner_id, completed_at, 'qr', completed_at, completed_at FROM public.learner_progress
    WHERE learner_id IN (SELECT md5('${tag}-l' || g)::uuid FROM generate_series(1, ${LEARNERS}) g);
    -- Exact date-boundary rows (learner 1, Module 3 is not otherwise completed: (1+3)%3<>0 is true, so use Module 2).
    UPDATE public.learner_progress SET completed_at = '2026-03-31 23:59:59.999+00', started_at = '2026-03-01 00:00+00'
      WHERE learner_id = md5('${tag}-l1')::uuid AND module_id = md5('${tag}-m1')::uuid;
    UPDATE public.learner_progress SET completed_at = '2026-04-01 00:00:00+00', started_at = '2026-03-01 00:00+00'
      WHERE learner_id = md5('${tag}-l1')::uuid AND module_id = md5('${tag}-m3')::uuid;
    UPDATE public.learner_progress SET completed_at = '2026-04-30 23:59:59+00', started_at = '2026-03-01 00:00+00'
      WHERE learner_id = md5('${tag}-l1')::uuid AND module_id = md5('${tag}-m4')::uuid;
    UPDATE public.learner_progress SET completed_at = '2026-05-01 00:00:00+00', started_at = '2026-03-01 00:00+00'
      WHERE learner_id = md5('${tag}-l2')::uuid AND module_id = md5('${tag}-m2')::uuid;
    -- A legacy progress row on the Track itself must never be exported or counted.
    INSERT INTO public.learner_progress (learner_id, module_id, status, started_at, completed_at, completion_method)
    VALUES (md5('${tag}-l5')::uuid, '${'aaaaaaaa-' + run.slice(0, 4)}-4000-8000-${run.slice(0, 10).padEnd(12, '0')}', 'completed', now(), now(), 'migration');
  `)
  const expected = Number(psql(`SELECT count(*) FROM public.learner_progress p JOIN public.modules m ON m.id = p.module_id
    WHERE m.parent_id IS NOT NULL AND p.status = 'completed' AND m.title LIKE '%${tag}'`).trim())
  console.log(`  seeded ${LEARNERS} learners, ${expected} Module completions in ${((Date.now() - started) / 1000).toFixed(1)}s`)

  currentClient = createClient(settings.API_URL, settings.ANON_KEY, options)
  assert.equal((await currentClient.auth.signInWithPassword({ email: `super-${tag}@scale.invalid`, password })).error, null)

  const track = psql(`SELECT id FROM public.modules WHERE title = 'Scale Track ${tag}'`).trim()
  const heapBefore = process.memoryUsage().heapUsed
  const t0 = performance.now()
  const response = await exportRoute.GET(new Request(`http://localhost/api/reports/completions?format=csv&track=${track}`))
  const text = await response.text()
  const elapsed = performance.now() - t0
  const heapDelta = (process.memoryUsage().heapUsed - heapBefore) / 1024 / 1024
  assert.equal(response.status, 200)
  const table = parseCsv(text)
  const header = table[0]
  const rows = table.slice(1).map(cells => Object.fromEntries(header.map((column, index) => [column, cells[index]])))
  assert.equal(rows.length, expected, `export has every completion (no ${1000}-row truncation)`)
  const keys = new Set(rows.map(row => `${row.learner_email}|${row.module_code}`))
  assert.equal(keys.size, rows.length, 'no duplicate learner/Module rows')
  assert.ok(rows.every(row => row.track === `Scale Track ${tag}` && row.teachers === 'Scale Super' && row.completion_method === 'qr_attendance'))
  assert.ok(rows.some(row => row.learner_name.startsWith('Zoë Ñúñez, "Jr"')), 'UTF-8, commas and quotes round-trip')
  assert.ok(rows.some(row => row.learner_name.startsWith('学习者')), 'CJK round-trips')
  assert.ok(rows.some(row => row.learner_name.startsWith('Line\nBreak')), 'embedded newlines round-trip')
  assert.ok(rows.filter(row => row.learner_name.includes('HYPERLINK')).every(row => row.learner_name.startsWith("'=")), 'formulas are neutralised')
  console.log(`  ✓ CSV: ${rows.length} rows, ${(text.length / 1024 / 1024).toFixed(1)} MiB in ${elapsed.toFixed(0)} ms, heap +${heapDelta.toFixed(0)} MiB; no truncation or duplicates; escaping intact`)

  const json = JSON.parse(await (await exportRoute.GET(new Request(`http://localhost/api/reports/completions?format=json&track=${track}`))).text())
  assert.equal(json.rows.length, expected, 'JSON matches CSV')

  const april = JSON.parse(await (await exportRoute.GET(new Request(`http://localhost/api/reports/completions?format=json&track=${track}&from=2026-04-01&to=2026-04-30`))).text())
  const aprilStamps = new Set(april.rows.map(row => row.completed_at))
  const outside = [...aprilStamps].filter(stamp => !(stamp >= '2026-04-01T00:00:00' && stamp < '2026-05-01T00:00:00'))
  if (outside.length) console.log('  outside:', outside.slice(0, 5), 'count', april.rows.length)
  assert.equal(outside.length, 0, 'only April rows')
  assert.ok(april.rows.some(row => row.completed_at.startsWith('2026-04-01T00:00:00')), 'from-day start included')
  assert.ok(april.rows.some(row => row.completed_at.startsWith('2026-04-30T23:59:59')), 'to-day end included')
  assert.ok(!april.rows.some(row => row.completed_at.startsWith('2026-03-31T23:59:59') || row.completed_at.startsWith('2026-05-01T00:00:00')), 'neighbouring instants excluded')
  console.log('  ✓ date filters: inclusive day boundaries, neighbours excluded')

  for (const year of [2025, 2026]) {
    const exported = JSON.parse(await (await exportRoute.GET(new Request(`http://localhost/api/reports/completions?format=json&track=${track}&year=${year}`))).text()).rows.length
    const report = await tracking.getTrackingReport(filters.parseReportFilters({ year: String(year), track }))
    assert.equal(report.success, true)
    assert.equal(report.data.annualCompletions.count, exported, `Tracking ${year} completions reconcile with export`)
    const moduleTotal = report.data.modules.reduce((sum, module) => sum + module.uniqueCompleted, 0)
    assert.equal(moduleTotal, exported, `Module performance ${year} reconciles`)
    console.log(`  ✓ ${year}: export ${exported} = Tracking annual ${report.data.annualCompletions.count} = sum of Module completions ${moduleTotal}`)
  }
  const summary = await analytics.getAdminAnalytics()
  const trackRow = summary.data.completionByTrack.find(row => row.trackTitle === `Scale Track ${tag}`)
  assert.equal(trackRow.completions, expected, 'Analytics completion-by-Track reconciles with export')
  assert.equal(trackRow.learnersCompleted, LEARNERS, 'every learner completed at least one Module')
  console.log(`  ✓ Analytics: Track completions ${trackRow.completions} = export ${expected}`)
  console.log('PASS: export at scale is complete, deduplicated, correctly escaped and reconciles with Tracking and Analytics.')
} finally {
  psql(`
    DELETE FROM public.activity_logs WHERE user_id = ${superId ? `'${superId}'` : 'NULL'} OR user_id IN (SELECT md5('${tag}-l' || g)::uuid FROM generate_series(1, ${LEARNERS}) g);
    DELETE FROM public.learner_progress WHERE learner_id IN (SELECT md5('${tag}-l' || g)::uuid FROM generate_series(1, ${LEARNERS}) g);
    DELETE FROM public.curriculum_sessions WHERE id IN (SELECT md5('${tag}-s' || g)::uuid FROM generate_series(1, 5) g);
    DELETE FROM public.modules WHERE title LIKE '%${tag}' AND parent_id IS NOT NULL;
    DELETE FROM public.modules WHERE title = 'Scale Track ${tag}';
    DELETE FROM auth.users WHERE id IN (SELECT md5('${tag}-l' || g)::uuid FROM generate_series(1, ${LEARNERS}) g);
  `)
  if (superId) {
    psql(`UPDATE public.users SET role = 'user' WHERE id = '${superId}';`)
    await service.auth.admin.deleteUser(superId)
  }
  console.log('Scale fixtures removed.')
}
