# GEMINI.md — AI Coding Assistant Context (Shepherd)

This file is the primary context document for Gemini CLI and any other AI coding assistant working on this project. Read this file completely before generating any code. All output must conform to the rules defined here and in `SKILLS.md`.

---

## Project Identity

**Project name:** Shepherd
**Full name:** Bible Study Progress Management System
**Purpose:** Church discipleship platform for managing Bible study progression, learner accountability, and teacher oversight.
**Not:** A general LMS. No courses, grades, or certificates. Only structured Bible study modules with progress tracking.

---

## Tech Stack (Mandatory — Do Not Substitute)

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router, Server Components, Server Actions) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Database | PostgreSQL via Supabase |
| Auth | Supabase Auth (email/password) |
| Storage | Supabase Storage (private bucket) |
| Validation | Zod |
| Drag & Drop | @dnd-kit/core + @dnd-kit/sortable |
| Forms | react-hook-form + @hookform/resolvers/zod |
| Dates | date-fns |
| Icons | lucide-react |
| Charts | recharts (for admin analytics) |
| Notifications | sonner (toast) |
| HTTP (external) | native fetch (no axios) |

**Do not introduce:** Redux, React Query, Prisma, tRPC, NextAuth, Axios, Lodash, Moment.js, or any alternative to the above without explicit approval.

---

## File Structure Context

```
shepherd/
├── app/
│   ├── (auth)/           -- login, register, reset-password (no sidebar)
│   ├── (app)/            -- all authenticated routes
│   │   ├── admin/        -- admin-only routes
│   │   ├── teacher/      -- teacher + admin routes
│   │   └── learner/      -- all role routes
│   └── api/              -- webhooks and signed-URL endpoint only
├── components/
│   ├── ui/               -- shadcn/ui primitives (auto-generated, do not edit)
│   ├── shared/           -- cross-role reusable components
│   ├── modules/          -- module-domain components
│   ├── learners/         -- learner-domain components
│   └── layout/           -- Sidebar, MobileNav, Header, UserMenu
├── lib/
│   ├── actions/          -- ALL server actions live here
│   ├── supabase/         -- client.ts, server.ts, middleware.ts
│   ├── whatsapp/         -- Meta Cloud API wrapper
│   ├── utils/            -- cn, date, format helpers
│   └── types/            -- database.types.ts (generated), app.types.ts
├── supabase/
│   ├── migrations/       -- SQL migration files
│   └── seed.sql
└── middleware.ts          -- session refresh + role-based route protection
```

---

## Core Type Definitions

Always import and use these types. Do not redefine them inline.

```typescript
// lib/types/app.types.ts

export type UserRole = 'admin' | 'teacher' | 'learner'

export type ModuleStatus = 'not_started' | 'in_progress' | 'completed'

export type ActivityEvent =
  | 'module_opened'
  | 'pdf_downloaded'
  | 'module_completed'
  | 'module_started'
  | 'user_login'
  | 'teacher_assigned'
  | 'teacher_unassigned'
  | 'module_created'
  | 'module_updated'
  | 'pdf_uploaded'

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export interface SessionUser {
  id: string
  email: string
  fullName: string | null
  role: UserRole
  avatarUrl: string | null
}
```

---

## Mandatory Patterns

### Pattern 1: Server Action Structure

Every server action must follow this exact pattern:

```typescript
'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { ActionResult } from '@/lib/types/app.types'

export async function exampleAction(input: ExampleInput): Promise<ActionResult<ExampleOutput>> {
  // 1. Authenticate
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return { success: false, error: 'Unauthenticated' }

  // 2. Authorize (check role)
  const { data: caller } = await supabase
    .from('users')
    .select('role')
    .eq('id', session.user.id)
    .single()
  if (!caller || caller.role !== 'admin') {
    return { success: false, error: 'Unauthorized' }
  }

  // 3. Validate input
  const parsed = exampleSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  // 4. Execute
  try {
    const { data, error } = await supabase
      .from('example_table')
      .insert(parsed.data)
      .select()
      .single()
    if (error) throw error

    // 5. Log activity
    await logEvent(session.user.id, 'example_event', 'example_table', data.id)

    // 6. Revalidate
    revalidatePath('/admin/example')

    return { success: true, data }
  } catch (err) {
    console.error('[exampleAction]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}
```

### Pattern 2: Page with Server-Side Data Fetch

```typescript
// app/(app)/admin/modules/page.tsx
import { getModules } from '@/lib/actions/modules.actions'
import { ModuleList } from '@/components/modules/ModuleList'
import { EmptyState } from '@/components/shared/EmptyState'

export default async function ModulesPage() {
  const modules = await getModules()

  if (modules.length === 0) {
    return <EmptyState title="No modules yet" description="Create your first Bible study module." />
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Modules</h1>
        {/* New module button — client component */}
      </div>
      <ModuleList initialModules={modules} />
    </div>
  )
}
```

### Pattern 3: Client Component with Server Action

```typescript
'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { markModuleComplete } from '@/lib/actions/progress.actions'
import { Button } from '@/components/ui/button'

interface MarkCompleteButtonProps {
  learnerId: string
  moduleId: string
}

export function MarkCompleteButton({ learnerId, moduleId }: MarkCompleteButtonProps) {
  const [isPending, startTransition] = useTransition()

  function handleClick() {
    startTransition(async () => {
      const result = await markModuleComplete(learnerId, moduleId)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success('Module marked as complete.')
    })
  }

  return (
    <Button onClick={handleClick} disabled={isPending} size="sm">
      {isPending ? 'Saving...' : 'Mark Complete'}
    </Button>
  )
}
```

### Pattern 4: Supabase Server Client

```typescript
// lib/supabase/server.ts
import { createServerClient as createClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/lib/types/database.types'

export function createServerClient() {
  const cookieStore = cookies()
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) { return cookieStore.get(name)?.value },
        set(name, value, options) { cookieStore.set({ name, value, ...options }) },
        remove(name, options) { cookieStore.set({ name, value: '', ...options }) },
      },
    }
  )
}
```

---

## Rules for Code Generation

1. **Never generate `any` types.** Use `unknown`, proper generics, or imported types.
2. **Never use `.block()`, synchronous Supabase calls, or `await` inside render.** All async work happens in Server Components or useEffect-free hooks.
3. **Never write inline SQL strings.** All queries go through the Supabase JS client.
4. **Never expose `SUPABASE_SERVICE_ROLE_KEY` in client-side code.** It must only appear in server-side files and never in `NEXT_PUBLIC_` variables.
5. **Every form must use Zod + react-hook-form.** No uncontrolled forms, no manual `event.target.value`.
6. **Every mutation must return `ActionResult`.** Never throw errors to the client.
7. **Every list component must handle empty and loading states.** Use `<EmptyState />` and shadcn `<Skeleton />`.
8. **Mobile-first CSS.** Write base styles for mobile, then add `md:` and `lg:` breakpoints.
9. **No direct DOM manipulation.** No `document.getElementById`, no `useRef` for value access.
10. **Use `cn()` for conditional Tailwind classes.** Never string concatenation.
11. **Activity logging is not optional.** Every state-changing action must call `logEvent()`.
12. **Revalidate after every mutation.** Call `revalidatePath()` for affected routes.

---

## Database Table Quick Reference

| Table | Purpose | Key Columns |
|---|---|---|
| `users` | Mirrors auth.users; stores role | `id, email, role, is_active, deleted_at` |
| `learner_profiles` | Extended learner data | `user_id, cohort_label, whatsapp_opt_in` |
| `teacher_assignments` | Teacher-learner relationships | `teacher_id, learner_id, is_active` |
| `modules` | Bible study module definitions | `title, module_order, is_published, deleted_at` |
| `module_versions` | PDF version history per module | `module_id, storage_path, is_current, version` |
| `learner_progress` | Per-learner per-module status | `learner_id, module_id, status, completed_at, marked_by` |
| `activity_logs` | Immutable audit trail | `user_id, event, entity_type, entity_id, metadata` |
| `whatsapp_logs` | WhatsApp delivery tracking | `recipient_id, template_name, status, wa_message_id` |

---

## RLS Mental Model

When writing queries, always ask: "Which user is executing this, and what is their role?"

| Caller | Can query | Cannot query |
|---|---|---|
| Learner | Own `users` row, own `learner_progress`, published `modules` | Other learners, unpublished modules |
| Teacher | Own `users` row, assigned learners' `users` rows + progress | Unassigned learners |
| Admin | All rows on all tables | Nothing (full access) |

RLS enforces this at the database level. Server actions also enforce it at the application level (defense in depth).

---

## WhatsApp Integration Context

- Meta Cloud API endpoint: `POST https://graph.facebook.com/v19.0/{PHONE_NUMBER_ID}/messages`
- Auth: Bearer token from `WHATSAPP_ACCESS_TOKEN` env var
- Templates must be pre-approved in the Meta Business Manager
- All sends must be logged to `whatsapp_logs` before the API call
- Delivery webhooks arrive at `POST /api/webhooks/whatsapp`
- Webhook verification arrives at `GET /api/webhooks/whatsapp` (return `hub.challenge`)

Template names in use:
- `shepherd_welcome` — onboarding (parameter: learner first name)
- `shepherd_study_note` — note distribution (parameters: learner first name, module title)

---

## What Gemini Should Ask Before Generating Code

Before generating any non-trivial component or server action, verify:

1. **Which route does this live in?** (`/admin/`, `/teacher/`, `/learner/`)
2. **Which roles can access it?** (Admin only? Teacher + Admin? All roles?)
3. **What database tables does it touch?** (Check the table reference above)
4. **Does it need activity logging?** (Any state change → yes)
5. **Does it need `revalidatePath`?** (Any mutation → yes)
6. **Is it a Server Component or Client Component?** (Default: Server unless interactivity needed)

---

## Common Mistakes to Avoid

| Mistake | Correct Approach |
|---|---|
| `'use client'` on a page that only fetches data | Remove it; use Server Component |
| Calling a server action directly in render | Call in event handler or useTransition |
| Storing signed URLs in the database | Generate on demand in the signed-URL API route |
| Using `supabase.auth.admin` in a client component | Admin operations belong in server actions only |
| Returning error details from Supabase directly to client | Sanitize: return generic message, log full error server-side |
| Creating a new Supabase client instance per query | Create once per server action file at the top |
| Forgetting `revalidatePath` after a mutation | Always revalidate affected routes |
| Using `console.log` in production code | Use structured logging: `console.error('[actionName]', err)` |
| Not checking `whatsapp_opt_in` before sending | Always check before sending WhatsApp messages |
| Soft-deleted modules appearing in learner view | Always add `.is('deleted_at', null)` filter |

---

## Supabase Storage Conventions

- **Bucket name:** `study-notes` (private)
- **Path format:** `modules/{moduleId}/{version}/{fileName}`
- **Access:** Always via signed URL; never expose raw storage URLs
- **Upload:** Direct from client using a presigned upload URL from the server
- **Deletion:** When replacing a PDF, mark old version `is_current = false`; do not delete storage objects (preserves version history)

---

## Reminders When Generating SQL Migrations

- Prefix files with timestamp: `YYYYMMDDHHMMSS_description.sql`
- Enable RLS immediately after creating a table: `ALTER TABLE x ENABLE ROW LEVEL SECURITY;`
- Add `created_at` and `updated_at` to every mutable table
- Use `gen_random_uuid()` for UUIDs, not `uuid_generate_v4()`
- Add indexes on all foreign key columns and commonly filtered columns
- Use `TEXT` not `VARCHAR(n)` — PostgreSQL handles them identically
- Use `TIMESTAMPTZ` not `TIMESTAMP` — always store timezone-aware datetimes
- Soft delete pattern: add `deleted_at TIMESTAMPTZ` column; filter with `.is('deleted_at', null)`