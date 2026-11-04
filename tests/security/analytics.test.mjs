import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import vm from 'node:vm'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
function compile(path, dependencies = {}) {
  const exports = {}
  const output = ts.transpileModule(read(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(output, {
    exports, Date, Map, Set, Intl,
    require: name => dependencies[name],
  })
  return exports
}

const hierarchy = compile('src/lib/curriculum/hierarchy.ts')
const metrics = compile('src/lib/reporting/metrics.ts', { '@/lib/curriculum/hierarchy': hierarchy })
const analytics = compile('src/lib/reporting/analytics.ts', { './metrics': metrics })

const modules = [
  { id: 'track', parent_id: null, title: 'New Believers', is_published: true },
  ...[
    ['one', 'Prayer'], ['two', 'Prayer'], ['three', 'Bible'], ['four', 'Bible'],
    ['five', null], ['six', null],
  ].map(([id, module_group]) => ({ id, parent_id: 'track', title: id, module_group, is_published: true })),
]
const completions = [
  { learner_id: 'a', module_id: 'one', completed_at: '2026-11-02T10:00:00Z' },
  { learner_id: 'a', module_id: 'two', completed_at: '2026-11-03T10:00:00Z' },
  { learner_id: 'a', module_id: 'five', completed_at: '2026-11-02T10:00:00Z' },
  { learner_id: 'a', module_id: 'six', completed_at: '2026-11-04T10:00:00Z' },
  { learner_id: 'b', module_id: 'one', completed_at: '2026-11-03T10:00:00Z' },
  { learner_id: 'c', module_id: 'three', completed_at: '2026-10-25T10:00:00Z' },
  { learner_id: 'c', module_id: 'four', completed_at: '2026-11-03T10:00:00Z' },
]
const sessions = [
  { id: 's1', module_id: 'one', starts_at: '2026-11-02T09:00:00Z', status: 'completed', teacher_ids: ['t1', 't2'] },
  { id: 's2', module_id: 'three', starts_at: '2026-11-03T09:00:00Z', status: 'completed', teacher_ids: ['t1'] },
  { id: 's0', module_id: 'one', starts_at: '2026-10-02T09:00:00Z', status: 'completed', teacher_ids: ['t2'] },
]
const attendances = [
  { session_id: 's1', learner_id: 'a' }, { session_id: 's1', learner_id: 'b' },
  { session_id: 's2', learner_id: 'c' }, { session_id: 's0', learner_id: 'a' },
]

test('period analytics counts two named Modules and direct lessons separately', () => {
  const data = analytics.buildPeriodAnalytics({
    selection: { period: 'month', year: 2026, month: 11 },
    now: new Date('2026-11-04T12:00:00Z'), timeZone: 'UTC',
    members: [
      { id: 'a', created_at: '2026-11-02T08:00:00Z' },
      { id: 'b', created_at: '2026-11-03T08:00:00Z' },
      { id: 'c', created_at: '2026-10-10T08:00:00Z' },
    ], modules, sessions, attendances, completions,
    names: new Map([['t1', 'Teacher One'], ['t2', 'Teacher Two']]),
  })

  assert.deepEqual(JSON.parse(JSON.stringify(data.current)), { sessions: 2, checkins: 3, modules: 3, lessons: 6 })
  assert.deepEqual(JSON.parse(JSON.stringify(data.previous)), { sessions: 1, checkins: 1, modules: 0, lessons: 0 })
  assert.deepEqual(JSON.parse(JSON.stringify(data.signup)), { signedUp: 2, lessonLearners: 2, moduleLearners: 1 })
  const rows = Object.fromEntries(data.moduleRows.map(row => [row.module, row]))
  assert.equal(rows.Prayer.teachers.length, 2)
  assert.equal(rows.Bible.teachers.length, 1)
  assert.equal(rows['Track lessons'].completions, 1)
  assert.equal(data.trend.length, 4)
  assert.equal(data.trend.reduce((sum, point) => sum + point.checkins, 0), data.current.checkins)
  assert.equal(data.trend.reduce((sum, point) => sum + point.modules, 0), data.current.modules)
})

test('last seven days and calendar periods have bounded comparison windows', () => {
  const now = new Date('2026-11-04T12:00:00Z')
  const week = analytics.analyticsWindow({ period: '7d', year: 2026, month: 11 }, now, 'UTC')
  assert.equal(week.from, '2026-10-28T12:00:00.000Z')
  assert.equal(week.previousFrom, '2026-10-21T12:00:00.000Z')
  const month = analytics.analyticsWindow({ period: 'month', year: 2026, month: 11 }, now, 'UTC')
  assert.equal(month.previousTo, '2026-10-04T12:00:00.000Z')
  const year = analytics.analyticsWindow({ period: 'year', year: 2026, month: 11 }, now, 'UTC')
  assert.equal(year.from, '2026-01-01T00:00:00.000Z')
  assert.ok(new Date(year.previousTo) < new Date('2026-01-01T00:00:00Z'))
  const historical = analytics.analyticsWindow({ period: 'month', year: 2026, month: 9 }, now, 'UTC')
  assert.equal(historical.to, '2026-10-01T00:00:00.000Z')
  assert.equal(historical.previousTo, '2026-09-01T00:00:00.000Z')
})

test('chart buckets follow the selected view and sum to its totals', () => {
  const now = new Date('2026-11-04T12:00:00Z')
  const base = { now, timeZone: 'UTC', members: [], modules, sessions, attendances, completions, names: new Map() }
  for (const [selection, bucketCount] of [
    [{ period: 'year', year: 2026, month: 11 }, 11],
    [{ period: '7d', year: 2026, month: 11 }, 7],
    [{ period: 'month', year: 2026, month: 9 }, 30],
  ]) {
    const data = analytics.buildPeriodAnalytics({ ...base, selection })
    assert.equal(data.trend.length, bucketCount)
    for (const measure of ['sessions', 'checkins', 'modules', 'lessons']) {
      assert.equal(data.trend.reduce((sum, point) => sum + point[measure], 0), data.current[measure])
    }
  }
})
