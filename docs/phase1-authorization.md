# Phase 1 authorization

Roles are stored in `public.users`, never taken from editable auth metadata or cached JWT role claims. Active status and soft deletion are checked at every server authorization boundary. Display labels are Learner (`user`), Admin (`admin`), and Super Admin (`super_admin`).

## Authorization boundaries

- `requireActiveUser()` authenticates and loads the current active database profile.
- `requireAdmin()` permits Admins and Super Admins; it does not imply any operational permission.
- `requireSuperAdmin()` protects role changes, permission grants, staff removal, and existing system-wide overrides.
- `requirePermission()` checks the database permission helper through the authenticated client.
- `requireModuleTeachingPermission()` checks module-specific teaching grants.
- Completion and teaching actions require both learner assignment and module teaching permission. Session management additionally requires `manage_sessions` and event ownership/assignment.

Super Admins implicitly have all permissions and teaching rights. Admin grants are explicit; there is no automatic permission backfill. Grant writes use the authenticated client with RLS. Database triggers validate recipients/grantors and delete grants on role changes, deactivation, or soft deletion. Teaching references on new/changed event and progress assignments must point to an active authorized teacher for that module.

| Permission | Scope in Phase 1 |
| --- | --- |
| manage_sessions | Own/assigned sessions within explicitly granted teaching modules |
| view_session_tracking | System-wide tracking report |
| view_analytics | System-wide analytics and summary |
| export_analytics | Export action; also requires view_analytics |
| manage_curriculum | Curriculum, module versions, and study-note storage |
| manage_users | Create/remove Learner accounts and list Learners; no staff role/permission changes |

Existing full-admin RLS predicates are migrated to `is_super_admin()` before `is_admin()` is broadened. Existing column restrictions (including privileged user fields, private profile notes, and progress transitions), storage path checks, active-account checks, and restricted function execution grants remain in force. Privileged server operations retain explicit authorization before service-role use. The service client has a `server-only` import guard.

## UI and compatibility

Role homes keep their existing routes: Learner → `/learner`, Admin → `/teacher`, Super Admin → `/admin`. Admins find their delegated screens under `/teacher/administration`; administrative pages independently check the appropriate server permission. Super Admins edit roles in the member list and edit administrative/teaching grants on an Admin's detail page.

The legacy teacher-named tables, columns, helper names, and routes remain for compatibility. `is_teacher()` is an active Admin-role compatibility predicate, not a global permission. Existing learner assignments remain intact, but module access and session operations require explicit grants.

## Rollout

Deploy migration `20260927135348_phase1_scoped_roles.sql` and the matching application release together. The old application is incompatible with the new role values. The migration is transactional and forward-only and preserves IDs, foreign keys, and assignments. A rollback-only local test verified production-style legacy Learner, Teacher, and Admin rows map to user, admin, and super_admin respectively without double promotion.

Before restoring teaching/session workflows, Super Admins must explicitly grant former Teachers their teaching modules and applicable administrative permissions. Existing events whose assigned Admin has no module grant cannot create new progress assignments until that grant is supplied or the teacher is reassigned. No cloud deployment is performed by this change.

## Phase 2

Implemented in [phase2-curriculum-sessions.md](phase2-curriculum-sessions.md): `events` became `curriculum_sessions` with session-scoped teachers, hashed QR check-in and atomic attendance/completion. Still to consider: route/helper/table terminology cleanup, finer report scopes, a dedicated export UI (the server export action is already gated), transactional database RPCs for additional service-role workflows, and richer grant audit history.

## Release acceptance safeguards

The follow-up migrations add a database guard for the last active Super Admin. It covers role demotion, deactivation, soft deletion, hard deletion, auth-account cascades, and bulk writes. A private counter is changed atomically in the same transaction as the account change; concurrent removals serialize on that row. The service role cannot access the counter. Fresh empty installations can bootstrap their first Super Admin; an installation already lacking one must provision one before launch.

Deactivation deliberately **deletes** administrative and teaching grants. Reactivation or later re-promotion restores none: a Super Admin must review and re-grant access. Assignments and completed learning history are retained. This also applies to soft deletion and role changes, and prevents stale permissions from reappearing.

The two search-path warnings were traced to `rls_auto_enable()` (a no-op local compatibility stub; cloud implementations may differ) and `update_updated_at_column()` (calls `now()`). A forward migration pins both to `pg_catalog` via `ALTER FUNCTION`, preserving their bodies and execution grants. Local security advisors now report no issues. Run the advisor on production after deployment; no production database has been inspected or changed here.

The real server-action workflow additionally exposed missing local service-role DML privileges and an unbound activity RPC. Explicit server-only table grants and a bound RPC fix those issues. The activity RPC now also recognizes module-specific teaching assignments; it requires the actor's active teaching grant and matching learner/module assignment.

## Production Teacher cutover plan

1. Before deployment, the release owner runs `supabase/operations/phase1_teacher_inventory.sql` read-only and saves the complete Teacher roster plus module-assignment evidence privately. Do not commit account exports.
2. A current Admin (future Super Admin) reviews **every** active Teacher, including Teachers without module evidence. Produce two reviewed manifests: `approved-admin-permissions.csv` (`user_id,permission`) and `approved-teaching-modules.csv` (`user_id,module_id`). Grant `manage_sessions` only to session hosts and select individual teaching modules. Reports, curriculum management, and learner management require separate explicit decisions. Global learner assignments do not justify teaching every module.
3. Block deployment until the roster is fully dispositioned: approved scopes or explicitly no access. Verify at least one active legacy Admin exists, designate a backup Super Admin, take the normal database backup, and schedule a maintenance window. Include all Phase 1 and follow-up migrations in the release.
4. During maintenance, apply the role migration and safeguards, deploy the matching application, then run `phase1_apply_approved_grants.sql` with the designated active Super Admin's UUID. It imports the reviewed manifests in one transaction, uses database validation, and prints verification counts. Any invalid row aborts the transaction. Alternatively, apply the exact approved scopes through the Super Admin UI. **No automatic blanket grants.**
5. Compare imported counts and pairs with both manifests. Check all still-open sessions' teachers have their module grants and hosts have `manage_sessions`. Reassign any sessions belonging to inactive or unapproved Teachers. Keep the maintenance window open until missing scopes are resolved.
6. Sign in as one migrated Admin: create a session in an approved module, enroll a Learner, mark completion, confirm the Learner's progress and audit record. Confirm an unrelated module and permission editing are denied. Reopen access only after this acceptance check; retain the approved manifests as the grant decision record.
7. This is forward-only. Do not restore the old application against the new roles. If acceptance fails, keep maintenance active and fix forward; a full database/application backup restore requires a separately planned incident procedure.

Local repeatable checks: `supabase test db`, `node scripts/test-admin-workflow.mjs`, and `python3 scripts/test-super-admin-concurrency.py`. The workflow uses real Supabase Auth/PostgREST and the actual server-action source, substituting only Next cookie/cache plumbing. It verifies promotion, grants, sign-in, session creation, enrollment, completion and its audit record, learner visibility, revocation, and denied escalation. It is not a browser/UI test and never accepts a cloud URL.
