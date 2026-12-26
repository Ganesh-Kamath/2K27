# 2K27 — Personal Life Archive PWA

A private, local-first personal life-tracking, organization, and reflection Progressive Web App built to be ready from **January 1, 2027** and durable across multiple years.

## Features Implemented

- **Daily Life:** Morning & Evening check-ins (independent, historical date support, linked to real tasks), Activities with persistent elapsed-time timer, Tasks (priorities, subtasks, recurrence, Today/Upcoming/Overdue/Completed), Habits (custom schedules, streaks), and factual Daily Summary.
- **Moments:** Chronological feed, Monthly Chapters, Year filter, Favourites, Daily Video Diary (1–5s clips), device camera & gallery capture with original media preservation.
- **Fitness:** Workouts (Running, Walking, Gym, Cycling, Swimming, Sports, Custom), January 1 Body Progress baseline + ongoing sessions + date-to-date photo/measurement comparisons, Sleep tracking (midnight-crossing duration), Targets, Derived Personal Records, and Fitness Dashboard charts.
- **Finance:** Accounts, Income/Expense/Savings/Transfer transactions (transfers excluded from income/expense summaries), recurring schedules with due-date confirmation/skip prompts, and category breakdowns.
- **Goals & Bucket List:** Multi-year Annual Goals and a 100-slot lifetime Bucket List with media attachments.
- **Places:** Manual place & multi-visit history with photos/videos.
- **Home & Timeline:** Customisable Desktop & Mobile dashboard widgets (stored independently), 365-day weighted activity heatmap, Day/Month/Year multi-year Timeline, factual insights, and Monthly Challenges.
- **Reliability & PWA:** Local-first IndexedDB (Dexie) with schema migrations, offline sync queue (optional Supabase cloud sync), 30-day Recycle Bin, full JSON + media backup export/restore, in-app notifications, and installable PWA shell (`manifest.webmanifest` + `sw.js`).

## Local Setup

```bash
npm install
npm run dev
```

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Environment Variables (Optional Cloud Sync)

Copy `.env.example` to `.env` to enable optional Supabase authentication and cloud synchronisation:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

When omitted, 2K27 runs 100% local-first in IndexedDB.

### Supabase Database & Storage Setup

Apply the SQL migration in [`supabase/migrations/001_init_2k27_cloud.sql`](supabase/migrations/001_init_2k27_cloud.sql) in your Supabase SQL Editor to provision the `user_records` table, Row-Level Security (RLS) policies, and the private `user-media` Storage bucket. See [`docs/CLOUD_ARCHITECTURE.md`](docs/CLOUD_ARCHITECTURE.md) for sync and conflict-resolution details.

## Netlify Deployment

`netlify.toml` is pre-configured with `command = "npm run build"`, `publish = "dist"`, `no-cache` headers for `/sw.js` and `/manifest.webmanifest`, and SPA fallback redirects (`/* -> /index.html 200`).
