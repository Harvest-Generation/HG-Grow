# SPEC.md — Bible Study Progress Management System

**Project codename:** `shepherd`
**Full name:** Bible Study Progress Management System
**Version:** 1.0.0
**Last updated:** 2026-05-23
**Author:** Engineering Team

---

## 1. Product Overview

Shepherd is a discipleship-focused web application for managing Bible study progression within a church community. It is not a learning management system (LMS) in the traditional sense — it is a spiritual accountability and progress tracking tool designed for:

- Non-technical church volunteers managing learner cohorts
- Teachers overseeing small groups of assigned learners
- Learners progressing through structured Bible study modules at their own pace
- Administrators monitoring platform health and driving engagement

The system replaces manual tracking (WhatsApp threads, Google Sheets, physical registers) with a structured, role-aware digital workflow.

---

## 2. User Roles & Permissions Matrix

| Feature | Admin | Teacher | Learner |
|---|---|---|---|
| View own dashboard | ✅ | ✅ | ✅ |
| View all learners | ✅ | ❌ | ❌ |
| View assigned learners only | ✅ | ✅ | ❌ |
| View own progress | ✅ | ✅ | ✅ |
| Create/edit/delete modules | ✅ | ❌ | ❌ |
| Reorder modules | ✅ | ❌ | ❌ |
| Upload/replace PDFs | ✅ | ❌ | ❌ |
| Manually mark module completion | ✅ | ✅ | ❌ |
| Assign teachers to learners | ✅ | ❌ | ❌ |
| Trigger WhatsApp note delivery | ✅ | ❌ | ❌ |
| View activity logs (all) | ✅ | ❌ | ❌ |
| View activity logs (assigned learners) | ✅ | ✅ | ❌ |
| View own activity logs | ✅ | ✅ | ✅ |
| Access analytics dashboard | ✅ | ❌ | ❌ |
| View/download PDFs | ✅ | ✅ | ✅ |
| Manage user accounts | ✅ | ❌ | ❌ |

---

## 3. Authentication & Session Management

### 3.1 Authentication Method
- Supabase Auth with email/password strategy
- No OAuth/social login in v1 (future scope)
- Email confirmation required on registration

### 3.2 Session Handling
- JWT-based sessions via Supabase
- Middleware-enforced route protection in Next.js
- Server-side session validation on all protected pages and Server Actions
- Roles stored in `public.users.role` column; loaded on session hydration
- Separate middleware logic per role prefix: `/admin/*`, `/teacher/*`, `/learner/*`

### 3.3 Registration Flow
1. User submits email + password via registration form
2. Supabase creates auth user
3. A trigger fires on `auth.users` insert to create a corresponding row in `public.users` with default role `learner`
4. Admin manually upgrades role as needed
5. On role change, learner profile or teacher record is created by a server action

### 3.4 Password Reset
- Standard Supabase email-based password reset flow
- Reset link redirects to `/auth/reset-password`

---

## 4. Database Schema

### 4.1 Core Tables

```sql
-- Mirrors auth.users; all app logic references this table
CREATE TABLE public.users (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL UNIQUE,
  full_name   TEXT,
  phone       TEXT,                        -- for WhatsApp delivery
  role        TEXT NOT NULL DEFAULT 'learner' CHECK (role IN ('admin', 'teacher', 'learner')),
  avatar_url  TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at  TIMESTAMPTZ,                 -- soft delete
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.learner_profiles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  baptism_date    DATE,
  cohort_label    TEXT,                    -- e.g. "2025 Class A"
  notes           TEXT,                    -- private teacher/admin notes
  whatsapp_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.teacher_assignments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  learner_id  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  assigned_by UUID REFERENCES public.users(id),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (teacher_id, learner_id)
);
```

### 4.2 Module Tables

```sql
CREATE TABLE public.modules (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title               TEXT NOT NULL,
  description         TEXT,
  category            TEXT,
  tags                TEXT[] DEFAULT '{}',
  module_order        INTEGER NOT NULL DEFAULT 0,
  estimated_minutes   INTEGER,             -- estimated completion time
  is_published        BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at          TIMESTAMPTZ,
  created_by          UUID REFERENCES public.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.module_versions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id     UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  version       INTEGER NOT NULL DEFAULT 1,
  storage_path  TEXT NOT NULL,             -- Supabase Storage path
  file_name     TEXT NOT NULL,
  file_size     BIGINT,
  uploaded_by   UUID REFERENCES public.users(id),
  is_current    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 4.3 Progress Tables

```sql
CREATE TABLE public.learner_progress (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  module_id       UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'not_started'
                    CHECK (status IN ('not_started', 'in_progress', 'completed')),
  started_at      TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  marked_by       UUID REFERENCES public.users(id),  -- teacher/admin who marked complete
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (learner_id, module_id)
);
```

### 4.4 Activity & Audit Tables

```sql
CREATE TYPE activity_event AS ENUM (
  'module_opened',
  'pdf_downloaded',
  'module_completed',
  'module_started',
  'user_login',
  'teacher_assigned',
  'teacher_unassigned',
  'module_created',
  'module_updated',
  'pdf_uploaded'
);

CREATE TABLE public.activity_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  event       activity_event NOT NULL,
  entity_type TEXT,                        -- 'module', 'user', etc.
  entity_id   UUID,
  metadata    JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activity_logs_user_id ON public.activity_logs(user_id);
CREATE INDEX idx_activity_logs_created_at ON public.activity_logs(created_at DESC);
```

### 4.5 WhatsApp Tables

```sql
CREATE TYPE whatsapp_status AS ENUM ('pending', 'sent', 'failed', 'delivered');

CREATE TABLE public.whatsapp_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id  UUID NOT NULL REFERENCES public.users(id),
  phone_number  TEXT NOT NULL,
  template_name TEXT NOT NULL,
  payload       JSONB NOT NULL DEFAULT '{}',
  status        whatsapp_status NOT NULL DEFAULT 'pending',
  wa_message_id TEXT,                      -- returned by Meta API
  error_message TEXT,
  sent_at       TIMESTAMPTZ,
  delivered_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 4.6 Key Indexes

```sql
CREATE INDEX idx_learner_progress_learner ON public.learner_progress(learner_id);
CREATE INDEX idx_learner_progress_module ON public.learner_progress(module_id);
CREATE INDEX idx_teacher_assignments_teacher ON public.teacher_assignments(teacher_id);
CREATE INDEX idx_teacher_assignments_learner ON public.teacher_assignments(learner_id);
CREATE INDEX idx_modules_order ON public.modules(module_order) WHERE deleted_at IS NULL;
CREATE INDEX idx_modules_category ON public.modules(category) WHERE deleted_at IS NULL;
```

---

## 5. Row Level Security (RLS) Policies

### 5.1 users table

```sql
-- Users can read their own row
CREATE POLICY "users: read own" ON public.users
  FOR SELECT USING (auth.uid() = id);

-- Admins can read all users
CREATE POLICY "users: admin read all" ON public.users
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
  );

-- Teachers can read their assigned learners
CREATE POLICY "users: teacher read assigned" ON public.users
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.teacher_assignments
      WHERE teacher_id = auth.uid() AND learner_id = users.id AND is_active = TRUE
    )
  );
```

### 5.2 modules table

```sql
-- All authenticated users can read published modules
CREATE POLICY "modules: read published" ON public.modules
  FOR SELECT USING (auth.uid() IS NOT NULL AND is_published = TRUE AND deleted_at IS NULL);

-- Admins can do everything
CREATE POLICY "modules: admin all" ON public.modules
  USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));
```

### 5.3 learner_progress table

```sql
-- Learners see their own progress
CREATE POLICY "progress: learner own" ON public.learner_progress
  FOR SELECT USING (learner_id = auth.uid());

-- Teachers see progress of assigned learners
CREATE POLICY "progress: teacher assigned" ON public.learner_progress
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.teacher_assignments
      WHERE teacher_id = auth.uid() AND learner_id = learner_progress.learner_id AND is_active = TRUE
    )
  );

-- Admins see all
CREATE POLICY "progress: admin all" ON public.learner_progress
  USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));
```

### 5.4 Storage Policies

```sql
-- Only authenticated users can read from the 'study-notes' bucket
-- Only admins can upload/delete
CREATE POLICY "storage: authenticated read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'study-notes' AND auth.uid() IS NOT NULL);

CREATE POLICY "storage: admin write"
  ON storage.objects FOR INSERT
  USING (
    bucket_id = 'study-notes' AND
    EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
  );
```

---

## 6. Feature Specifications

### 6.1 Module Management

**Admin module list page (`/admin/modules`):**
- Table/card view of all modules (including unpublished)
- Drag-and-drop reorder (updates `module_order` via batch server action)
- Quick status toggle (published / draft)
- Inline search by title, filter by category/tags
- Bulk actions: publish, unpublish, delete

**Module create/edit form (`/admin/modules/[id]`):**
- Fields: title, description, category (select), tags (multi-input), estimated duration
- PDF upload zone — creates a new `module_versions` row and marks previous as `is_current = false`
- Version history panel — lists all past uploads with download links
- Save as draft vs. publish toggle

**Module version logic:**
- On each PDF upload, a new `module_versions` row is inserted
- Only one version per module can have `is_current = true`
- Signed URLs are generated on demand (not stored) for security

### 6.2 Progress Tracking

**Completion flow:**
1. Teacher or admin navigates to a learner's profile
2. Selects a module row
3. Clicks "Mark as Completed" — this triggers a server action that:
   - Updates `learner_progress.status` to `completed`
   - Sets `completed_at = NOW()`
   - Sets `marked_by = current user id`
   - Inserts an `activity_logs` row with `module_completed` event

**Learner-initiated progress (in_progress):**
- When a learner opens a module PDF for the first time, an `in_progress` record is upserted
- This is triggered from the client via a lightweight API route (not RPC) to avoid blocking PDF load

**Inactive learner detection:**
- A computed view or periodic check identifies learners where `activity_logs.created_at < NOW() - INTERVAL '7 days'`
- Surfaced on teacher and admin dashboards with a warning badge

### 6.3 Dashboards

**Learner dashboard (`/learner`):**
- Progress ring showing X of Y modules completed
- Module list: not started, in progress, completed (tabs or sections)
- Assigned teacher card with name + avatar
- Recent activity feed (last 5 events)
- "Continue" CTA linking to the next in-progress or not-started module

**Teacher dashboard (`/teacher`):**
- Learner list with completion percentage per learner
- Inline last-active date; highlight if >7 days
- Click-through to full learner profile
- Recent activity feed (all assigned learners)

**Admin dashboard (`/admin`):**
- Stat cards: total learners, active this week, inactive >7 days, modules published
- Completion analytics chart (bar: modules vs. completion rate)
- Average completion time per module
- Module drop-off table (which module has the most "in progress" with no recent activity)
- Teacher assignment summary
- Live activity feed (last 20 events, all users)

### 6.4 WhatsApp Integration

**Abstraction layer (`lib/whatsapp/`):**
- `sendMessage(recipientPhone, templateName, parameters)` — wraps Meta Cloud API call
- Writes a `whatsapp_logs` row with `pending` status before sending
- On success, updates row to `sent` with `wa_message_id`
- On failure, updates row to `failed` with `error_message`; eligible for manual retry

**Supported triggers (v1):**
- Onboarding welcome message (fires on first login after teacher assignment)
- Manual note distribution (admin triggers via button on module detail page)

**Template names (must be pre-approved in Meta):**
- `shepherd_welcome` — onboarding message
- `shepherd_study_note` — note distribution with module title parameter

**Admin trigger UI:**
- On `/admin/modules/[id]`, a "Send to Learners" button opens a confirmation modal
- Confirmation shows recipient count (learners assigned to this module's cohort)
- On confirm, queues WhatsApp messages for all opted-in learners

### 6.5 File Management

**Supabase Storage bucket:** `study-notes` (private)

**Upload flow:**
1. Admin selects PDF file in the module form
2. Client uploads directly to Supabase Storage using a signed upload URL
3. On upload success, server action creates a `module_versions` record
4. Previous `is_current` version is flipped to `false`

**Access flow:**
1. Learner clicks "View PDF"
2. Server action generates a signed URL (60-minute expiry) from `module_versions.storage_path`
3. URL returned to client; PDF opens in embedded viewer or new tab

**File constraints:**
- Max file size: 50MB per PDF
- Allowed MIME: `application/pdf` only

---

## 7. UI/UX Specifications

### 7.1 Design Language

- **Typography:** Inter (system fallback: ui-sans-serif)
- **Color palette:**
  - Primary: `indigo-600` / `indigo-700`
  - Surface: `white` / `slate-50`
  - Border: `slate-200`
  - Text primary: `slate-900`
  - Text muted: `slate-500`
  - Success: `emerald-600`
  - Warning: `amber-500`
  - Destructive: `red-600`
- **Border radius:** `rounded-xl` for cards, `rounded-lg` for inputs/buttons
- **Shadows:** `shadow-sm` default, `shadow-md` on hover/modals
- **Spacing:** 8px base unit; generous padding inside cards

### 7.2 Layout System

**Desktop (≥1024px):**
- Fixed sidebar (240px wide) with role-specific nav items
- Main content area with max-width container (`max-w-6xl`)
- Top header bar with user avatar + role badge

**Mobile (<1024px):**
- Hamburger menu opens slide-in drawer
- Bottom navigation bar with 4–5 key destinations
- All tables degrade gracefully to card-based list views

### 7.3 Component Inventory

| Component | Description |
|---|---|
| `<StatCard />` | Icon + label + value + trend indicator |
| `<ProgressBar />` | Completion percentage with label |
| `<ModuleCard />` | Module title, category badge, status pill, CTA |
| `<LearnerRow />` | Avatar, name, progress %, last active, teacher |
| `<ActivityFeed />` | Scrollable list of timestamped events |
| `<PdfViewer />` | Iframe or embed wrapper with download button |
| `<ConfirmModal />` | Accessible dialog for destructive/important actions |
| `<DragHandle />` | Used in drag-and-drop module reorder list |
| `<EmptyState />` | Illustration + message for empty data states |
| `<RoleBadge />` | Color-coded pill for admin/teacher/learner |

### 7.4 Accessibility

- All interactive elements keyboard-navigable
- Focus rings visible on all focusable elements
- ARIA labels on icon-only buttons
- Color not used as the only differentiator (status uses icon + color + label)
- Form errors announced to screen readers via `aria-describedby`

---

## 8. API / Server Action Structure

All data mutations use **Next.js Server Actions** (not API Routes), unless the action needs to be called from a non-React context (e.g., a webhook).

### 8.1 Server Action Modules

```
lib/actions/
  auth.actions.ts         -- login, register, logout, resetPassword
  modules.actions.ts      -- createModule, updateModule, deleteModule, reorderModules, uploadPdf
  progress.actions.ts     -- markComplete, markInProgress, getProgressByLearner
  users.actions.ts        -- updateProfile, assignTeacher, unassignTeacher, toggleActive
  activity.actions.ts     -- logEvent, getActivityFeed
  whatsapp.actions.ts     -- sendOnboarding, triggerNoteDistribution, retryFailed
```

### 8.2 API Routes (Webhooks / Non-React Callers)

```
app/api/
  webhooks/whatsapp/route.ts    -- Meta delivery status webhook (updates whatsapp_logs)
  storage/signed-url/route.ts   -- Generates signed download URL (called from client)
```

---

## 9. Project Folder Structure

```
shepherd/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   └── reset-password/page.tsx
│   ├── (app)/
│   │   ├── admin/
│   │   │   ├── page.tsx                  -- admin dashboard
│   │   │   ├── modules/
│   │   │   │   ├── page.tsx              -- module list
│   │   │   │   └── [id]/page.tsx         -- module detail/edit
│   │   │   ├── users/page.tsx
│   │   │   ├── analytics/page.tsx
│   │   │   └── whatsapp/page.tsx
│   │   ├── teacher/
│   │   │   ├── page.tsx                  -- teacher dashboard
│   │   │   └── learners/[id]/page.tsx    -- learner detail
│   │   └── learner/
│   │       ├── page.tsx                  -- learner dashboard
│   │       └── modules/[id]/page.tsx     -- module view
│   ├── api/
│   │   ├── webhooks/whatsapp/route.ts
│   │   └── storage/signed-url/route.ts
│   └── layout.tsx
├── components/
│   ├── ui/                               -- shadcn/ui primitives
│   ├── shared/                           -- StatCard, ActivityFeed, EmptyState, etc.
│   ├── modules/                          -- ModuleCard, ModuleForm, PdfViewer, etc.
│   ├── learners/                         -- LearnerRow, ProgressBar, etc.
│   └── layout/                           -- Sidebar, MobileNav, Header, etc.
├── lib/
│   ├── actions/                          -- server actions (see §8.1)
│   ├── supabase/
│   │   ├── client.ts                     -- browser client
│   │   ├── server.ts                     -- server client (cookies)
│   │   └── middleware.ts                 -- session refresh
│   ├── whatsapp/
│   │   ├── client.ts                     -- Meta API wrapper
│   │   └── templates.ts                  -- template definitions
│   ├── utils/
│   │   ├── date.ts
│   │   ├── format.ts
│   │   └── cn.ts                         -- clsx + twMerge helper
│   └── types/
│       ├── database.types.ts             -- Supabase generated types
│       └── app.types.ts                  -- domain-level types
├── middleware.ts                          -- route protection
├── supabase/
│   ├── migrations/                        -- SQL migration files
│   └── seed.sql
└── public/
```

---

## 10. Seed Data

```sql
-- Admin user (password: Admin@1234)
INSERT INTO public.users (id, email, full_name, role)
VALUES ('00000000-0000-0000-0000-000000000001', 'admin@shepherd.church', 'System Admin', 'admin');

-- Teacher
INSERT INTO public.users (id, email, full_name, role)
VALUES ('00000000-0000-0000-0000-000000000002', 'teacher@shepherd.church', 'Sarah Lim', 'teacher');

-- Learners
INSERT INTO public.users (id, email, full_name, role) VALUES
  ('00000000-0000-0000-0000-000000000003', 'john@example.com', 'John Tan', 'learner'),
  ('00000000-0000-0000-0000-000000000004', 'mary@example.com', 'Mary Wong', 'learner');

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
```

---

## 11. Environment Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server-side only, never exposed to client

# WhatsApp / Meta
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_WEBHOOK_VERIFY_TOKEN=

# App
NEXT_PUBLIC_APP_URL=https://shepherd.church
```

---

## 12. Future Scope (v2+)

| Feature | Notes |
|---|---|
| Quiz system | Add `quizzes`, `quiz_questions`, `learner_quiz_attempts` tables |
| Gamification | Badges, streaks, leaderboard — requires `achievements` table |
| Module prerequisites | `module_prerequisites` join table |
| Planning Center integration | OAuth + People API sync |
| AI study assistant | OpenAI/Anthropic API, scoped to module content |
| Push notifications | Web Push or Expo for mobile |
| Discussion system | Per-module comments with teacher moderation |
| Multi-campus support | Add `campuses` table; scope all records by campus |
| Offline support | Service Worker + IndexedDB caching for PDF access |