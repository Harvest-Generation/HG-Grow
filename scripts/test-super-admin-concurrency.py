"""Exercise the actual guard migration in an isolated disposable local database."""
import os
from pathlib import Path
import select
import subprocess
import time
from urllib.parse import urlparse, urlunparse
import uuid

url = os.environ.get('LOCAL_TEST_DATABASE_URL', 'postgresql://postgres:postgres@127.0.0.1:54322/postgres')
parsed = urlparse(url)
assert parsed.hostname in ('127.0.0.1', 'localhost'), 'Local database only'
name = 'phase1_guard_' + uuid.uuid4().hex
isolated = urlunparse(parsed._replace(path='/' + name))

def sql(statement, target=isolated):
    return subprocess.run(['psql', target, '-XAt', '-v', 'ON_ERROR_STOP=1', '-c', statement],
                          text=True, capture_output=True, check=True).stdout

def session():
    return subprocess.Popen(['psql', isolated, '-XAt', '-v', 'ON_ERROR_STOP=1'],
                            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            text=True, bufsize=1)

def send(process, statement):
    process.stdin.write(statement + '\n')
    process.stdin.flush()

def ready(process, marker):
    # \\echo is flushed by psql; a bounded wait prevents a hung regression test.
    deadline = time.monotonic() + 10
    output = b''
    while time.monotonic() < deadline:
        if select.select([process.stdout], [], [], 0.2)[0]:
            output += os.read(process.stdout.fileno(), 4096)
            if marker in output.decode().splitlines():
                return
        if process.poll() is not None:
            raise AssertionError(process.stderr.read())
    raise TimeoutError(marker)

created = False
processes = []
try:
    sql('CREATE DATABASE ' + name, url)
    created = True
    sql('''CREATE TABLE public.users(id integer PRIMARY KEY, role text NOT NULL,
      is_active boolean NOT NULL DEFAULT true, deleted_at timestamptz);
      INSERT INTO public.users(id,role) VALUES(1,'super_admin'),(2,'super_admin');
      CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger LANGUAGE plpgsql AS $$BEGIN RETURN; END$$;
      CREATE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NEW; END$$;''')
    sql(Path('supabase/migrations/20260927141654_guard_last_super_admin.sql').read_text())
    for isolation in ('READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE'):
        sql("UPDATE public.users SET role='super_admin'")
        first, second = session(), session()
        processes.extend([first, second])
        send(first, "BEGIN; UPDATE public.users SET role='admin' WHERE id=1;\n\\echo locked")
        ready(first, 'locked')
        # Establish the competing transaction's snapshot while removal #1 is uncommitted.
        send(second, f'BEGIN ISOLATION LEVEL {isolation}; SELECT count(*) FROM public.users;\n\\echo snapshot')
        ready(second, 'snapshot')
        send(second, "UPDATE public.users SET role='admin' WHERE id=2; COMMIT;")
        send(first, 'COMMIT;\n\\q')
        first.wait(timeout=10)
        assert first.returncode == 0, first.stderr.read()
        second.wait(timeout=10)
        error = second.stderr.read()
        assert second.returncode != 0, 'Both removals committed!'
        assert 'last active Super Admin' in error or 'could not serialize' in error, error
        assert sql("SELECT count(*) FROM public.users WHERE role='super_admin' AND is_active").strip() == '1'
        assert sql('SELECT active_super_admins FROM app_private.authorization_state').strip() == '1'
        print(f'PASS: concurrent removals preserve one Super Admin at {isolation}')
finally:
    for process in processes:
        if process.poll() is None:
            process.kill()
            process.wait()
    if created:
        sql('DROP DATABASE ' + name + ' WITH (FORCE)', url)
        print('Disposable database removed.')
