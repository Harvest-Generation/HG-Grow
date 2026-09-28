# Phase 3: Track → Module → Session product architecture

```text
Track (modules.parent_id IS NULL)
└── Module (modules.parent_id = track.id)       ← teaching grants, sessions, completion
    └── Curriculum Session
        └── Session teacher(s) (Admins)
            └── Learner QR attendance → Module completion → study notes
```

Phase 3 consumes the Phase 1 permission model and the Phase 2 session/QR model unchanged: `admin_permissions`, `module_teaching_permissions`, `setAdminGrant`, the QR RPCs and completion provenance. It doesn't replace any of them.

## Migrations

- `20260928092800_phase3_activity_events.sql` adds the `report_exported` and `account_provisioned` activity events.
- `20260928092900_phase3_curriculum_hierarchy.sql` (one transaction, forward-only):
  - Removes Track-level teaching grants. A Track grant confers nothing under the exact-Module model, and there were none in production on 2026-09-28.
  - `validate_teaching_grant_module` trigger: a grant must reference a non-deleted Module inside a Track.
  - `validate_session_module` trigger: new sessions must target a Module, never a Track.
  - `guard_module_hierarchy` trigger keeps the hierarchy two levels deep:
    - a Module's parent must be a Track;
    - a Track that has Modules cannot be nested into another Track;
    - a Module with grants or sessions cannot become a Track.
  - `list_session_teacher_candidates` rejects Tracks.
  - `get_my_completions()` returns the learner's completed Modules with historical provenance in one call.

There are no renames or drops.

## Teaching vs hosting (exact behavior)

| Admin holds | May be assigned as a session teacher for HG101 | May create/manage an HG101 session |
| --- | --- | --- |
| `manage_sessions` + HG101 grant | yes | yes (as creator or listed teacher) |
| `manage_sessions` only | no | no |
| HG101 grant only | yes | no (read-only view of assigned sessions) |
| Super Admin | yes | yes, every Module |

- Only Super Admins can grant or revoke either capability (RLS plus the `validate_admin_grant` trigger).
- **Bulk selection:** "Select all modules in a Track" and "Select All Modules" are UI bulk operations. `setAdminGrant({ moduleIds })` writes **one row per current Module** in a single statement: it all commits or none does, and it's rejected if any id is a Track.
- **No inheritance:** a Module added to a Track later is **not** granted automatically. This is deliberate least privilege. There is no wildcard grant; Super Admin covers the unrestricted case.

## Navigation

| Role | Items |
| --- | --- |
| Super Admin | Dashboard, Curriculum, Sessions, Tracking, Analytics, Members, **Permissions**, Settings |
| Admin | Dashboard, **Sessions**, then Tracking / Analytics / Curriculum / Learners only if the matching permission is granted, then My Learning, My Curriculum, My Progress, Settings |
| Learner | Today, Curriculum, Progress, Settings |

Every layout builds its navigation with `buildNavigation(role, grantedPermissions)`. It's UI only; every page re-checks server-side.
- The proxy sends learners away from `/admin/*`.
- `/admin/permissions` calls `requireSuperAdmin()`; normal Admins get a not-found page.
- Mobile header order: menu, brand, account. The drawer opens from the left and has an aria label.

## Routes

- `/admin` is the Dashboard for both Admin roles (session-based). Admins now land on `/admin` (`roleHome`).
- Retired `/teacher` routes: `/teacher` and `/teacher/*` redirect to `/admin`, and `/teacher/learners/:id` redirects to `/admin/learners/:id` (307, `next.config.ts`). `teacher.actions.ts`, the assignment-based teacher dashboard and `TeacherLearnersTable` were removed.
- `/admin/learners/[id]` is the staff learner profile. It's allowed for Super Admins, or for an Admin with the Module grant plus either a session relationship with the learner or a legacy assignment.
- New: `/admin/permissions`, `/admin/tracking` (rewritten), `/admin/analytics` (rewritten), `/api/reports/completions`.

## Sessions visibility

- `/admin/sessions` needs only `requireAdmin()`. Row visibility comes from RLS (`can_view_session`), and the list shows sessions the Admin created or teaches; Super Admins see all.
- `/admin/sessions/[id]` uses `requireSessionViewer()`. Managers, the session's teachers and `view_session_tracking` holders may view; `canManage` (`is_session_manager`) hides every mutating control.
- Every write still goes through the Phase 2 RPCs, which re-check management authority.
- A teaching-only Admin sees their assigned session read-only. They may record Manual Completion Overrides for its attendees (`set_module_completion` authorizes session teachers who hold the Module grant). They can't edit, manage QR, close, or add attendance.
- The Create form offers only teachable Modules, grouped by Track. Tracks are headings and can't be selected. Teacher candidates are exact-Module grantees plus Super Admins.

## Learner experience

- **Home:**
  - "My Growth Journey": per-Track progress counting child Modules only;
  - a "next up" link;
  - "Completed Curriculum" cards showing code, title, Track and status. Details (date, Session, Taught by) appear on hover or focus on desktop, and through a Details toggle on touch screens.
- **Curriculum:** every Track with its Modules, each showing:
  - code, title and description;
  - Completed / Not Completed;
  - completion date, Session and Taught by, when completed;
  - study-note state: "Locked — available after attendance" or "View Notes".

  Real access is still enforced by `can_access_module_notes` (page, signed URL, storage RLS).
- **Provenance** always comes from `learner_progress.source_session_id → curriculum_sessions → session_teachers`. It never comes from current grants or `teacher_assignments`, so it survives revocation, demotion and later sessions of the same Module (tested).

## Tracking (`/admin/tracking`)

Rebuilt on `curriculum_sessions`, `session_attendances`, `session_teachers` and `learner_progress`. All calculations live in pure, unit-tested functions in `src/lib/reporting/metrics.ts`. URL filters: year, month, date range, Track, Module, session teacher, status.
- **Scope:** Super Admins and `view_session_tracking` holders see the organization. Other Admins see only sessions they host or teach (read with their own client under RLS), and completions granted by those sessions.
- **Sessions in month:** non-cancelled sessions starting in that month.
- **Session participation:** per session, with Track, Module, date, teachers, attendees and completions granted.
- **Annual Module completions:** unique learner + Module pairs completed in the year. Tracks are excluded and repeat attendance never counts twice.
- **Module performance:** per Module, with Track, sessions held (not cancelled, already started), unique attendees, unique completions and latest session.
- **No completion rates:** Modules have no fixed enrolment, so there's no honest denominator.

## Analytics (`/admin/analytics`, `view_analytics`)

Replaces the assignment-coverage, unassigned-learner and teacher-load metrics with:
- active learners (7 days, learner-originated activity);
- totals for Tracks, published Modules, sessions held and check-ins;
- unique completions (all time and this year);
- completion by Track;
- Module performance;
- teaching activity per Admin (sessions taught, unique learners, Modules taught, all from `session_teachers`);
- 12-month session and check-in trends. These are two single-series charts plus a data table, never a dual axis.

`exportAnalytics` (which returned the analytics object) was removed.

## Export (`GET /api/reports/completions`)

- **Access:** needs View Analytics **and** Export Analytics (Super Admins hold both), checked before any data is read.
- **Parameters:** `format=csv|json`, optional `from`/`to`/`year`/`month` (on completion time), `track`, `module`, and `status=all`.
- **Columns:** `learner_name`, `learner_email`, `track`, `module_code`, `module_title`, `session_title`, `session_date`, `teachers`, `completion_status`, `completed_at`, `completion_method`. Only name and email are exported about learners.
- **Safety:** CSV cells are RFC 4180-quoted and neutralise formula injection. The response is `Content-Disposition: attachment`, `no-store`.
- **Audit:** each export writes a `report_exported` activity record containing the format, filters and row count.

## Account provisioning

- No admin-chosen or default passwords: accounts get an unguessable random password that is never shown, emailed or stored. People sign in with the existing emailed one-time code, and "Email a sign-in invitation" sends that email.
- **CSV import:** `email`, `full_name`, optional `role`, up to 200 rows. Every row is validated first. The per-row summary is created / invalid / duplicate / exists / forbidden / failed.
- **Authority:** `manage_users` covers Learner accounts only; Admin and Super Admin accounts need a Super Admin (unchanged Phase 1 rule).
- **Audit:** each account writes `account_provisioned`.

## Manual completion

It's shown as **Manual Completion Override**, described as an exception, and recorded as `completion_method = manual_admin` by `set_module_completion`. Authorization is unchanged: Super Admin, or the exact Module grant plus a session or legacy relationship with the learner. The legacy per-Module "assigned teacher" override (`assignTeacherToModule`, `ModuleTeacherEditor`) was removed.

## Remaining legacy teacher model (retained, not dropped)

`teacher_assignments` and `learner_progress.teacher_id`/`cohort_label` are no longer used by sessions, provenance, tracking, analytics, export, learner pages or navigation. They remain only as **authorization compatibility**:
- **App:** `requireAssignedTeacherOrAdmin` and `requireSelfOrAssignedTeacherOrAdmin` (`authorization.ts`) still accept a legacy assignment alongside the session relationship. They gate `/admin/learners/[id]`, notes and email distribution, and profile details (`profile.actions.ts`, which also still reads the legacy "assigned teacher" name).
- **Database:**
  - `is_assigned_teacher()`;
  - the policies `users: teacher read assigned`, `learner_profiles: teacher read assigned`, `activity_logs: teacher read assigned`, `progress: teacher assigned` and `teacher_assignments: teacher read own`;
  - `log_activity_for_user` and `set_module_completion` (both accept the legacy relationship);
  - `validate_teacher_reference()` (dead `events` branch).
- **Columns:**
  - `curriculum_sessions.legacy_teacher_id` (read by nothing);
  - `learner_progress.teacher_id` (read only by the legacy policy);
  - `cohort_label` (shown and edited as a per-Module cohort label).

Dropping them first needs a migration that removes the legacy branches from those policies and functions, plus a production check that no active learner relies on an assignment-only relationship.

## Pre-deployment hardening (2026-09-28)

Findings from the readiness review, all fixed:
- **Migration filenames were future-dated** (`20260929…`). They're now `20260928092800`, `20260928092900` and `20260928093000`, all after production's head (`20260928000000`). A fresh replay applies all 49 migrations in order. The resulting schema has no references to the old `events` tables, RLS on every public table, and a pinned `search_path` on every SECURITY DEFINER function, none of which `anon` can execute.
- **Provenance could be rewritten.** `update_curriculum_session` could replace the teacher roster after learners had attended. `20260928093000_phase3_session_integrity.sql` freezes the roster once attendance exists; titles and times stay editable. An unchanged roster is no longer re-validated, so a host can still extend a session after a co-teacher's grant is revoked. The same migration removes the dead `events` branch from `validate_teacher_reference()`.
- **Silent truncation at 1,000 rows.** PostgREST caps responses at `max_rows`. The export, reporting data, Analytics, session lists and the attendee picker now page with `fetchAllRows`, which reads until an empty page, so a lower `max_rows` in production is still safe. Long `.in()` lists are chunked. Verified with 5,000 learners and 16,666 completions.
- **Boundary rows leaked across periods.** Period filters compared timestamp strings, but the API returns `+00:00` while boundaries are ISO `Z` strings, so a row exactly on the end boundary counted as inside. All comparisons now use instants (`inRange`).
- **Month, year and time display used UTC.** Set `NEXT_PUBLIC_APP_TIME_ZONE` (for example `Asia/Kuala_Lumpur`). Reporting boundaries and every displayed time use that one zone, DST-safe and identical on server and client. It defaults to UTC.
- **Totals didn't reconcile.** Analytics and Tracking counted completions of deleted accounts, but the export didn't. Reports now consistently exclude **deleted** accounts and include **deactivated** ones.
- **Auditability gaps:**
  - `permission_changed` is now written for every grant or revoke, `account_updated` for role changes, deactivation and sign-in emails, and `account_provisioned` for new accounts.
  - Rejected QR scans write nothing to the database, so they're logged as structured `qr_scan_rejected` lines carrying the result, user id and a 12-character SHA-256 fingerprint of the token, **never the raw token**.
  - The last-Super-Admin guard's message is surfaced.
- **Signed note URLs** now live 10 minutes instead of 60. They're bearer links, so a copied URL expires quickly.
- **Resend invitation:** "Send sign-in email" on Members (the same authority rules as creating the account). Invitations expire with Supabase's OTP expiry (3600 s by default); resend, or the person can request a code on the login page.

### Production-data dry run

The then-current production database was dumped read-only (schema and data), restored locally, and the three pending Phase 3 migrations applied exactly as `db push` would.
- **Schema:** identical to the repo chain at `20260928000000`, apart from known harmless drift.
- **Data:** every count identical before and after, for users/roles, sessions, attendances, progress (including the 3 Track-level rows), versions, objects, grants and audit.
- **Completions:** `get_my_completions` matched the real Module completions for every learner, with Track rows excluded.
- **Notes gating:** correct for all 152 real learner × Module pairs.
- **Admins:** the 4 Admins can neither teach nor host until granted.
- **Reports:** export, Analytics and Tracking all report 54 completions.

The dump was deleted afterwards and the local database reset.

### Rollback and failure strategy

- **Order:** apply migrations first (`supabase db push`), then deploy the app.
- **Old app on the new schema:** Phase 3's migrations are additive (triggers, functions, enum values), so the current Phase 2 app keeps working against them. The only visible difference is that its permission editor can no longer save a Track-level grant. That makes the window between the database push and the app deploy safe.
- **Migration fails:** each file is its own transaction, so a failure rolls that file back. Fix forward; the old app still works. Check with `supabase migration list --linked`.
- **App deploy fails or misbehaves:** roll the Vercel deployment back to the previous Production build. It runs against the Phase 3 schema (see above).
- **Never** restore a pre-Phase-3 database under a Phase 3 app. Take a Supabase backup (dashboard/PITR) immediately before `db push`. The earlier local scratch backup is no longer available.

### Operational checklist (production)

1. Vercel environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (server only, never `NEXT_PUBLIC`);
   - `NEXT_PUBLIC_APP_URL` set to the https production hostname (used in sign-in email links);
   - `NEXT_PUBLIC_APP_TIME_ZONE`;
   - `CRON_SECRET`.
2. Supabase Auth: Site URL and redirect allow-list include `https://<prod-host>/auth/callback`. Email OTP is enabled and the email template shows the code. SMTP is configured, since the built-in sender is rate-limited.
3. QR links are built from `window.location.origin`, so they always point at the host the QR is displayed on. Display the QR from the production hostname (https) and not from a preview URL.
4. Take the backup, run `supabase db push` (3 migrations), deploy, then run `supabase db advisors --linked`.
5. Grant the 4 Admins (Super Admin → Permissions): Host / Manage Sessions only for hosts, plus their individual Modules. Remember that Modules added to a Track later must be granted separately.
6. **Real-device test:**
   - Display a session QR on a laptop or TV.
   - On a phone that is signed out, scan it with the **camera app**. It should open `/check-in/<token>`, ask you to sign in with an emailed code, return to check-in and show "Completed".
   - Scan again: it should show "Already checked in".
   - Scan with the in-app scanner on a second phone.
   - Revoke the QR and confirm a third scan shows "QR code replaced".
   - Check the Session page counts and the learner's Completed Curriculum.

### Known, accepted risks

- `/check-in/<token>` puts the token in the URL path, so it can appear in hosting access logs. Tokens are session-scoped, expire 30 minutes after the session, and are revocable, and the page sends `no-referrer`. A fragment-based variant would drop server logs but break sign-in via email link on another device.
- A shared QR photo lets someone check in remotely during the window (by design; revoke or regenerate if a QR leaks).
- The Members list isn't paginated (a UI concern for very large organizations).
- A normal Admin opening `/admin/permissions` gets the not-found page with HTTP 200 (the layout is already streaming).

## Validation (local)

| Check | Result |
| --- | --- |
| pgTAP | 369 assertions (Phase 1/2 kept; fixtures gained a parent Track). New: 47 in `phase3_permissions.sql`, 31 in `phase3_edge_cases.sql` (lifecycle, provenance invariants, notes versions/languages, account lifecycle) |
| Unit | 66 tests |
| QR concurrency | 17 scenarios, including cancel/end/roster edits racing an in-flight scan |
| Super Admin concurrency | 3 isolation levels |
| Permission matrix | `scripts/test-permission-matrix.mjs`: 2,062 direct action/API calls across all 128 combinations of the 6 permissions and a teaching grant, plus a Learner |
| Export at scale | `scripts/test-export-scale.mjs`: 5,000 learners / 16,666 completions; complete, deduplicated, escaped, UTF-8, day-boundary filters; reconciles exactly with Tracking and Analytics |
| Real-stack workflows | Phase 1, Phase 2, Phase 3 |
| HTTP checks | against the dev server on local Supabase |
| Security advisors | no issues |
| Lint / typecheck / build | clean |

Nothing was deployed.
