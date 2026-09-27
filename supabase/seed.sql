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

-- Modules
INSERT INTO public.modules (title, description, category, module_order, estimated_minutes, is_published) VALUES
  ('Who Is God?',       'Introduction to the nature and character of God.',     'Foundations', 1, 45, TRUE),
  ('The Gospel',        'Understanding salvation, grace, and the cross.',        'Foundations', 2, 60, TRUE),
  ('Prayer & Worship',  'Developing a personal prayer and worship life.',        'Discipleship', 3, 45, TRUE),
  ('The Holy Spirit',   'The person and work of the Holy Spirit.',               'Discipleship', 4, 60, TRUE),
  ('Church & Community','Understanding the role of the local church.',           'Community',   5, 30, TRUE);

-- Explicit grants for the local demonstration Admin only (not a production backfill).
INSERT INTO public.admin_permissions (user_id, permission, granted_by) VALUES
  ('00000000-0000-0000-0000-000000000002', 'manage_sessions', '00000000-0000-0000-0000-000000000001');
INSERT INTO public.module_teaching_permissions (user_id, module_id, granted_by)
SELECT '00000000-0000-0000-0000-000000000002', id, '00000000-0000-0000-0000-000000000001'
FROM public.modules;
