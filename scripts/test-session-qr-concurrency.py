"""Concurrent QR check-in against the real local schema (Phase 2).

Commits isolated fixtures (unique per run), races real psql sessions through
scan_session_qr and verifies exactly one attendance, one completion and one
audit record per learner/session. Fixtures are always removed.
"""
import hashlib
import os
import secrets
import select
import subprocess
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse

url = os.environ.get('LOCAL_TEST_DATABASE_URL', 'postgresql://postgres:postgres@127.0.0.1:54322/postgres')
assert urlparse(url).hostname in ('127.0.0.1', 'localhost'), 'Local database only'
run = uuid.uuid4().hex[:12]
app_name = f'qr-concurrency-{run}'


def sql(statement):
    return subprocess.run(['psql', url, '-XAtq', '-v', 'ON_ERROR_STOP=1', '-c', statement],
                          text=True, capture_output=True, check=True).stdout.strip()


def session():
    return subprocess.Popen(['psql', url, '-XAtq', '-v', 'ON_ERROR_STOP=1'], stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1,
                            env={**os.environ, 'PGAPPNAME': app_name})


def send(process, statement):
    process.stdin.write(statement + '\n')
    process.stdin.flush()


def ready(process, marker, output):
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        if select.select([process.stdout], [], [], 0.2)[0]:
            output.append(os.read(process.stdout.fileno(), 4096).decode())
            if marker in ''.join(output).splitlines():
                return
        if process.poll() is not None:
            raise AssertionError(process.stderr.read())
    raise TimeoutError(marker)


def wait_until_blocked(expected=1):
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        waiting = sql(f"SELECT count(*) FROM pg_stat_activity WHERE application_name = '{app_name}' "
                      "AND wait_event_type = 'Lock'")
        if int(waiting) >= expected:
            return
        time.sleep(0.05)
    raise TimeoutError('competing transaction never blocked')


def finish(process):
    out, err = process.communicate(timeout=10)
    return out, err, process.returncode


def as_user(user_id):
    return (f"SELECT set_config('request.jwt.claim.sub', '{user_id}', true);\n"
            "SET LOCAL ROLE authenticated;")


def scan_statement(token):
    return f"SELECT 'result=' || (public.scan_session_qr('{token}')->>'result');"


def new_id():
    return str(uuid.uuid4())


super_admin, manager, track, module, session_id = new_id(), new_id(), new_id(), new_id(), new_id()
learners = []
processes = []
extra_sessions = []


def create_learner(label):
    learner = new_id()
    learners.append(learner)
    sql(f"INSERT INTO auth.users (id, email, email_confirmed_at) VALUES ('{learner}', '{label}-{run}@qr.invalid', now())")
    return learner


def counts(learner):
    return tuple(int(value) for value in sql(f"""
      SELECT (SELECT count(*) FROM public.session_attendances WHERE learner_id = '{learner}'),
             (SELECT count(*) FROM public.learner_progress WHERE learner_id = '{learner}' AND status = 'completed'
                AND source_session_id = '{session_id}' AND completion_method = 'qr_attendance'),
             (SELECT count(*) FROM public.activity_logs WHERE user_id = '{learner}' AND event = 'session_attendance_recorded'),
             (SELECT count(*) FROM public.activity_logs WHERE user_id = '{learner}' AND event = 'module_completed')
    """).split('|'))


def issue_token():
    token = secrets.token_urlsafe(32)
    assert len(token) == 43
    digest = hashlib.sha256(token.encode()).hexdigest()
    sql(f"UPDATE public.session_qr_tokens SET revoked_at = now() WHERE session_id = '{session_id}' AND revoked_at IS NULL;"
        f"INSERT INTO public.session_qr_tokens (session_id, token_hash, valid_from, expires_at, created_by) "
        f"VALUES ('{session_id}', decode('{digest}', 'hex'), now() - interval '1 hour', now() + interval '1 hour', '{manager}')")
    return token


def row(learner):
    """(method, scanned_at, manual_recorded_at, completion_granted_at, status, completion_method, completed_at, marked_by)"""
    return tuple(sql(f"""
      SELECT coalesce(a.attendance_method,''), coalesce(a.scanned_at::text,''), coalesce(a.manual_recorded_at::text,''),
             coalesce(a.completion_granted_at::text,''), coalesce(p.status,''), coalesce(p.completion_method,''),
             coalesce(p.completed_at::text,''), coalesce(p.marked_by::text,'')
      FROM public.session_attendances a
      LEFT JOIN public.learner_progress p ON p.learner_id = a.learner_id AND p.module_id = '{module}'
      WHERE a.learner_id = '{learner}' AND a.session_id = '{session_id}'""").split('|'))


def audit_count(learner, event):
    return int(sql(f"SELECT count(*) FROM public.activity_logs WHERE user_id = '{learner}' AND event = '{event}'"))


def scan_once(learner, token):
    out = subprocess.run(['psql', url, '-XAtq', '-v', 'ON_ERROR_STOP=1'], text=True, capture_output=True,
                         input=f"BEGIN;\n{as_user(learner)}\n{scan_statement(token)}\nCOMMIT;").stdout
    return next(line for line in out.splitlines() if line.startswith('result='))


def add_manual(learner):
    sql(f"BEGIN; {as_user(manager)} SELECT public.add_session_attendees('{session_id}', ARRAY['{learner}']::uuid[]); COMMIT;")


def complete_statement(learner):
    return f"SELECT 'changed=' || (public.set_module_completion('{learner}', '{module}', true)->>'changed');"


def race(first_user, first_statement, second_user, second_statement):
    """first holds its transaction open; second must block on it; returns both outputs."""
    first, second = session(), session()
    processes.extend([first, second])
    first_out = []
    send(first, f"BEGIN;\n{as_user(first_user)}\n{first_statement}\n\\echo held")
    ready(first, 'held', first_out)
    send(second, f"BEGIN;\n{as_user(second_user)}\n{second_statement}\nCOMMIT;")
    wait_until_blocked()
    send(first, 'COMMIT;\n\\q')
    out, err, code = finish(first)
    assert code == 0, err
    second_stdout, err, code = finish(second)
    assert code == 0, err
    return ''.join(first_out) + out, second_stdout


try:
    sql(f"""
      INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
        ('{super_admin}', 'super-{run}@qr.invalid', now()), ('{manager}', 'manager-{run}@qr.invalid', now());
      UPDATE public.users SET role = 'super_admin' WHERE id = '{super_admin}';
      UPDATE public.users SET role = 'admin' WHERE id = '{manager}';
      INSERT INTO public.modules (id, title, is_published) VALUES ('{track}', 'QR concurrency track {run}', true);
      INSERT INTO public.modules (id, parent_id, title, is_published) VALUES ('{module}', '{track}', 'QR concurrency {run}', true);
      INSERT INTO public.admin_permissions (user_id, permission, granted_by) VALUES ('{manager}', 'manage_sessions', '{super_admin}');
      INSERT INTO public.module_teaching_permissions (user_id, module_id, granted_by) VALUES ('{manager}', '{module}', '{super_admin}');
      INSERT INTO public.curriculum_sessions (id, module_id, title, starts_at, ends_at, status, created_by)
        VALUES ('{session_id}', '{module}', 'Concurrency session', now() - interval '10 minutes', now() + interval '1 hour', 'active', '{manager}');
      INSERT INTO public.session_teachers (session_id, admin_id, assigned_by) VALUES ('{session_id}', '{manager}', '{manager}');
    """)
    token = issue_token()

    # 1. Two overlapping transactions for the same learner at each isolation level.
    for isolation in ('READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE'):
        learner = create_learner(isolation.replace(' ', '-').lower())
        first, second = session(), session()
        processes.extend([first, second])
        first_out, second_out = [], []
        send(first, f"BEGIN ISOLATION LEVEL {isolation};\n{as_user(learner)}\n{scan_statement(token)}\n\\echo scanned")
        ready(first, 'scanned', first_out)
        # Take the competing snapshot while the first check-in is uncommitted.
        send(second, f"BEGIN ISOLATION LEVEL {isolation};\n{as_user(learner)}\n\\echo snapshot")
        ready(second, 'snapshot', second_out)
        send(second, f"{scan_statement(token)}\nCOMMIT;")
        wait_until_blocked()
        send(first, 'COMMIT;\n\\q')
        out, err, code = finish(first)
        assert code == 0, err
        assert 'result=completed' in ''.join(first_out) + out, first_out
        out, err, code = finish(second)
        second_text = ''.join(second_out) + out
        if isolation == 'READ COMMITTED':
            assert code == 0, err
            assert 'result=already_attended' in second_text, second_text
            outcome = 'idempotent already_attended'
        else:
            assert code != 0 and 'could not serialize' in err, (code, err, second_text)
            outcome = 'serialization failure, fully rolled back'
        assert counts(learner) == (1, 1, 1, 1), counts(learner)
        print(f'PASS: concurrent duplicate scans at {isolation}: one attendance, one completion, one audit pair ({outcome})')

    # 2. Burst of simultaneous autocommit scans (double tap, tabs, retries).
    learner = create_learner('burst')

    def burst_scan(_):
        return subprocess.run(['psql', url, '-XAtq', '-v', 'ON_ERROR_STOP=1'], text=True, capture_output=True,
                              input=f"BEGIN;\n{as_user(learner)}\n{scan_statement(token)}\nCOMMIT;").stdout
    with ThreadPoolExecutor(max_workers=12) as pool:
        results = [line for output in pool.map(burst_scan, range(12)) for line in output.splitlines() if line.startswith('result=')]
    assert sorted(results) == ['result=already_attended'] * 11 + ['result=completed'], results
    assert counts(learner) == (1, 1, 1, 1), counts(learner)
    print('PASS: 12 simultaneous scans: exactly one completion, eleven idempotent successes')

    # 3. Revocation racing a scan: the scan waits for the revoke, then is rejected.
    learner = create_learner('revoke-race')
    revoker, scanner = session(), session()
    processes.extend([revoker, scanner])
    revoker_out = []
    send(revoker, f"BEGIN;\n{as_user(manager)}\nSELECT public.revoke_session_qr_tokens('{session_id}');\n\\echo revoked")
    ready(revoker, 'revoked', revoker_out)
    send(scanner, f"BEGIN;\n{as_user(learner)}\n{scan_statement(token)}\nCOMMIT;")
    wait_until_blocked()
    send(revoker, 'COMMIT;\n\\q')
    assert finish(revoker)[2] == 0
    out, err, code = finish(scanner)
    assert code == 0 and 'result=revoked_token' in out, (out, err)
    assert counts(learner) == (0, 0, 0, 0)
    print('PASS: scan racing revocation waits and is rejected; no partial state')

    # 4. Deactivation racing a scan.
    token = issue_token()
    learner = create_learner('deactivate-race')
    deactivator, scanner = session(), session()
    processes.extend([deactivator, scanner])
    deactivator_out = []
    send(deactivator, f"BEGIN;\nUPDATE public.users SET is_active = false WHERE id = '{learner}';\n\\echo locked")
    ready(deactivator, 'locked', deactivator_out)
    send(scanner, f"BEGIN;\n{as_user(learner)}\n{scan_statement(token)}\nCOMMIT;")
    wait_until_blocked()
    send(deactivator, 'COMMIT;\n\\q')
    assert finish(deactivator)[2] == 0
    out, err, code = finish(scanner)
    assert code == 0 and 'result=inactive_account' in out, (out, err)
    assert counts(learner) == (0, 0, 0, 0)
    print('PASS: scan racing deactivation waits and is rejected')

    # 5. Different learners, same QR, at different times; repeats keep times.
    token = issue_token()
    staggered = [create_learner(f'staggered-{index}') for index in range(3)]
    for learner in staggered:
        assert scan_once(learner, token) == 'result=completed'
        time.sleep(1.1)
    first_times = [row(learner)[1] for learner in staggered]
    assert first_times == sorted(first_times) and len(set(first_times)) == 3, first_times
    for learner in staggered:
        method, scanned, _manual, granted, status, completion, completed, _ = row(learner)
        assert (method, status, completion) == ('qr', 'completed', 'qr_attendance') and scanned == granted == completed
    for learner in staggered:
        assert scan_once(learner, token) == 'result=already_attended'
    assert [row(learner)[1] for learner in staggered] == first_times, 'repeat scans changed check-in times'
    assert all(audit_count(l, 'session_attendance_recorded') == 1 and audit_count(l, 'module_completed') == 1 for l in staggered)
    assert sql(f"SELECT count(*) FROM public.session_qr_tokens WHERE session_id = '{session_id}' AND revoked_at IS NULL") == '1'
    print('PASS: 3 learners scan the same QR at different times: individual check-in times, repeats preserve them, QR stays live')

    # 6. Many different learners scanning the same QR concurrently.
    crowd = [create_learner(f'crowd-{index}') for index in range(10)]
    with ThreadPoolExecutor(max_workers=10) as pool:
        outcomes = list(pool.map(lambda learner: scan_once(learner, token), crowd))
    assert outcomes == ['result=completed'] * 10, outcomes
    assert all(counts(learner) == (1, 1, 1, 1) for learner in crowd)
    print('PASS: 10 different learners scanning concurrently all complete individually')

    # 7. Manual attendance, then concurrent first QR scans.
    learner = create_learner('manual-then-scan')
    add_manual(learner)
    manual_time = row(learner)[2]
    assert row(learner)[:2] == ('manual', '') and manual_time
    time.sleep(0.2)
    with ThreadPoolExecutor(max_workers=6) as pool:
        outcomes = sorted(pool.map(lambda _: scan_once(learner, token), range(6)))
    assert outcomes == ['result=already_attended'] * 5 + ['result=completed'], outcomes
    method, scanned, manual, granted, status, completion, completed, _ = row(learner)
    assert (method, manual, status, completion) == ('qr', manual_time, 'completed', 'qr_attendance')
    assert scanned > manual_time and scanned == granted == completed
    assert audit_count(learner, 'session_attendance_recorded') == 2 and audit_count(learner, 'module_completed') == 1
    print('PASS: manual attendance does not block the first QR check-in; manual time kept, one completion')

    # 8. Manual completion vs QR scan race, both orders, with/without a progress row.
    for without_progress in (False, True):
        label = 'no progress row' if without_progress else 'existing progress row'
        for qr_first in (True, False):
            learner = create_learner(f'race-{int(qr_first)}-{int(without_progress)}')
            add_manual(learner)
            if without_progress:
                sql(f"DELETE FROM public.learner_progress WHERE learner_id = '{learner}'")
            if qr_first:
                first_out, second_out = race(learner, scan_statement(token), manager, complete_statement(learner))
                assert 'result=completed' in first_out and 'changed=false' in second_out, (first_out, second_out)
                expected = ('qr_attendance', '')
            else:
                first_out, second_out = race(manager, complete_statement(learner), learner, scan_statement(token))
                assert 'changed=true' in first_out and 'result=attended_previously_completed' in second_out, (first_out, second_out)
                expected = ('manual_admin', manager)
            method, scanned, _manual, granted, status, completion, completed, marked_by = row(learner)
            assert (status, completion, marked_by) == ('completed', *expected), row(learner)
            assert method == 'qr' and scanned, 'QR check-in time is still recorded'
            assert (granted == completed) if qr_first else (granted == '' and completed < scanned)
            assert audit_count(learner, 'module_completed') == 1
            winner = 'QR' if qr_first else 'manual'
            print(f'PASS: {winner} completion wins the race ({label}); loser leaves time and provenance untouched')
    # 9. Cancelling / ending a session while a scan is in flight (own sessions).
    for final_status in ('cancelled', 'completed'):
        extra = new_id()
        extra_sessions.append(extra)
        sql(f"""INSERT INTO public.curriculum_sessions (id, module_id, title, starts_at, ends_at, status, created_by)
          VALUES ('{extra}', '{module}', 'Race {final_status}', now() - interval '10 minutes', now() + interval '1 hour', 'active', '{manager}');
          INSERT INTO public.session_teachers (session_id, admin_id, assigned_by) VALUES ('{extra}', '{manager}', '{manager}');""")
        raw = secrets.token_urlsafe(32)
        sql(f"INSERT INTO public.session_qr_tokens (session_id, token_hash, valid_from, expires_at, created_by) VALUES "
            f"('{extra}', decode('{hashlib.sha256(raw.encode()).hexdigest()}', 'hex'), now() - interval '1 hour', now() + interval '1 hour', '{manager}')")
        # a) close first, scan waits -> rejected, nothing written
        learner = create_learner(f'close-first-{final_status}')
        closer_out, scan_out = race(manager, f"SELECT public.close_curriculum_session('{extra}', '{final_status}');", learner, scan_statement(raw))
        assert 'result=revoked_token' in scan_out or 'result=session_' in scan_out, scan_out
        assert counts(learner)[0] == 0, 'no attendance after the session closed'
        print(f'PASS: scan racing session {final_status} (close first) waits and is rejected; no partial state')
    # b) scan first, close waits -> scan fully committed, then the session closes
    extra = new_id()
    extra_sessions.append(extra)
    sql(f"""INSERT INTO public.curriculum_sessions (id, module_id, title, starts_at, ends_at, status, created_by)
      VALUES ('{extra}', '{module}', 'Race scan-first', now() - interval '10 minutes', now() + interval '1 hour', 'active', '{manager}');
      INSERT INTO public.session_teachers (session_id, admin_id, assigned_by) VALUES ('{extra}', '{manager}', '{manager}');""")
    raw = secrets.token_urlsafe(32)
    sql(f"INSERT INTO public.session_qr_tokens (session_id, token_hash, valid_from, expires_at, created_by) VALUES "
        f"('{extra}', decode('{hashlib.sha256(raw.encode()).hexdigest()}', 'hex'), now() - interval '1 hour', now() + interval '1 hour', '{manager}')")
    learner = create_learner('scan-first-close')
    scan_out, closer_out = race(learner, scan_statement(raw), manager, f"SELECT public.close_curriculum_session('{extra}', 'cancelled');")
    assert 'result=' in scan_out and sql(f"SELECT status FROM public.curriculum_sessions WHERE id = '{extra}'") == 'cancelled'
    assert sql(f"SELECT count(*) FROM public.session_attendances WHERE session_id = '{extra}' AND learner_id = '{learner}'") == '1'
    print('PASS: session cancelled while a scan is in flight: the scan commits whole, then the session closes')

    # 10. Editing the roster while a first scan is in flight: the edit waits, then is refused.
    extra = new_id()
    extra_sessions.append(extra)
    sql(f"""INSERT INTO public.curriculum_sessions (id, module_id, title, starts_at, ends_at, status, created_by)
      VALUES ('{extra}', '{module}', 'Race roster', now() - interval '10 minutes', now() + interval '1 hour', 'active', '{manager}');
      INSERT INTO public.session_teachers (session_id, admin_id, assigned_by) VALUES ('{extra}', '{manager}', '{manager}');""")
    raw = secrets.token_urlsafe(32)
    sql(f"INSERT INTO public.session_qr_tokens (session_id, token_hash, valid_from, expires_at, created_by) VALUES "
        f"('{extra}', decode('{hashlib.sha256(raw.encode()).hexdigest()}', 'hex'), now() - interval '1 hour', now() + interval '1 hour', '{manager}')")
    learner = create_learner('roster-race')
    editor = session()
    scanner = session()
    processes.extend([editor, scanner])
    scan_held = []
    send(scanner, f"BEGIN;\n{as_user(learner)}\n{scan_statement(raw)}\n\\echo held")
    ready(scanner, 'held', scan_held)
    send(editor, f"BEGIN;\n{as_user(manager)}\nSELECT public.update_curriculum_session('{extra}', 'Race roster', now() - interval '10 minutes', now() + interval '1 hour', ARRAY['{super_admin}','{manager}']::uuid[]);\nCOMMIT;")
    wait_until_blocked()
    send(scanner, 'COMMIT;\n\\q')
    assert finish(scanner)[2] == 0
    out, err, code = finish(editor)
    assert code != 0 and 'cannot be changed after attendance' in err, (out, err)
    assert sql(f"SELECT count(*) FROM public.session_teachers WHERE session_id = '{extra}'") == '1'
    print('PASS: roster edit racing a first scan waits, then is refused; provenance unchanged')
finally:
    for process in processes:
        if process.poll() is None:
            process.kill()
            process.wait()
    ids = "', '".join([super_admin, manager, *learners])
    sql(f"""
      DELETE FROM public.activity_logs WHERE user_id IN ('{ids}');
      DELETE FROM public.learner_progress WHERE learner_id IN ('{ids}');
      DELETE FROM public.curriculum_sessions WHERE id IN ('{"', '".join([session_id, *extra_sessions])}');
      DELETE FROM public.admin_permissions WHERE user_id IN ('{ids}');
      DELETE FROM public.module_teaching_permissions WHERE user_id IN ('{ids}');
      DELETE FROM public.modules WHERE id = '{module}';
      DELETE FROM public.modules WHERE id = '{track}';
      UPDATE public.users SET role = 'user' WHERE id = '{super_admin}';
      DELETE FROM auth.users WHERE id IN ('{ids}');
    """)
    print('Concurrency fixtures removed.')
