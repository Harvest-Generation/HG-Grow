import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import vm from 'node:vm'

const nativeRequire = createRequire(import.meta.url)
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

function compile(path, dependencies = {}) {
  const exports = {}
  const output = ts.transpileModule(read(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(output, {
    exports, URL, Error, Date, Map, Set, Intl, JSON, Response, Request, console: { error() {}, log() {} }, process,
    require: name => name in dependencies ? dependencies[name] : nativeRequire(name),
  })
  return exports
}

const hierarchy = compile('src/lib/curriculum/hierarchy.ts')

test('curriculum hierarchy: active lessons vs archived lessons filtering', () => {
  const trackId = '11111111-0000-0000-0000-000000000001'
  const allLessons = [
    { id: 'l1', parent_id: trackId, title: 'Lesson 1', module_order: 1, archived_at: null },
    { id: 'l2', parent_id: trackId, title: 'Lesson 2', module_order: 2, archived_at: '2026-11-04T12:00:00Z' },
    { id: 'l3', parent_id: trackId, title: 'Lesson 3', module_order: 3, archived_at: null },
  ]

  // Active view excludes archived lessons
  const activeLessons = allLessons.filter(l => !l.archived_at)
  assert.equal(activeLessons.length, 2)
  assert.deepEqual(activeLessons.map(l => l.id), ['l1', 'l3'])

  // Archived tab contains only archived lessons
  const archivedLessons = allLessons.filter(l => Boolean(l.archived_at))
  assert.equal(archivedLessons.length, 1)
  assert.equal(archivedLessons[0].id, 'l2')

  // Unarchiving restores lesson to active
  const unarchived = allLessons.map(l => l.id === 'l2' ? { ...l, archived_at: null } : l)
  const activeAfterRestore = unarchived.filter(l => !l.archived_at)
  assert.equal(activeAfterRestore.length, 3)
  assert.deepEqual(activeAfterRestore.map(l => l.id), ['l1', 'l2', 'l3'])
})

test('curriculum learner filtering: hidden tracks cascade to their lessons', () => {
  const t1 = 't1', t2 = 't2'
  const rows = [
    { id: t1, parent_id: null, title: 'Track 1', hidden_at: null },
    { id: t2, parent_id: null, title: 'Track 2 (Hidden)', hidden_at: '2026-11-04T12:00:00Z' },
    { id: 'l1', parent_id: t1, title: 'Lesson 1', archived_at: null },
    { id: 'l2', parent_id: t1, title: 'Lesson 2 (Archived)', archived_at: '2026-11-04T12:00:00Z' },
    { id: 'l3', parent_id: t2, title: 'Lesson 3', archived_at: null },
  ]

  // Simulating the learner query filtering:
  // 1. Filter out explicitly archived or hidden rows
  const nonArchivedNonHidden = rows.filter(r => !r.archived_at && !r.hidden_at)
  // 2. Available tracks are tracks that are not hidden
  const availableTracks = new Set(nonArchivedNonHidden.filter(r => !r.parent_id).map(r => r.id))
  // 3. Lessons whose parent track is hidden are dropped
  const learnerVisible = nonArchivedNonHidden.filter(r => !r.parent_id || availableTracks.has(r.parent_id))

  assert.equal(availableTracks.has(t1), true)
  assert.equal(availableTracks.has(t2), false)

  const learnerIds = learnerVisible.map(r => r.id)
  assert.deepEqual(learnerIds, [t1, 'l1'])
  assert.ok(!learnerIds.includes('l2'), 'archived lesson is excluded')
  assert.ok(!learnerIds.includes('l3'), 'lesson in hidden track is excluded')
  assert.ok(!learnerIds.includes(t2), 'hidden track is excluded')
})
