# Performance & Code Structure Audit

## 1. Performance Bottlenecks: Sequential Database Queries
Several key server actions are executing multiple independent database queries sequentially instead of in parallel. This leads to a "waterfall" effect, where the server must wait for each query to finish before starting the next.

- **`dashboard.actions.ts` (`getDashboardStats`)**: Runs **6** sequential queries to fetch total learners, active learners, progress, module analytics, teacher summaries, and recent activity. Wrapping these independent queries in `Promise.all` will drastically reduce the dashboard load time.
- **`learner.actions.ts` (`getLearnerDashboardData`)**: Runs sequential queries for published modules, learner progress, and teacher assignments. These can also be parallelized.

## 2. Next.js Build Warnings (Dynamic Server Usage)
During `npm run build`, Next.js throws several warnings regarding dynamic server usage in routes like `/learner`, `/learner/settings`, `/teacher/learners`, etc.

**Cause:** These routes (or the server actions they call during rendering) read `cookies()` (via Supabase auth) without explicitly opting the page into dynamic rendering. Next.js automatically bails out of static generation and treats them as dynamic, but it generates terminal warnings.

**Fix:** Add `export const dynamic = 'force-dynamic'` to the top of these `page.tsx` or `layout.tsx` files to explicitly declare them as dynamic routes and suppress the build warnings.

## 3. Code Structure & Maintainability
Overall, the codebase adheres well to the Next.js App Router and the rules outlined in `GEMINI.md` (e.g., Zod validation, Server Actions, shadcn/ui components). 

**Areas for improvement:**
- **Typescript `any` usage**: There are instances where `any` is being used to bypass type checking (e.g., `(row.users as any)?.full_name` in `dashboard.actions.ts`, and passing `modules as any[]` into `CurriculumManager` in `app/admin/modules/page.tsx`). You should ideally rely strictly on the Supabase generated database types.
- **Large Components**: `CurriculumManager.tsx` is nearly 450 lines long. It handles multiple Drag & Drop contexts for both Tracks and Lessons. Consider splitting `TrackItem` and `LessonItem` into their own separate component files to keep the main manager file clean.
