# Harvest Generation Release Notes — v2.0.0 "Cyan Insight"

This document outlines the major updates, rebranded features, AI integrations, and architectural enhancements implemented in the latest release of the Harvest Generation discipleship platform.

---

## 1. Rebranding & UI Overhaul
- **New Identity:** Transitioned from "Shepherd" to **Harvest Generation**.
- **Aesthetic Redesign:** Replaced the legacy purple/indigo scheme with a vibrant, modern **Blue/Cyan/Emerald** color palette.
- **Premium Geometry:** Introduced `rounded-full` and `rounded-[2.5rem]` styling globally across cards, buttons, and inputs for a friendly, high-end "glassmorphic" feel.
- **Unified Auth Portal:** Redesigned the login/signup experience to seamlessly toggle states without reloading, featuring the new dynamic gradients and Harvest Generation typography.
- **Subtle Interactions:** Polished micro-animations and toned down overly aggressive hover transitions for a smoother user experience.

## 2. Admin Oversight & Tracking Dashboard
- **Teacher-Learner Tracking System:** Introduced a new centralized tracking database and dashboard (`/admin/tracking`) that monitors exactly who is teaching whom.
- **Duration Metrics:** Automatically calculates and displays the active duration of the teacher-learner relationship (in days).
- **Automated Reminder Thresholds:** Admins can define custom `reminder_days` (e.g., 30 days). If a lesson receives no updates past this threshold, the system flags the relationship, prompting admins to follow up with the assigned teacher.

## 3. Universal AI Integrations
- **Vercel AI SDK Infrastructure:** Integrated the universal Vercel AI SDK, allowing seamless drop-in compatibility for multiple models (Google Gemini, OpenAI, etc.) instead of relying on vendor-locked APIs.
- **AI Reflection Assistant (Learners):** A conversational AI companion embedded within the Learner module view that helps users digest content, automatically summarizing their reflections and offering module outlines.
- **Mentor Insights (Admins):** An AI-driven analysis tool accessible via the tracking dashboard. It processes the latest activity logs and progress metrics for a specific teacher-learner pair, generating strategic coaching advice and health summaries for admins.

## 4. Learner Journey Refinements
- **Conditional Resource Access:** PDF downloads are now intelligently restricted. Learners are only permitted to manually download the curriculum PDF *after* they have opted in to receive study materials via WhatsApp.
- **Dashboard Cleanup:** Removed the "Assigning Mentor" placeholder on the learner welcome screen to ensure a cleaner, confusion-free dashboard experience.

## 5. Security, Routing, & Architecture
- **Proxy Route Guarding:** Migrated from legacy Next.js middleware to the modern `src/proxy.ts` convention, successfully protecting all role-specific routes (Admin/Teacher/Learner) and ensuring unauthenticated access safely redirects to `/login`.
- **Registration Safeguards:** Patched the authentication flow to guarantee that `learner_profiles` are automatically generated upon frontend registration.
- **Row Level Security (RLS):** Fully strictly defined RLS policies for `learner_profiles`, ensuring safe read, update, and insert privileges across Learner, Teacher, and Admin roles.
- **Playwright Test Suite:** Implemented and integrated an automated Playwright testing framework to rigorously verify authentication bounds, unified registration form validations, and routing integrities across Chromium, WebKit, and Firefox. All Playwright testing data and configuration files are securely `.gitignored`.

---
**Build Status:** Stable (Playwright Tested)
**Environment:** Production-Ready

## 6. Mobile UI Polish & Layout Perfection
- **Native-Feeling PDF Viewer:** Reworked the PDF viewer viewport to eliminate clunky internal scrollbars and padding issues, ensuring documents effortlessly scale to full screen width on mobile (perfect A4 fit).
- **Responsive Stacking:** Realigned Action buttons (Mark Complete, Get Notes) to perfectly stack vertically and expand to full width on mobile devices to prevent them from stretching out of bounds.
- **Robust File Uploads:** Re-engineered the Profile Picture upload feature to utilize native HTML `<label>` routing rather than programmatic JavaScript `.click()`, ensuring 100% compatibility across all mobile browser environments (especially Safari).
- **Teacher Dashboard Transformation:** Completely rewrote the legacy Teacher Console (`/teacher`) to mirror the modern, premium "glassmorphic" interface seen across the Learner and Admin portals, featuring translucent blurred cards and dynamic gradient typography.
- **Navigation Precision:** Polished sidebar and mobile navigation routing logic to completely eliminate "double-highlight" active-state bugs. Role strings across Admin tables are now cleanly formatted with proper sentence capitalization.
