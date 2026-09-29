import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import vm from 'node:vm'

const source = readFileSync(new URL('../../src/lib/learner/year-review.ts', import.meta.url), 'utf8')
const exports = {}
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
  { exports, Intl, Date, Map, Set, Number, Math, Object, Array })
const { buildYearReview } = exports
const plain = value => JSON.parse(JSON.stringify(value))

const module = (id, completed_at, extra = {}) => ({
  id, title: `Module ${id}`, module_code: null, trackTitle: 'Foundations', estimated_minutes: 60, completed_at, teachers: ['Sarah Lim'], ...extra,
})

test('year review counts only the chosen year in the app time zone', () => {
  const review = buildYearReview({
    year: 2026, now: new Date('2026-09-28T04:00:00Z'), timeZone: 'Asia/Kuala_Lumpur',
    // 31 Dec 17:00 UTC is already 1 Jan in Kuala Lumpur (UTC+8).
    completed: [module('a', '2025-12-31T17:00:00Z'), module('b', '2026-03-10T02:00:00Z'), module('c', '2025-06-01T00:00:00Z')],
    attendances: [], tracks: [],
  })
  assert.equal(review.modulesCompleted, 2)
  assert.deepEqual(plain(review.months.filter(m => m.modules).map(m => m.month)), [1, 3])
  assert.equal(review.first.id, 'a')
  assert.equal(review.latest.id, 'b')
  assert.equal(review.lastMonth, 9)
})

test('classes count each session once and drive the monthly streak', () => {
  const review = buildYearReview({
    year: 2026, now: new Date('2026-12-01T00:00:00Z'), timeZone: 'UTC',
    completed: [module('a', '2026-04-05T10:00:00Z')],
    attendances: [
      { sessionId: 's1', at: '2026-02-01T10:00:00Z' }, { sessionId: 's1', at: '2026-02-01T10:05:00Z' },
      { sessionId: 's2', at: '2026-03-01T10:00:00Z' }, { sessionId: 's3', at: '2026-06-01T10:00:00Z' },
      { sessionId: 's4', at: '2025-03-01T10:00:00Z' },
    ],
    tracks: [],
  })
  assert.equal(review.classesAttended, 3)
  assert.equal(review.activeMonths, 4) // Feb, Mar, Apr (completion), Jun
  assert.equal(review.longestStreak, 3) // Feb-Apr
})

test('teaching minutes, teachers and finished tracks come from real data only', () => {
  const review = buildYearReview({
    year: 2026, now: new Date('2026-09-01T00:00:00Z'), timeZone: 'UTC',
    completed: [
      module('a', '2026-01-05T00:00:00Z', { teachers: ['Sarah Lim', 'John Tan'] }),
      module('b', '2026-02-05T00:00:00Z', { estimated_minutes: null, teachers: ['Sarah Lim', 'Sarah Lim'] }),
    ],
    attendances: [],
    tracks: [{ trackId: 't1', title: 'Foundations', completed: 3, total: 3, percent: 100 },
      { trackId: 't2', title: 'Discipleship', completed: 1, total: 2, percent: 50 },
      { trackId: 't3', title: 'Empty', completed: 0, total: 0, percent: 0 }],
  })
  assert.equal(review.minutesOfTeaching, 60)
  assert.deepEqual(plain(review.teachers), [{ name: 'Sarah Lim', modules: 2 }, { name: 'John Tan', modules: 1 }])
  assert.deepEqual(plain(review.tracksFinished), ['Foundations'])
})

test('an empty year has no invented figures', () => {
  const review = buildYearReview({ year: 2026, now: new Date('2026-05-01T00:00:00Z'), timeZone: 'UTC', completed: [], attendances: [], tracks: [] })
  assert.equal(review.modulesCompleted, 0)
  assert.equal(review.minutesOfTeaching, null)
  assert.equal(review.first, null)
  assert.equal(review.longestStreak, 0)
})
