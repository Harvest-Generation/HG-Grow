# Phase 2: Curriculum Sessions and QR attendance

```text
Curriculum Track → Module → Curriculum Session → session teachers (Admins)
  → learner scans session QR → attendance → module completed → study notes unlocked
```

Teaching relationships are **session-scoped**. The new workflow never reads `teacher_assignments` or `learner_progress.teacher_id`. Phase 1 authorization is reused unchanged: `requireActiveUser/requireAdmin/requirePermission/requireModuleTeachingPermission`, `is_super_admin()`, `has_admin_permission()`, `can_teach_module()`.

## Migrations

- `20260927150000_phase2_session_activity_events.sql`: new `activity_event` values (separate file because new enum values cannot be used in the transaction that adds them).
- `20260927150100_phase2_curriculum_sessions.sql`: one transaction, forward-only.
- `20260927160000_phase2_checkin_fixes.sql`: check-in time rules, first-completion-wins for manual completion, and the session attendee picker (see "Check-in rules").

`events` was **physically renamed** to `curriculum_sessions` and `event_attendances` to `session_attendances`, so there is no second session table. Rows, IDs, FKs and indexes are preserved. Columns were renamed `name→title`, `start_date→starts_at`, `end_date→ends_at` and `teacher_id→legacy_teacher_id` (deprecated, read by nothing). The migration adds `status` (`scheduled|active|completed|cancelled`) and `updated_at`.

Legacy backfill:
- A missing start time uses `created_at`.
- A missing or non-positive window is set to start + 2h.
- Sessions that have already ended become `completed`.
- Each legacy host (`teacher_id`, falling back to `created_by`) becomes a `session_teachers` row. This happens before validation starts, so history is kept even for hosts without a grant.
- Legacy attendance gets `attendance_method = 'legacy'`.
- Existing completions get `completion_method = 'migration'`.

This was verified by applying the migration to a Phase 1 database holding legacy events, attendance and progress.

Rollback assumptions: the migration is forward-only, like Phase 1. The old application cannot run against the renamed tables. Legacy `/enroll?eventId=` links deliberately stop enrolling.

## Tables

| Table | Notes |
| --- | --- |
| `curriculum_sessions` | `UNIQUE(id, module_id)`, `ends_at > starts_at`, module immutable (trigger). Indexed on module, starts_at, status, created_by. |
| `session_teachers` | `UNIQUE(session_id, admin_id)`. A trigger requires an active Admin with a teaching grant for the module, or an active Super Admin; it locks the user and grant rows. `admin_id` does not cascade, so teaching history survives. |
| `session_qr_tokens` | SHA-256 `token_hash` (32 bytes, unique), `valid_from`, `expires_at`, `revoked_at`. No raw token column. Hash is not selectable by `authenticated` or `service_role`. |
| `session_attendances` | `UNIQUE(session_id, learner_id)`, `attendance_method ∈ qr, manual, import, override, legacy`. `scanned_at` is the learner's first QR check-in time (null for a manual-only row). `manual_recorded_at` and `recorded_by` record a manual entry. `completion_granted_at` is set when this attendance granted completion. A CHECK keeps manual rows without a check-in time and every other row with one. |
| `learner_progress` | New columns `source_session_id` and `completion_method ∈ qr_attendance, manual_admin, migration, override`. A composite FK `(source_session_id, module_id)` forces the source session's module to match. CHECKs: completion ⇔ method present; not completed ⇒ no provenance; `qr_attendance` ⇒ source session present. |

All session tables have RLS and SELECT-only grants. **Every write goes through SECURITY DEFINER RPCs** with `search_path = ''`, identity from `auth.uid()`, and EXECUTE granted only to `authenticated`. Each RPC authorizes, writes and audits in one transaction.

## Authorization

- **Create:** `manage_sessions` + `can_teach_module(module)`. Super Admins satisfy both implicitly.
- **Manage** (edit/cancel/end/QR/manual attendance): `is_session_manager(session)`. That is Super Admin, or `manage_sessions` + module grant + (creator or session teacher). This is the Phase 1 separation of concerns: a session teacher without `manage_sessions` is recorded as a teacher but cannot manage the session.
- **Teachers:** every listed teacher must currently hold the module grant (or be a Super Admin), both on create and on edit. Revoking a grant keeps historical `session_teachers` rows but blocks new assignments. It also removes that Admin's session management (`is_session_manager` re-checks the grant).
- **Candidate list:** `list_session_teacher_candidates(module)` returns only permitted Admins.
- **Session-scoped learner authority:** `is_session_teacher_for_learner(learner, module)` means the caller holds the module grant and created or taught a session of that module that the learner attended. It adds a SELECT policy on `learner_progress` and authorizes manual completion.
- **Row-level locks:** writes lock the actor's user row and grant rows before re-checking them, so a concurrent demotion or revocation cannot interleave.

## QR design

- Tokens are 32 random bytes (`extensions.gen_random_bytes`), base64url, 43 characters. Only `sha256(token)` is stored.
- The raw token is returned once from `issue_session_qr_token` to the manager and exists only in the QR (`/check-in/<token>`) and the display's memory. It is never logged or audited.
- Issuing a token revokes older ones, so each session has one live QR. Regenerate means issue again. Revoke, end and cancel revoke every token immediately.
- **Validity rule:** the token exists (hash match) and is not revoked; `valid_from ≤ now ≤ expires_at`; the session exists, is not deleted, and has status `scheduled`/`active` (not `completed` or `cancelled`); and `starts_at − 30 min ≤ now ≤ ends_at + 30 min`. Token windows are set to that same session window when issued. If session times change later, the session window is re-checked at scan time; extending a session requires regenerating the QR.
- The module must be published and not deleted.
- The caller must be an active `user` or `admin` who is not a teacher of that session. Super Admins cannot check in as learners.
- A session UUID, or anything that is not a 43-character token, is rejected.

## Scan → attendance → completion (atomic)

`scan_session_qr(token)` is the only input; learner, module, teachers and timestamps are all server-derived. In one transaction it:

1. locks the learner row (`FOR SHARE`);
2. locks the session and then the token (the same order as the management RPCs, so there are no deadlocks, and an in-flight revoke/cancel/deactivation is observed);
3. validates everything above;
4. inserts attendance with `ON CONFLICT DO NOTHING`;
5. only for a **new** attendance, upserts `learner_progress` with `WHERE status <> 'completed'`;
6. sets `completion_granted_at`;
7. writes `session_attendance_recorded` and, if newly completed, `module_completed` (`completion_method = qr_attendance`, with `session_id`).

Expected failures return a result code and write nothing. Unexpected errors roll everything back.

### Check-in rules

1. **A session QR is shared.** Any number of learners can use it until it expires or is revoked. Scanning never consumes or revokes it.
2. **First successful scan per learner** records that learner's own server-side check-in time (`scanned_at`), completes the module and writes the audit records, all in one transaction.
3. **Repeat scans** keep the original check-in time and add no completion or audit records.
4. **Manual attendance, then QR:** a manually recorded row has no `scanned_at`, so the learner's first scan upgrades it to `qr` in place (`ON CONFLICT … DO UPDATE … WHERE scanned_at IS NULL`). It records the check-in time and completes the module. The earlier `manual_recorded_at`/`recorded_by` are kept.
5. **First completion wins.** QR completion and manual completion both only write when the row is not yet completed (`… WHERE status <> 'completed'`), including when neither progress row existed. The loser changes nothing:
   - a manual completion returns `changed: false`;
   - a QR scan still records its check-in time but not `completion_granted_at`, and returns `attended_previously_completed`.

Deterministic behavior:
- **Duplicate scan:** `already_attended`, with no writes. This is a friendly success in the UI.
- **Another session of an already-completed module:** attendance is recorded; the first completion's provenance (`source_session_id`, `completed_at`) is never replaced (`attended_previously_completed`).
- **Admin un-marks a QR completion:** re-scanning the same session does not re-complete it (the attendance already exists). A later session can.

Concurrency (`scripts/test-session-qr-concurrency.py`):
- Overlapping duplicate scans leave exactly one attendance, one completion and one audit pair. At READ COMMITTED the second scan returns `already_attended`. At REPEATABLE READ and SERIALIZABLE it fails with a serialization error and fully rolls back.
- 12 simultaneous scans give 1 × completed and 11 × already_attended.
- 3 learners scanning the same QR at different times get individual, increasing check-in times, and their repeats keep them. 10 different learners scanning concurrently all complete.
- Manual attendance followed by 6 concurrent scans gives one completion; the manual time is kept.
- Manual completion vs QR scan, both orders, with and without an existing progress row: the first completion keeps its timestamp and provenance.
- A scan racing a revocation, or a deactivation, waits and is then rejected.

**Attendance and completion remain separate.** Changing the rule to "attended, then admin verifies" only requires not upserting progress in the scan RPC.

## Study notes

`can_access_module_notes(module)` allows:
- a completed learner (published module);
- an Admin with the module teaching grant (published module);
- `manage_curriculum` holders (any module);
- Super Admins.

It is enforced in three places:
- the learner module page (renders locked with no viewer or paths; module title, code, description and category stay visible);
- `/api/storage/signed-url`, which no longer uses the service role: it checks access, then signs with the **caller's** client so storage RLS re-checks;
- the storage policy `storage: study notes read authorized current version`, which replaces the broad published-read policy.

Emailing notes to a learner (`notes.actions`, `email.actions`) also requires the learner's completion.

## Manual completion

`markModuleComplete`/`unmarkModuleComplete` now call `set_module_completion`, which authorizes, writes and audits atomically:
- Authorization: Super Admin, or module grant + (legacy assignment **or** legacy progress `teacher_id` **or** session-based authority).
- Completion sets `completion_method = manual_admin` and `marked_by`.
- Un-marking clears the completion provenance and audits the previous values.

Manual attendance (`add_session_attendees`) records `attendance_method = manual` with `manual_recorded_at` and starts progress, but does **not** complete the module. The attendee picker uses `list_session_attendance_candidates(session)`, which requires only session management (`is_session_manager`) and returns active learners not yet attending. No legacy teacher assignment or `manage_users` is needed.

## Other behavior changes

- Session attendance never writes `learner_profiles.cohort_label` or `learner_progress.cohort_label`/`teacher_id`. Admin pages now show the learner's real cohort label instead of deriving it from attended session names.
- The learner module page no longer forces learners to pick a permanent teacher. `TeacherPromptDialog`/`TeacherCombobox` were removed; downloads no longer create teacher assignments.
- The login page, auth callback, OTP email link and proxy use `safeReturnTo()`: same-origin, never an auth page. `/check-in/<token>` survives sign-in without open redirects or loops. The check-in page runs the scan as a POST server action, never on GET render.
- Routes:
  - new: `/admin/sessions`, `/admin/sessions/[id]` (fullscreen QR with live attendee count), `/check-in/[token]`;
  - `/admin/events*` and `/teacher/events*` redirect (307, `next.config.ts`);
  - `/enroll` explains that old QR codes are retired.

## Remaining legacy dependencies (Phase 3)

- `teacher_assignments` / `is_assigned_teacher()`:
  - `requireAssignedTeacherOrAdmin` (teacher learner page, notes/email distribution) and `requireSelfOrAssignedTeacherOrAdmin` (profile details);
  - RLS on `users`, `learner_profiles`, `activity_logs` and `learner_progress`; `log_activity_for_user`; `set_module_completion` (one of its accepted relationships);
  - teacher dashboard, learner dashboard teacher card, `dashboard/analytics/tracking` actions, admin member list, `autoAssignTeacher`/`getTeachersList`.
- `learner_progress.teacher_id`/`cohort_label` (legacy columns, admin override editor, `progress: teacher assigned` policy). `curriculum_sessions.legacy_teacher_id` (drop in Phase 3).
- `validate_teacher_reference()` still contains a dead `events` branch.
- `supabase/operations/phase1_teacher_inventory.sql` reads `public.events`. It is a pre-deployment inventory: run it before these migrations.
- Other debt:
  - `/teacher` route naming;
  - soft-delete UI for sessions (only cancel is offered);
  - distributing notes by session teachers (still requires a legacy assignment);
  - consolidating pre-existing multiple-permissive-policy performance warnings.

## Checks

`npm run lint`, `npx tsc --noEmit`, `npm test`, `supabase test db`, `python3 scripts/test-session-qr-concurrency.py`, `python3 scripts/test-super-admin-concurrency.py`, `node scripts/test-session-workflow.mjs`, `node scripts/test-admin-workflow.mjs`, `supabase db advisors --local`, `npm run build`. All scripts refuse non-local URLs. Nothing was deployed.

## Pre-deployment audit (2026-09-28)

A read-only comparison against the cloud project (`drbllkcqlggwttjadvsr`) found drift that would have broken a plain `supabase db push`.

- **Migration history mismatch.** The cloud history records none of the repo's migration versions. The six 2026-08-23/24 security migrations were applied through another channel and recorded as `20260824043327`–`20260824043534`, with reformatted but equivalent SQL. Pushing as-is would have replayed every migration from `20260101000001`.
- **Unmerged branch applied to production.** `refactor/transactional-correctness` (commit `7a95fbf` and follow-ups) applied `20260824151430/151500/151732` to the cloud database without being merged. Their files are now in the repo verbatim.
  - They add `reminder_deliveries` and the validated `learner_progress_timestamp_state_check`, which are kept and tested.
  - They also add 15 authenticated-callable definer RPCs that treat `role = 'admin'` as full access. After Phase 1 maps teacher → admin, those would let every scoped Admin bypass Phase 1 permissions. `20260927135000_retire_unmerged_transactional_rpcs.sql` drops them **before** the role change. No code on `main` calls them.
- **Missing trigger function.** The cloud database lacks `update_updated_at_column()` and its four `updated_at` triggers, which `20260927141654` and Phase 2 depend on. `20260927134500_repair_cloud_schema_drift.sql` recreates them idempotently.
- **Other drift (harmless).** `categories.color`, unused `user_role`/`progress_status` enums, and Supabase-managed storage differences.
- **Audit fixes** in `20260928000000_phase2_audit_fixes.sql` plus app changes:
  - an open redirect via normalized `returnTo` (for example `/.//evil.com`) is fixed;
  - session creators can't check in to their own session;
  - legacy rows upgrade on the first QR scan;
  - editing session times re-windows the live QR;
  - un-marking a completion clears `completion_granted_at`;
  - session teachers are recognised by learner-detail and notes authorization;
  - attendee links open a page the viewer can access.

The full push was rehearsed on a local database with the cloud drift reproduced (missing function and triggers, `categories.color`) and production-shaped legacy data. All pending migrations applied cleanly.

Production data profile (aggregates only):
- 3 active admins become Super Admins; 3 active teachers become Admins with no grants.
- 3 events: 2 are open with no dates, so they close as `completed` with a 2-hour window.
- 20 attendances become `legacy`; 61 completions become `migration`.

## Production cutover runbook

Run this in one maintenance window. The database rename and the app release are incompatible with the other side's old version.

1. **Inventory.** Run `supabase/operations/phase1_teacher_inventory.sql` read-only and store the output privately. Decide each former Teacher's `manage_sessions` and module grants (Phase 1 runbook, step 2).
2. **Backup.** Take the normal database backup.
3. **Reconcile the migration history.** This changes metadata only, not the schema:
   - `supabase migration repair --status reverted 20260824043327 20260824043338 20260824043344 20260824043431 20260824043443 20260824043534`
   - `supabase migration repair --status applied` for every repo version from `20260101000001` through `20260824001000`.
   - Then confirm with `supabase migration list --linked`: only `20260927134500`…`20260928000000` should be pending.
4. **Apply the migrations.** Run `supabase db push`. It applies the drift repair, the RPC retirement, Phase 1 and Phase 2.
5. **Release the app.** Merge to `main` immediately; Vercel deploys Production.
6. **Grant access.** The Super Admin applies the approved grants (`phase1_apply_approved_grants.sql` or the UI).
7. **Smoke test** (Phase 1 step 6, plus the session flow):
   - create a session;
   - issue a QR;
   - have a learner scan it and confirm the notes unlock;
   - confirm a repeat scan is idempotent;
   - revoke the QR.

   Then run `supabase db advisors --linked`.

Old `/enroll?eventId=` QR posters stop working. Hosts must display the new session QR.

> Phase 3 (`docs/phase3-product-architecture.md`) completed the Track → Module hierarchy, Permissions page, session visibility for teaching-only Admins, session-based tracking/analytics/export and the `/teacher` retirement. Its "Remaining legacy teacher model" section supersedes the list above.
