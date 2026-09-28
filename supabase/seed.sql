-- Admin user (password: Admin@1234)
-- Note: In a real seed, auth.users would need to be populated first or via Supabase Auth API
-- We'll insert directly into auth.users for local dev seeding if needed, 
-- but standard approach is to use the auth API or include a script for auth.users.
-- For local dev with Supabase CLI, we can insert into auth.users directly.

INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, raw_user_meta_data)
VALUES 
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'admin@shepherd.church', crypt('Admin@1234', gen_salt('bf')), NOW(), '{"full_name":"System Admin"}'),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'teacher@shepherd.church', crypt('Admin@1234', gen_salt('bf')), NOW(), '{"full_name":"Sarah Lim"}'),
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'john@example.com', crypt('Admin@1234', gen_salt('bf')), NOW(), '{"full_name":"John Tan"}'),
  ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'mary@example.com', crypt('Admin@1234', gen_salt('bf')), NOW(), '{"full_name":"Mary Wong"}');

-- Update the public.users roles since the trigger handles the insert but defaults to 'user'
UPDATE public.users SET role = 'super_admin' WHERE id = '00000000-0000-0000-0000-000000000001';
UPDATE public.users SET role = 'admin' WHERE id = '00000000-0000-0000-0000-000000000002';

-- Assign teacher to learners
INSERT INTO public.teacher_assignments (teacher_id, learner_id, assigned_by) VALUES
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001');

-- Tracks (parent_id IS NULL) and their Modules (leaf rows; sessions and
-- teaching grants always target Modules).
INSERT INTO public.modules (id, title, description, category, module_order, is_published) VALUES
  ('10000000-0000-0000-0000-000000000001', 'Foundations', 'The essentials of the faith.', 'Foundations', 1, TRUE),
  ('10000000-0000-0000-0000-000000000002', 'Discipleship', 'Growing as a follower of Jesus.', 'Discipleship', 2, TRUE);
INSERT INTO public.modules (id, parent_id, module_code, title, description, category, module_order, estimated_minutes, is_published) VALUES
  ('10000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000001', 'HG101', 'Salvation',        'Understanding salvation, grace, and the cross.', 'Foundations', 1, 60, TRUE),
  ('10000000-0000-0000-0000-000000000102', '10000000-0000-0000-0000-000000000001', 'HG102', 'Water Baptism',    'The meaning and practice of baptism.',           'Foundations', 2, 45, TRUE),
  ('10000000-0000-0000-0000-000000000103', '10000000-0000-0000-0000-000000000001', 'HG103', 'Holy Spirit',      'The person and work of the Holy Spirit.',       'Foundations', 3, 60, TRUE),
  ('10000000-0000-0000-0000-000000000201', '10000000-0000-0000-0000-000000000002', 'HG201', 'Prayer & Worship', 'Developing a personal prayer and worship life.', 'Discipleship', 1, 45, TRUE),
  ('10000000-0000-0000-0000-000000000202', '10000000-0000-0000-0000-000000000002', 'HG202', 'Church & Community', 'Understanding the role of the local church.', 'Discipleship', 2, 30, TRUE);

-- Explicit grants for the local demonstration Admin only (not a production
-- backfill): hosting plus the Foundations Modules, granted individually.
INSERT INTO public.admin_permissions (user_id, permission, granted_by) VALUES
  ('00000000-0000-0000-0000-000000000002', 'manage_sessions', '00000000-0000-0000-0000-000000000001');
INSERT INTO public.module_teaching_permissions (user_id, module_id, granted_by)
SELECT '00000000-0000-0000-0000-000000000002', id, '00000000-0000-0000-0000-000000000001'
FROM public.modules WHERE parent_id = '10000000-0000-0000-0000-000000000001';
