# Anasa

Adaptive running coach for beginners and people returning to running. Web first (Next.js), mobile later (Expo).

## How the coach works

All coaching logic lives in `src/lib/coach/` as plain TypeScript with tests (`npm test`). No AI is involved in the plan itself; AI is only used later for explanations and check-ins.

1. **Discovery (about 10 days):** easy runs by feel, then a steady 20-minute check. This gives a baseline: speed and heart rate of an easy effort, and how long the runner can run without stopping.
2. **Plan:** a run/walk ladder from 30 seconds of running up to an hour (`ladder.ts`). One level per week, every fourth week repeats the previous one. Training is by time and feel (RPE), not pace.
3. **Adaptation (`adapt.ts`):**
   - Completion: 3 sessions in a row under 80% done, or 2 under 70%, steps back two levels.
   - Response: speed per heartbeat compared with the baseline. A run under 90% of baseline, or one that felt very hard, is a flag. One flag is noted; 2 flags in the last 4 sessions hold the level; 3 in the last 5 step back.
   - Going well: 3 complete sessions that felt easy skip ahead one level.
   - Only sessions after the last adaptation count. Future sessions are rebuilt from the new level (`replan.ts`).

## Stack

Next.js (App Router) on Vercel, Neon Postgres with Drizzle (`src/db/schema.ts`, migrations in `drizzle/`), Better Auth (`src/lib/auth.ts`).

## Setup

```bash
cp .env.example .env.local   # fill in DATABASE_URL and BETTER_AUTH_SECRET
npm install
npm run db:migrate
npm run dev
```
