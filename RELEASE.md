# Shepherd Release Notes — v1.0.0 "Neutral Gallery"

This document outlines the verified working features and architectural standards implemented in the current build of the Shepherd platform.

---

## 1. User Experience & Visual Identity
- **Modern Gallery Aesthetic:** A high-end, neutral light-mode palette using sophisticated stone, paper-white, and charcoal tones.
- **Premium Typography:** Integrated **Instrument Serif** for editorial-grade headings and **Inter** for crisp functional text.
- **HCI Standard Layouts:** Optimized whitespace, progressive disclosure, and clear feedback loops across all dashboards.
- **Mobile Responsive:** Fully fluid layouts for Admin, Teacher, and Learner views with prioritized mobile metadata visibility.

## 2. Curriculum Management (Admin)
- **Unified Drafting Console:** Create modules and attach PDF manuscripts in a single, high-fidelity transaction.
- **Manuscript Versioning:** Automatic version tracking (v01, v02, etc.) for study materials with an archived history ledger.
- **Drag-and-Drop Reordering:** Visual curriculum organization with real-time sequence synchronization to the database.
- **Dynamic Categorization:** Admins can manage and create custom study labels (Categories) directly within the creation flow.
- **Management Console:** Dedicated module detail view with Live Preview, metadata configuration, and version history.

## 3. Teacher Oversight
- **Cohort Dashboard:** Real-time visibility into assigned learners, their active study areas, and overall mastery.
- **Journey Ledger:** A live activity feed tracking student progress, module starts, and material downloads.
- **Management Portal:** Detailed student profile views with historical progress tracking and completion toggles.

## 4. Learner Journey
- **Integrated PDF Viewer:** High-performance, native manuscript rendering with floating pagination controls (Next/Previous).
- **Mastery Visualization:** Visual progress tracking with percentage indicators and completion counts.
- **Persistent Progress:** Automatic tracking of "In Progress" and "Completed" states as learners engage with material.
- **Dynamic Routing:** Smart "Resume Study" logic that automatically directs learners to their next incomplete focus area.

## 5. Security & Technical Architecture
- **Secure Authentication:** Migrated to `supabase.auth.getUser()` for all server-side operations to ensure identity integrity.
- **Recursive RLS Protection:** Implemented `public.is_admin()` helper functions to prevent infinite security loops.
- **Storage Integrity:** Automated filename sanitization and unique timestamping to prevent storage conflicts.
- **Atomic Server Actions:** Consolidated logic in `modules.ts`, `learner.actions.ts`, and `teacher.actions.ts` with consistent `ActionResult` patterns.

## 6. Communication
- **WhatsApp Integration Infrastructure:** Core logic for distributing study notes to opted-in learners via Meta Cloud API templates.
- **Activity Logging:** Automated audit trail for all significant platform events (Module Creation, Publication, Completion).

---
**Build Status:** Stable
**Environment:** Production-Ready
