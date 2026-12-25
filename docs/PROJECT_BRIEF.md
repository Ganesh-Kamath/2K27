# 2K27 — Project Brief

## Vision

**2K27** is a private, local-first personal life-tracking, organization, and reflection Progressive Web App (PWA). It is built for one person—not as a SaaS product, social network, or ad-supported platform—with the primary goal of being reliably usable from **January 1, 2027** and remaining durable across multiple years beyond 2027.

## Core Pillars

1. **Track:** Capture daily life, memories (photos, videos, daily diary clips), morning and evening check-ins, activities, workouts, sleep, body progress, finances, and places visited.
2. **Organise:** Manage tasks, habits, annual goals, lifetime bucket list items, and personal records with clean date-based indexing.
3. **Reflect:** Understand personal progress over time through factual daily summaries, a calendar-first multi-year Timeline, a 365-day activity heatmap, and honest insights derived strictly from recorded data.

## Non-Negotiable Priorities

- **Day-One Reliability:** Essential capture (check-ins, moments, daily photos/videos, activities, tasks, habits, fitness, body baseline, basic finance, goals, bucket list, places) must work offline and persist reliably across refreshes and restarts.
- **Data Ownership & Preservation:** Local-first storage (IndexedDB) with original media preservation, soft deletion (30-day Recycle Bin), and full manual export/restoration.
- **Multi-Year Architecture:** All records use explicit ISO date strings (`YYYY-MM-DD`), UTC timestamps, and year-indexed schemas so 2027, 2028, and historical entries coexist seamlessly.
- **Honesty in UI:** No fake data, no placeholder metrics masquerading as real records, and no speculative psychological claims.
