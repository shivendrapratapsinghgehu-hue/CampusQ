# CampusQ — Digital Queue Management System

A full-stack campus queue management application built with React + TypeScript + Tailwind, Express + TypeScript, Supabase Auth/PostgreSQL, Supabase Realtime and Gemini (optional).

## Repository layout

- `frontend/` — React/Vite visitor, staff and admin interfaces.
- `backend/` — Express REST API, authentication/role middleware, queue and token services.
- `supabase/migrations/` — relational schema, RLS, indexes and concurrency-safe PostgreSQL functions.

## Requirements

- Node.js 20+
- Supabase project
- Optional Gemini API key for AI chat

## 1. Configure Supabase

1. Create a Supabase project.
2. Open SQL Editor and run `supabase/migrations/001_initial_schema.sql`.
3. In Authentication → Providers, enable Email authentication. For a demo, configure email confirmation according to your testing needs.
4. Copy the Project URL, anon/public key and service-role key from Project Settings → API.
5. Never put the service-role key in the frontend or commit it to Git.

The migration creates the `users` profile automatically after Supabase Auth signup. It also creates atomic `join_queue` and `call_next_token` database functions. Queue numbering is protected by a row update and a unique `(queue_id, sequence)` constraint.

## 2. Configure and run the backend

```bash
cd backend
cp .env.example .env
# Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and FRONTEND_URL
npm install
npm run dev
```

API health check: `http://localhost:4000/health`.

## 3. Configure and run the frontend

```bash
cd frontend
cp .env.example .env
# Set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY and VITE_API_BASE_URL
npm install
npm run dev
```

Open `http://localhost:5173`.

## 4. First administrator and staff setup

New signups are VISITOR by default. Do not allow a user to choose ADMIN or STAFF during public signup. Promote the first administrator manually in the Supabase SQL editor after confirming the account identity:

```sql
update public.users set role='ADMIN' where email='YOUR_ADMIN_EMAIL';
```

Create at least one counter and a staff profile through SQL or the admin API after promoting an account. Example:

```sql
insert into public.counters(counter_name,location) values('Counter 1','Student Services');
insert into public.staff(user_id,employee_id,department)
select id,'EMP-001','Student Services' from public.users where email='YOUR_STAFF_EMAIL';
```

Then use the admin assignment endpoint to assign that staff record to a queue and counter.

## API overview

- `GET /api/queues`, `GET /api/queues/:id`
- Admin: `POST/PUT/DELETE /api/queues`
- Visitor: `POST /api/tokens/join`, `GET /api/tokens/my-token`, `PATCH /api/tokens/:id/cancel`
- Staff: `GET /api/staff/assigned-queues`, `GET /api/staff/queue/:id/tokens`, `POST /api/staff/call-next|recall|complete|skip`
- Admin: `/api/admin/dashboard|users|staff|assign-staff|assignments|reports|analytics`
- Live board: `GET /api/live-board` and `GET /api/live-board/:queueId`
- AI: `POST /api/ai/chat`, `GET /api/ai/service-recommendation`, `GET /api/ai/queue-suggestion`

All protected API calls require `Authorization: Bearer <Supabase access token>`.

## Environment variables

See `backend/.env.example` and `frontend/.env.example`. The Gemini key is server-only. Supabase service-role credentials are server-only.

## Deployment

- Frontend: deploy `frontend/` on Vercel; set the three `VITE_` variables.
- Backend: deploy `backend/` on Render or Railway; build with `npm install && npm run build`, start with `npm start`; set backend environment variables.
- Database/Auth/Realtime: Supabase; apply migrations before deploying.
- Set `FRONTEND_URL` to the deployed frontend origin.

## Important implementation notes / current limitations

This repository is a working development foundation, not a claim of completed production certification. Configure real Supabase credentials and run the migration before functional testing. Gemini remains unavailable until its key is configured. The visitor, queue, token, counter, live-board and basic admin queue flows are wired to real APIs. Staff account provisioning and assignment UI, notifications inbox, detailed analytics UI, password reset, refresh/session edge cases, and comprehensive automated/integration/concurrency tests remain to be completed and verified. The live board uses Supabase Postgres Changes plus periodic refresh. Review RLS and the security checklist before public deployment.
