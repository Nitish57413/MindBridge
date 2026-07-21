# Real-Time Mental Health Check-In & Peer Support Network
## Full Project Plan — MERN Stack (MongoDB, Express, React, Node.js)

---

## 1. Project Overview

A platform where users log daily mood/journal entries that feed a risk-scoring engine. Low/medium risk routes users to anonymous peer-support chat rooms; high risk escalates to a licensed counselor in real time. Includes counselor scheduling, group therapy booking, a moderated resource library, safety reporting, and admin analytics.

**Core tech:**
- **Frontend:** React (Vite), React Router, Redux Toolkit / Zustand, Socket.io-client, Tailwind CSS
- **Backend:** Node.js, Express.js, Socket.io (real-time chat/notifications), JWT auth
- **Database:** MongoDB + Mongoose
- **Other:** Bull/BullMQ + Redis (queues for risk scoring & notifications), Cloudinary/S3 (media), Nodemailer/Twilio (alerts), Agora/Twilio Video or WebRTC (optional counselor video)

---

## 2. Roles & Permissions

| Role | Key Capabilities |
|---|---|
| **User** | Daily check-ins, journal, join peer rooms, book counselor/group sessions, view own history, report content |
| **Peer Supporter** (trained volunteer) | Everything User can do + moderate rooms they host, flag at-risk messages, limited chat visibility (no clinical data) |
| **Licensed Counselor** | Receive escalations, 1:1 secure chat/video, view assigned user's risk history & consented journal data, manage schedule |
| **Admin** | Manage users/roles, view analytics dashboards, review moderation reports, configure risk-scoring thresholds, manage resource library |

RBAC implemented via middleware checking `req.user.role` + resource-level ownership checks (e.g., counselor can only see assigned users).

---

## 3. High-Level Architecture

```
[React SPA] <--REST/JWT--> [Express API] <---> [MongoDB]
     |                          |
     |--Socket.io (WS)----------|--> [Socket.io Server] <---> [Redis Pub/Sub, for scaling]
                                 |
                                 |--> [Risk Scoring Worker] (BullMQ + Redis queue)
                                 |--> [Notification Worker] (email/SMS/push)
```

- Stateless Express API behind a load balancer; Socket.io scaled via Redis adapter for multi-instance deployments.
- Risk scoring runs async as a background job the moment a check-in is submitted, then pushes result via Socket.io.
- Sensitive fields (journal text, risk scores) encrypted at rest (field-level encryption) and access-logged for HIPAA-style auditability.

---

## 4. Database Schema (MongoDB Collections)

**users**
```
{
  _id, name, email (unique), passwordHash, role: [user|peer_supporter|counselor|admin],
  isVerified, isAnonymousHandle, anonymousAlias,
  counselorProfile: { licenseNumber, specialties[], bio, availability[] } (if counselor),
  peerProfile: { trainingCompletedAt, badges[] } (if peer_supporter),
  status: [active|suspended|banned],
  createdAt, updatedAt
}
```

**checkins**
```
{ _id, userId, moodScore (1-10), tags[], journalText (encrypted), sleepHours, energyLevel, createdAt }
```

**riskscores**
```
{ _id, userId, checkinId, score (0-100), riskLevel: [low|moderate|high|critical],
  factors: [{ factor, weight }], modelVersion, computedAt, reviewedByCounselorId }
```

**chatrooms**
```
{ _id, type: [peer|counselor|group_therapy], name, topic, isAnonymous,
  hostId (peer supporter/counselor), participants[], maxCapacity, status: [active|closed], createdAt }
```

**messages**
```
{ _id, roomId, senderId, senderAlias, content, flagged, flagReason, createdAt }
```

**escalations**
```
{ _id, userId, riskScoreId, triggeredBy: [system|self_report|peer_flag],
  assignedCounselorId, status: [pending|active|resolved], priority, timeline: [{status, timestamp, note}] }
```

**appointments**
```
{ _id, userId, counselorId, type: [1on1|group], sessionId, scheduledAt, duration, status: [booked|completed|cancelled|no_show], notes }
```

**groupSessions**
```
{ _id, counselorId, title, description, capacity, bookedUserIds[], scheduledAt, recurring, status }
```

**resources**
```
{ _id, title, type: [article|video|hotline|exercise], category[], content/url, tags[], approvedByAdminId, createdAt }
```

**reports** (moderation/safety)
```
{ _id, reportedBy, reportedUserId, roomId, messageId, reason, status: [open|reviewing|resolved|dismissed], reviewedByAdminId, createdAt }
```

**notifications**
```
{ _id, userId, type, title, body, channel: [in_app|email|sms|push], read, createdAt }
```

**auditlogs**
```
{ _id, actorId, action, targetType, targetId, metadata, createdAt }
```

---

## 5. Module Breakdown & API Count (54 total)

### 5.1 Mood / Journal Logging — 6 APIs
1. `POST /api/checkins` — submit daily mood + journal entry
2. `GET /api/checkins/me` — get own check-in history (paginated)
3. `GET /api/checkins/:id` — get single check-in detail
4. `PUT /api/checkins/:id` — edit within edit window
5. `DELETE /api/checkins/:id` — soft-delete entry
6. `GET /api/checkins/streak/me` — get streak/consistency stats

### 5.2 Risk-Scoring Engine — 5 APIs
7. `POST /api/risk/compute` — internal trigger (called by worker after check-in)
8. `GET /api/risk/me/latest` — user's latest risk score
9. `GET /api/risk/user/:userId/history` — counselor/admin view of history (RBAC-protected)
10. `PUT /api/risk/config/thresholds` — admin: tune model thresholds
11. `POST /api/risk/:id/review` — counselor marks a score as reviewed with notes

### 5.3 Anonymous Peer Chat Rooms (Socket.io) — 7 APIs
12. `GET /api/rooms` — list open peer rooms by topic
13. `POST /api/rooms` — peer supporter creates a room
14. `GET /api/rooms/:id` — room details/participants
15. `POST /api/rooms/:id/join` — join room (assigns anonymous alias)
16. `POST /api/rooms/:id/leave` — leave room
17. `GET /api/rooms/:id/messages` — fetch message history (paginated)
18. `PUT /api/rooms/:id/close` — host/admin closes room

**Socket.io events:** `room:join`, `room:leave`, `message:send`, `message:receive`, `message:flag`, `typing:start/stop`, `room:userCount`

### 5.4 Counselor Matching & Scheduling — 6 APIs
19. `GET /api/counselors` — list counselors with specialties/availability
20. `GET /api/counselors/:id/availability` — get open slots
21. `POST /api/counselors/match` — auto-match user to counselor (specialty + availability + load balancing)
22. `POST /api/appointments` — book 1:1 session
23. `PUT /api/appointments/:id` — reschedule
24. `DELETE /api/appointments/:id` — cancel

### 5.5 Crisis-Escalation Workflow — 5 APIs
25. `POST /api/escalations` — auto-create on critical risk score, or self-report
26. `GET /api/escalations/queue` — counselor/admin view of pending escalations (sorted by priority)
27. `PUT /api/escalations/:id/accept` — counselor accepts case
28. `PUT /api/escalations/:id/status` — update status/timeline
29. `POST /api/escalations/:id/emergency-contact` — trigger crisis hotline/emergency contact notification

**Socket.io events:** `escalation:new` (push to on-duty counselors), `escalation:accepted`, `chat:counselor:message`

### 5.6 Resource Library — 4 APIs
30. `GET /api/resources` — browse/search/filter by category, tags
31. `POST /api/resources` — admin adds resource
32. `PUT /api/resources/:id` — admin edits/approves
33. `DELETE /api/resources/:id` — admin removes

### 5.7 Moderation & Safety Reporting — 6 APIs
34. `POST /api/reports` — report a user/message/room
35. `GET /api/reports` — admin: list reports (filter by status)
36. `GET /api/reports/:id` — report detail
37. `PUT /api/reports/:id/resolve` — admin resolves with action taken
38. `PUT /api/users/:id/suspend` — admin suspends/bans user
39. `GET /api/moderation/flagged-messages` — auto-flagged content queue (keyword/ML flag)

### 5.8 Analytics for Admins — 5 APIs
40. `GET /api/analytics/overview` — platform KPIs (DAU, check-in rate, escalation count)
41. `GET /api/analytics/risk-trends` — aggregated risk trend over time
42. `GET /api/analytics/counselor-load` — counselor workload/response times
43. `GET /api/analytics/room-activity` — peer room usage stats
44. `GET /api/analytics/export` — export report (CSV/PDF)

### 5.9 Notifications — 5 APIs
45. `GET /api/notifications/me` — list notifications
46. `PUT /api/notifications/:id/read` — mark read
47. `PUT /api/notifications/read-all` — mark all read
48. `POST /api/notifications/preferences` — set channel preferences
49. `POST /api/notifications/send` — internal/admin trigger (system use)

**Socket.io events:** `notification:new`

### 5.10 Group Therapy Session Booking — 5 APIs (addition)
50. `GET /api/group-sessions` — list upcoming group sessions
51. `POST /api/group-sessions` — counselor creates group session
52. `POST /api/group-sessions/:id/book` — user books a seat
53. `DELETE /api/group-sessions/:id/book` — cancel booking
54. `PUT /api/group-sessions/:id` — counselor edits/cancels session

---

## 6. Auth & Security APIs (supporting, not counted in 54)
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`
- `POST /api/auth/verify-email`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- JWT access + refresh token pattern; bcrypt password hashing; rate-limiting (express-rate-limit); helmet; CORS allowlist; input validation (Zod/Joi); field-level encryption for journal/risk data (crypto/mongoose-encryption).

---

## 7. Risk-Scoring Engine Logic (Module Detail)

- **Inputs:** mood score trend (7/14/30-day), journal sentiment (NLP via a lightweight model or sentiment-analysis library), sleep/energy self-report, missed check-in streaks, explicit keyword flags (self-harm language), peer-flag reports.
- **Approach:** weighted rule-based scoring initially (transparent, auditable) — e.g., `score = f(moodDecline, sentimentScore, keywordFlags, missedCheckins)` — with room to later swap in a trained classifier without changing the API contract.
- **Thresholds:** low (0–39) → resource suggestions; moderate (40–69) → peer room nudge + optional counselor note; high (70–89) → auto-escalation offered; critical (90–100) → immediate escalation + crisis resources surfaced, counselor queue notified via Socket.io.
- Runs as an async BullMQ job triggered right after check-in save, so the check-in API itself stays fast (~<200ms response), with the score pushed to the client over Socket.io once ready.

---

## 8. Real-Time Layer (Socket.io) Design

- Namespace separation: `/peer-rooms`, `/counselor-chat`, `/notifications`.
- Redis adapter (`@socket.io/redis-adapter`) for horizontal scaling across server instances.
- Auth: JWT verified on socket handshake (`io.use(...)` middleware).
- Anonymous alias generation per room join (no real name/user ID ever sent to peer clients — server maps alias↔userId only server-side, for moderation).
- Rate-limiting messages per socket to prevent spam/abuse.

---

## 9. Folder Structure

```
project-root/
├── client/                        # React app
│   ├── src/
│   │   ├── features/               # redux slices per module
│   │   ├── components/
│   │   ├── pages/
│   │   ├── sockets/                 # socket.io client hooks
│   │   ├── services/                # axios API layer
│   │   └── routes/                  # role-protected routes
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/                  # db, redis, env
│   │   ├── models/                  # mongoose schemas
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/              # auth, rbac, validation, rateLimit
│   │   ├── sockets/                 # socket.io handlers/namespaces
│   │   ├── jobs/                    # BullMQ workers (risk scoring, notifications)
│   │   ├── services/                # business logic, matching algorithm
│   │   └── utils/
│   └── server.js
├── docker-compose.yml               # mongo, redis, server, client
└── README.md
```

---

## 10. Development Roadmap (Suggested Sprints)

| Phase | Duration | Scope |
|---|---|---|
| **Sprint 0 — Setup** | 1 week | Repo, CI/CD, auth (register/login/RBAC), base schemas |
| **Sprint 1 — Core Logging** | 2 weeks | Mood/journal module, resource library, notifications skeleton |
| **Sprint 2 — Risk Engine** | 2 weeks | Risk scoring worker, thresholds, counselor review APIs |
| **Sprint 3 — Real-Time Chat** | 2–3 weeks | Socket.io peer rooms, anonymous aliasing, moderation flags |
| **Sprint 4 — Counselor & Crisis Flow** | 2–3 weeks | Matching, scheduling, escalation workflow, counselor chat |
| **Sprint 5 — Group Therapy & Moderation** | 2 weeks | Group session booking, reporting, admin suspend/ban |
| **Sprint 6 — Analytics & Admin Dashboard** | 2 weeks | Aggregation pipelines, export, KPI dashboards |
| **Sprint 7 — Hardening** | 2 weeks | Security audit, encryption review, load testing sockets, accessibility pass |

**Total estimate:** ~15–17 weeks for a small team (2 backend, 2 frontend, 1 designer, part-time QA).

---

## 11. Master Build Prompt (for Claude Code / AI coding agent)

Use the prompt below to kick off implementation with an AI coding assistant. Paste it as-is, then follow up module-by-module rather than asking for everything at once.

```
You are building a production-grade MERN stack application called
"Real-Time Mental Health Check-In & Peer Support Network."

STACK: MongoDB (Mongoose), Express.js, React (Vite) + TypeScript, Node.js,
Socket.io, Redis + BullMQ for background jobs, JWT auth.

ROLES: user, peer_supporter, counselor, admin — enforce RBAC via Express
middleware and protected React routes.

CORE FLOW:
1. Users submit daily mood/journal check-ins.
2. A background worker computes a risk score (low/moderate/high/critical)
   from mood trend, journal sentiment, missed check-ins, and keyword flags.
3. Low/moderate risk -> user can join anonymous peer-support chat rooms
   (Socket.io, alias-based identity, no real name ever sent to clients).
4. High/critical risk -> auto-create an escalation, notify on-duty
   counselors in real time, and immediately surface crisis hotline
   resources to the user regardless of counselor availability.
5. Counselors manage schedules, accept escalations, run 1:1 secure chat,
   and host group therapy sessions users can book.
6. Admins moderate reports, manage the resource library, tune risk
   thresholds, and view analytics dashboards.

TASK 1 — SCAFFOLD:
Set up a monorepo with /client (React+TS+Vite+Tailwind+Redux Toolkit) and
/server (Express+TS+Mongoose+Socket.io). Include:
- docker-compose.yml for mongo, redis, server, client
- .env.example files for both apps
- ESLint + Prettier configs
- A health-check route (GET /api/health) and a working Socket.io
  connection test between client and server

TASK 2 — AUTH & RBAC:
Implement register/login/refresh/logout with JWT (access + refresh
tokens), bcrypt password hashing, role field on the User model, and
Express middleware (requireAuth, requireRole(...roles)) plus a matching
protected-route wrapper on the React side.

TASK 3 — MOOD/JOURNAL MODULE:
Build the Checkin Mongoose model and the 6 check-in APIs from the project
plan, with field-level encryption on journalText. Include a simple React
form + history view.

(Continue with one task per module: Risk Scoring Engine, Peer Chat Rooms,
Counselor Matching & Scheduling, Crisis Escalation, Resource Library,
Moderation & Reporting, Admin Analytics, Notifications, Group Therapy
Booking — following the schemas and API list in the attached project
plan document.)

CONSTRAINTS:
- Never expose a peer-room participant's real userId or name to other
  clients — only server-side mapping for moderation.
- Crisis resource info must be shown immediately on critical risk
  detection, not gated behind counselor assignment.
- All sensitive fields (journalText, riskscores) must be encrypted at
  rest.
- Write Jest/Supertest tests for each new API route as it's built.
- Keep each task's PR small and reviewable — don't implement multiple
  modules in one pass.

Start with TASK 1 and wait for confirmation before moving to TASK 2.
```

**How to use it well:**
- Attach or paste this project plan alongside the prompt so the agent has the schema/API reference.
- Work through tasks sequentially — don't let the agent build all 54 endpoints in one shot; review after each module.
- For the risk-scoring and crisis-escalation modules specifically, review the logic yourself before merging — this is the safety-critical path.

---

## 12. Non-Functional Considerations

- **Privacy/Compliance:** Treat journal/risk data as sensitive health data — encryption at rest/in transit, strict access logging, data retention/deletion policy, clear consent flows for counselor data sharing.
- **Crisis safety:** Always surface crisis hotline info immediately on critical risk detection, independent of counselor availability — never gate life-safety info behind matching/queueing.
- **Scalability:** Redis-backed Socket.io + horizontally scalable Express instances; MongoDB indexes on `userId`, `createdAt`, `roomId`, `status` fields used in hot queries.
- **Testing:** Jest/Supertest for API, Socket.io-client for real-time flow tests, Cypress/Playwright for E2E critical paths (check-in → escalation → counselor chat).
