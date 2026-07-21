# MindBridge — Peer Support Platform

A full-stack mental health peer support platform built with Node.js, React, MongoDB, Redis, and Socket.io.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Redux Toolkit, React Router v6, Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB (Mongoose ODM) |
| Cache / Queue | Redis, BullMQ |
| Real-time | Socket.io (3 namespaces) |
| Auth | JWT (access + refresh tokens, httpOnly cookies) |
| Styling | Custom CSS + design tokens (Material You palette) |

---

## Project Structure

```
mindbridge/
├── client/                  # React frontend (Vite)
│   └── src/
│       ├── features/        # Redux slices (8 slices)
│       ├── pages/           # 17 page components
│       ├── layouts/         # DashboardLayout
│       ├── services/        # API service wrappers
│       ├── sockets/         # Socket.io client setup
│       └── routes/          # Protected route wrappers
└── server/                  # Express backend
    └── src/
        ├── controllers/     # Business logic (12 controllers)
        ├── models/          # Mongoose models (12 models)
        ├── routes/          # Express routers (13 route files)
        ├── middleware/       # Auth, RBAC, error handling
        ├── sockets/         # Socket.io namespaces + handlers
        ├── config/          # DB, Redis, env config
        └── utils/           # Email, encryption helpers
```

---

## Quick Start

### Prerequisites
- Node.js 18+
- MongoDB (local: `mongod`, or use MongoDB Atlas)
- Redis (local: `redis-server`, or use Upstash)

### 1. Install dependencies

```bash
# Install backend deps
cd server && npm install

# Install frontend deps
cd ../client && npm install
```

### 2. Configure environment

The server `.env` is pre-configured for local development. Check `server/.env` and update if needed:

```bash
# Key variables (already set for local dev):
MONGO_URI=mongodb://localhost:27017/mindbridge
REDIS_URL=redis://localhost:6379
JWT_ACCESS_SECRET=changeme_access_secret_at_least_32_chars_long_please
JWT_REFRESH_SECRET=changeme_refresh_secret_at_least_32_chars_long_please
CLIENT_ORIGIN=http://localhost:5173
```

### 3. Seed demo data

```bash
cd server
node seed.js
```

This creates:
- **Admin**: `admin@mindbridge.app` / `Admin@1234`
- **Counselor 1**: `dr.ananya@mindbridge.app` / `Counsel@1234`
- **Counselor 2**: `dr.rahul@mindbridge.app` / `Counsel@1234`
- **Test user**: `alex@example.com` / `User@1234`
- 10 resources, 3 group sessions, sample appointments

### 4. Start the servers

```bash
# Terminal 1 — Backend (port 5000)
cd server && npm run dev

# Terminal 2 — Frontend (port 5173)
cd client && npm run dev
```

Open **http://localhost:5173**

---

## API Reference

All endpoints are prefixed with `/api`. Auth endpoints use JWT tokens.

| Module | Base Path | Auth Required |
|---|---|---|
| Auth | `/api/auth` | No (login/register) |
| Check-ins | `/api/checkins` | Yes |
| Risk Scoring | `/api/risk` | Yes |
| Peer Rooms | `/api/rooms` | Yes |
| Counselors | `/api/counselors` | Yes |
| Appointments | `/api/appointments` | Yes |
| Escalations | `/api/escalations` | Yes (counselor/admin) |
| Resources | `/api/resources` | Public (read), Admin (write) |
| Reports | `/api/reports` | Yes |
| Admin | `/api/admin` | Admin only |
| Notifications | `/api/notifications` | Yes |
| Group Sessions | `/api/group-sessions` | Yes |

### Key Endpoints

```
POST /api/auth/register        — Register new user
POST /api/auth/login           — Login (returns accessToken + sets refresh cookie)
POST /api/auth/refresh         — Refresh access token
POST /api/auth/logout          — Logout (clears cookie)

POST /api/checkins             — Submit daily check-in
GET  /api/checkins/me          — Own check-in history (paginated)
GET  /api/checkins/streak/me   — Streak stats

GET  /api/risk/me/latest       — Own latest risk score

GET  /api/counselors           — List counselors (with specialty filter)
POST /api/counselors/match     — Auto-match counselor to user
GET  /api/counselors/:id/availability — Available slots

GET  /api/appointments/me      — Own appointments (role-aware: user→userId, counselor→counselorId)
POST /api/appointments         — Book appointment
PUT  /api/appointments/:id     — Reschedule
DELETE /api/appointments/:id   — Cancel

GET  /api/resources            — List resources (public, filterable by type/category/featured)
GET  /api/resources/:id        — Single resource

GET  /api/notifications        — Own notifications (with unreadCount)
PUT  /api/notifications/read-all — Mark all as read

GET  /api/group-sessions       — List group therapy sessions
POST /api/group-sessions/:id/book — Book a seat
```

---

## Socket.io Namespaces

| Namespace | Auth | Purpose |
|---|---|---|
| `/peer-rooms` | Optional (anonymous alias) | Peer chat rooms |
| `/counselor-chat` | JWT required | 1:1 counselor sessions |
| `/notifications` | JWT required | Real-time alerts + risk scores |

### Counselor-Chat Events

```
# Client → Server
chat:join    { roomId }                         # Join a session room
chat:send    { roomId, text, recipientId }      # Send a message
chat:typing  { roomId, isTyping }               # Typing indicator
chat:leave   { roomId }                         # Leave room

# Server → Client
chat:message { roomId, senderId, text, createdAt }
chat:typing  { roomId, senderId, isTyping }
chat:presence { userId, status }
chat:joined  { roomId }
```

### Notification Events

```
# Server → Client
notification:new    { _id, type, title, body, createdAt }
risk:result         { level, score, ... }
escalation:acknowledged { note }
escalation:resolved { note }
```

---

## User Roles

| Role | Access |
|---|---|
| `user` | Check-ins, peer rooms, counselors, resources, group sessions |
| `counselor` | All user access + client list, schedule, escalation management |
| `admin` | All access + analytics dashboard, user management, resource CRUD |

---

## Testing

```bash
cd server
npm test               # Run all 136 tests
npm test -- --watch    # Watch mode
```

**136/136 tests passing across 12 test suites.**

---

## Environment Variables Reference

See `server/.env.example` for full reference with descriptions.

| Variable | Default | Required |
|---|---|---|
| `MONGO_URI` | `mongodb://localhost:27017/mindbridge` | Yes |
| `REDIS_URL` | `redis://localhost:6379` | Yes |
| `JWT_ACCESS_SECRET` | — | Yes (min 32 chars) |
| `JWT_REFRESH_SECRET` | — | Yes (min 32 chars) |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Yes |
| `PORT` | `5000` | No |
| `EMAIL_USER` | — | No (dev logs to console) |

---

## Features

- 🔐 **Dual-token JWT auth** with httpOnly refresh cookies
- 📊 **Daily mood check-ins** with sleep, energy, journal fields + streak tracking
- 🤖 **Automated risk scoring** via BullMQ worker — triggers escalations for critical users
- 💬 **Anonymous peer chat rooms** with Socket.io, rate limiting, content flagging
- 👩‍⚕️ **Counselor matching** — auto-match by specialty + risk level
- 📅 **Appointment booking** with conflict detection
- 🔴 **Crisis escalation** — automatic on critical risk, manual by counselors
- 📚 **Resource library** — articles, exercises, audio, video, hotlines
- 🚨 **Moderation** — report system with admin review queue
- 📈 **Admin analytics** — platform-wide stats, user management
- 🔔 **Real-time notifications** — Socket.io + persistent DB records
- 👥 **Group therapy booking** — capacity management, optimistic UI
