# SKILLS.md — Developer Conventions & Patterns (Shepherd)

This document defines the conventions, patterns, and architectural rules for the Shepherd codebase. All contributors and AI coding assistants must follow these rules. Do not deviate without a documented architectural decision record (ADR).

---

## 1. TypeScript Rules

### 1.1 No `any`
Never use `any`. Use `unknown` if the type is genuinely unknown, then narrow it.

```typescript
// ❌ BAD
const data: any = response.data

// ✅ GOOD
const data: unknown = response.data
if (typeof data === 'object' && data !== null && 'id' in data) { ... }
```

### 1.2 Prefer explicit return types on server actions and utility functions

```typescript
// ✅ Always type server action returns
export async function getModules(): Promise<Module[]> { ... }

// ✅ For server actions that mutate, return an ActionResult
export async function createModule(data: CreateModuleInput): Promise<ActionResult<Module>> { ... }
```

### 1.3 ActionResult pattern for all mutations

```typescript
// lib/types/app.types.ts
export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }
```

### 1.4 Zod for all user input

Every form submission must be validated with Zod before touching the database.

```typescript
const createModuleSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  category: z.string().optional(),
  tags: z.array(z.string()).default([]),
  estimatedMinutes: z.number().int().positive().optional(),
  isPublished: z.boolean().default(false),
})
```

---

## 2. Supabase Conventions

### 2.1 Always use the server client for mutations

Never use the browser client in Server Actions or API Routes. Browser clients trust the user's JWT; service-role or server clients must be used for admin operations.

```typescript
// ✅ In a Server Action
import { createServerClient } from '@/lib/supabase/server'
const supabase = createServerClient()

// ❌ NEVER in a Server Action
import { createBrowserClient } from '@/lib/supabase/client'
```

### 2.2 Always handle Supabase errors

```typescript
// ✅ GOOD
const { data, error } = await supabase.from('modules').select('*')
if (error) throw new Error(`Failed to fetch modules: ${error.message}`)
return data

// ❌ BAD — silently ignores errors
const { data } = await supabase.from('modules').select('*')
return data
```

### 2.3 Use generated types, never raw strings for table names

```typescript
import type { Database } from '@/lib/types/database.types'
type Module = Database['public']['Tables']['modules']['Row']
```

### 2.4 Regenerate types after every schema change

```bash
npx supabase gen types typescript --project-id <ref> > lib/types/database.types.ts
```

### 2.5 Signed URLs — never store them

Signed URLs must be generated on demand and never stored in the database or returned as part of a cached fetch. They have a 60-minute TTL.

```typescript
// ✅ Generate fresh on each request
const { data, error } = await supabase.storage
  .from('study-notes')
  .createSignedUrl(storagePath, 60 * 60) // 1 hour
```

---

## 3. Server Action Conventions

### 3.1 All Server Actions must be in `lib/actions/`

Never define `'use server'` inline inside a component file. All server actions live in dedicated action modules.

### 3.2 Always authenticate inside the action

Do not rely solely on middleware for auth. Validate the session inside every server action that reads or mutates protected data.

```typescript
export async function markModuleComplete(learnerId: string, moduleId: string): Promise<ActionResult> {
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return { success: false, error: 'Unauthenticated' }

  // Fetch caller's role
  const { data: caller } = await supabase
    .from('users')
    .select('role')
    .eq('id', session.user.id)
    .single()

  if (!caller || !['admin', 'teacher'].includes(caller.role)) {
    return { success: false, error: 'Unauthorized' }
  }

  // ... proceed
}
```

### 3.3 Revalidate after mutations

```typescript
import { revalidatePath } from 'next/cache'

// After a successful mutation:
revalidatePath('/admin/modules')
revalidatePath(`/admin/modules/${moduleId}`)
```

### 3.4 Activity logging is mandatory for key mutations

Every state-changing action on progress, modules, and assignments must emit an activity log.

```typescript
await logEvent(session.user.id, 'module_completed', 'module', moduleId, {
  learnerId,
  markedBy: session.user.id,
})
```

---

## 4. Component Conventions

### 4.1 Client vs. Server Components

- Default to **Server Components** for data-fetching pages
- Use `'use client'` only when you need: event handlers, useState, useEffect, browser APIs, or third-party libraries that require a browser context
- Never fetch data in a Client Component — pass data down as props from Server Components

```typescript
// ✅ GOOD — Server Component fetches, Client Component handles interaction
// app/(app)/admin/modules/page.tsx (server)
export default async function ModulesPage() {
  const modules = await getModules()
  return <ModuleList initialModules={modules} />
}

// components/modules/ModuleList.tsx (client)
'use client'
export function ModuleList({ initialModules }: { initialModules: Module[] }) {
  const [modules, setModules] = useState(initialModules)
  // ... drag-and-drop logic
}
```

### 4.2 Props interfaces — always named and exported

```typescript
// ✅
export interface StatCardProps {
  label: string
  value: number | string
  icon: LucideIcon
  trend?: { value: number; direction: 'up' | 'down' }
}

export function StatCard({ label, value, icon: Icon, trend }: StatCardProps) { ... }
```

### 4.3 Never hardcode colors — use Tailwind semantic tokens

```typescript
// ❌ BAD
<span className="text-[#4F46E5]">

// ✅ GOOD — use the palette from design system
<span className="text-indigo-600">
```

### 4.4 Loading and empty states are mandatory

Every list or data-fetching component must handle:
- Loading state → `<Skeleton />` from shadcn
- Empty state → `<EmptyState />` with a descriptive message
- Error state → show an error card, not a white screen

### 4.5 Forms must use shadcn Form + react-hook-form + Zod

```typescript
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Form, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
```

---

## 5. File & Folder Naming

| Type | Convention | Example |
|---|---|---|
| Page files | `page.tsx` | `app/(app)/admin/page.tsx` |
| Layout files | `layout.tsx` | `app/(app)/layout.tsx` |
| Component files | PascalCase | `ModuleCard.tsx` |
| Action files | camelCase with `.actions.ts` suffix | `modules.actions.ts` |
| Utility files | camelCase | `date.ts`, `cn.ts` |
| Type files | camelCase with `.types.ts` suffix | `app.types.ts` |
| SQL migration files | timestamp prefix | `20260101000001_create_users.sql` |

---

## 6. Styling Conventions

### 6.1 Use `cn()` utility for conditional classes

```typescript
import { cn } from '@/lib/utils/cn'

<div className={cn(
  'rounded-xl border border-slate-200 bg-white p-6 shadow-sm',
  isActive && 'border-indigo-300 ring-1 ring-indigo-200'
)} />
```

### 6.2 Never use inline `style` for layout — use Tailwind

```typescript
// ❌ BAD
<div style={{ marginTop: '24px', display: 'flex' }}>

// ✅ GOOD
<div className="mt-6 flex">
```

### 6.3 Responsive classes follow mobile-first order

```typescript
// ✅ mobile → tablet → desktop
<div className="flex flex-col gap-4 md:flex-row md:gap-6 lg:gap-8">
```

---

## 7. Error Handling

### 7.1 Server Actions — always return ActionResult, never throw to client

```typescript
// ✅ GOOD
export async function deleteModule(id: string): Promise<ActionResult> {
  try {
    // ... db call
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[deleteModule]', err)
    return { success: false, error: 'Failed to delete module.' }
  }
}
```

### 7.2 Client components — handle ActionResult and show toast

```typescript
const result = await deleteModule(id)
if (!result.success) {
  toast.error(result.error)
  return
}
toast.success('Module deleted.')
router.refresh()
```

### 7.3 Never expose internal error messages to the client

Sanitize database or system errors before returning them in ActionResult.error.

---

## 8. Git Conventions

### 8.1 Branch naming

```
feature/<ticket>-<short-description>   -- new functionality
fix/<ticket>-<short-description>       -- bug fixes
chore/<ticket>-<short-description>     -- tooling, config, deps
db/<ticket>-<short-description>        -- schema migrations only
```

### 8.2 Commit message format (Conventional Commits)

```
feat(modules): add drag-and-drop reorder
fix(auth): handle expired session in middleware
chore(deps): upgrade supabase-js to 2.x
db(schema): add whatsapp_logs table
```

### 8.3 PR rules
- Every PR must pass: `npm run lint && npm run typecheck && npm run build`
- No direct commits to `main`
- Migrations must be reviewed by at least one other developer

---

## 9. Security Checklist

Before merging any PR, verify:

- [ ] `SUPABASE_SERVICE_ROLE_KEY` is never referenced in client-side code or `NEXT_PUBLIC_` variables
- [ ] All server actions validate the session and caller's role
- [ ] RLS is enabled on any new table added to the schema
- [ ] No raw SQL with string interpolation (always use parameterized Supabase queries)
- [ ] Signed URLs have appropriate TTL (≤ 1 hour for PDF downloads)
- [ ] WhatsApp webhook verifies the `hub.verify_token` before processing

---

## 10. Testing Conventions (Future)

When the test suite is set up, follow these patterns:
- Unit tests for all Zod schemas and utility functions (`lib/utils/`)
- Integration tests for server actions using Supabase local dev
- E2E tests (Playwright) for auth flows and critical learner paths
- Test file colocation: `modules.actions.test.ts` next to `modules.actions.ts`