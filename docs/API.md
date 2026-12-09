# CampusQ API contract

Base URL: `http://localhost:4000/api`

Protected routes require `Authorization: Bearer <Supabase access token>`.

## Response envelope

Successful responses use `{ "success": true, "data": ... }`. Errors use `{ "success": false, "message": "..." }`.

## Queues

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/queues` | Public API | List queues and live waiting estimates |
| GET | `/queues/:id` | Public API | Queue detail |
| POST | `/queues` | ADMIN | Create queue |
| PUT | `/queues/:id` | ADMIN | Update name, description or status |
| DELETE | `/queues/:id` | ADMIN | Delete only when no active tokens |
| GET | `/queues/:id/statistics` | Authenticated | Queue stats |
| GET | `/queues/:id/waiting-list` | STAFF/ADMIN | Waiting list |

## Tokens

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/tokens/join` | Authenticated | Body: `{ "queue_id": "uuid" }` |
| GET | `/tokens/my-token` | Authenticated | Current and recent visitor tokens |
| GET | `/tokens/:id` | Owner | Token detail |
| PATCH | `/tokens/:id/cancel` | Owner | Cancel a WAITING token |
| GET | `/tokens/:id/position` | Owner | Queue position |
| GET | `/tokens/:id/estimated-time` | Owner | Estimated wait |

## Staff

`GET /staff/assigned-queues`, `GET /staff/queue/:id/tokens`, `GET /staff/statistics`; POST to `/staff/call-next`, `/staff/recall`, `/staff/complete`, `/staff/skip`. Action bodies use `{ "queue_id": "uuid", "token_id": "uuid" }` where a token is required.

## Admin

`GET /admin/dashboard`, `GET /admin/users?page=1&limit=25`, `POST /admin/staff`, `PUT /admin/staff/:id`, `DELETE /admin/staff/:id` (deactivates), `POST /admin/assign-staff`, `GET /admin/assignments`, `GET /admin/reports?from=ISO&to=ISO`, `GET /admin/analytics`.

## Live board and AI

- `GET /live-board`, `GET /live-board/:queueId`
- `POST /ai/chat` body: `{ "message": "...", "history": [] }`
- `GET /ai/service-recommendation?query=...`
- `GET /ai/queue-suggestion`

## Operational caveat

Queue list/detail and live board are intentionally readable without a user session at the API layer. In a campus deployment, consider requiring authentication for these routes if queue names or traffic levels are sensitive. The server uses a Supabase service-role client and must remain private to the backend.
