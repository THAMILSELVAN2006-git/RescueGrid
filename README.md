# RescueGrid — Smart Emergency Resource Coordination & Management Platform

> **Important Prototype Disclaimer:** RescueGrid is a coordination software prototype built for Tamil Nadu (Coimbatore demonstration dataset). **It is NOT a replacement for India's `112` emergency helpline or an official ambulance dispatch service.** All demo coordinates, hospital bed counts, and unit statuses are simulated for demonstration.

---

## Overview

RescueGrid connects six operational roles in a structured, verification-first emergency coordination workflow:

1. **Citizen** — submits emergency reports with map pin-drop / consent-gated location and optional attachments (`JPG`, `PNG`, `PDF` ≤ 5 MB), and tracks live 6-step progress.
2. **Admin / Emergency Operator** — verifies requests, sets priority, records internal operator notes, reviews geospatial `$near` suggestions, and manually assigns ambulances, hospital referrals, and volunteer tasks.
3. **Ambulance Team** — manages unit availability, updates simulated/live coordinates, and accepts/declines or progresses assigned dispatches (`ASSIGNED → ACCEPTED → EN_ROUTE → ON_SCENE → COMPLETED`).
4. **Hospital** — updates bed availability (`totalBeds`, `availableBeds`, `emergencyBeds`, `icuAvailable`) with mandatory `capacityUpdatedAt` timestamps and accepts/rejects incoming referrals.
5. **Volunteer** — maintains verified skills/availability and claims/completes open or assigned field tasks.
6. **Resource Manager** — manages relief depot stock, receives low/out-of-stock alerts, and records atomic supply distributions without access to citizen/patient personal details.

---

## Tech Stack

- **Frontend (`client/`):** React 18, Vite, React Router, Tailwind CSS, Axios, Recharts, React-Leaflet + OpenStreetMap, Socket.IO Client, Lucide Icons
- **Backend (`server/`):** Node.js, Express.js, Mongoose ODM, JWT, bcrypt (cost 10), express-validator, Helmet, CORS, express-rate-limit, Multer, Socket.IO
- **Database:** MongoDB (`rescuegrid`), inspected with MongoDB Compass
- **Testing & Tooling:** Jest, Supertest, ESLint, Nodemon, Docker & Docker Compose

Backend architecture strictly follows: **`routes → controllers → services → models`**.

---

## Project Structure

```text
RescueGrid/
├── client/                  # React 18 + Vite + Tailwind CSS
│   ├── src/
│   │   ├── api/             # Axios instance & per-module APIs
│   │   ├── components/      # Shared UI kit (Sidebar, Topbar, KpiCard, DataTable, MapPanel, Timeline, Modal, etc.)
│   │   ├── context/         # AuthContext, SocketContext, ToastContext
│   │   ├── layouts/         # PublicLayout, DashboardLayout
│   │   ├── pages/           # public, auth, citizen, admin, ambulance, hospital, volunteer, resource, shared
│   │   ├── routes/          # ProtectedRoute & AppRoutes
│   │   └── utils/
│   ├── Dockerfile
│   └── nginx.conf
├── server/                  # Express + Mongoose + Socket.IO API
│   ├── src/
│   │   ├── config/          # env.js, db.js
│   │   ├── models/          # 11 Mongoose models + atomic Counter
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/        # Business logic, geospatial queries, atomic locking
│   │   ├── middleware/      # auth, authorize, validate, upload, rateLimit, errorHandler
│   │   ├── sockets/         # JWT-authenticated Socket.IO room handlers
│   │   ├── seed/            # Coimbatore simulated demo dataset
│   │   └── utils/
│   ├── tests/               # Jest + Supertest suites (7 suites, 31 tests)
│   └── Dockerfile
├── docs/
│   └── DEPLOYMENT_AWS.md
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Local Setup & Running

### Prerequisites
- Node.js `>= 20`
- Local MongoDB running on `mongodb://localhost:27017`

### 1. Install Dependencies
```bash
cd server
npm install

cd ../client
npm install
```

### 2. Configure Environment
Copy `.env.example` into `server/.env` and `client/.env` (pre-configured defaults are ready for local dev):
- `server/.env`: `PORT=5000`, `MONGO_URI=mongodb://localhost:27017/rescuegrid`, `JWT_SECRET=...`, `JWT_EXPIRES_IN=7d`, `CLIENT_URL=http://localhost:5173`, `UPLOAD_DIR=uploads`, `HOSPITAL_STALE_HOURS=6`
- `client/.env`: `VITE_API_URL=http://localhost:5000/api`, `VITE_SOCKET_URL=http://localhost:5000`

### 3. Seed Demo Data (Coimbatore, Tamil Nadu — Simulated)
```bash
cd server
npm run seed
```

### 4. Start Development Servers
```bash
# Terminal 1 (Backend API + Socket.IO)
cd server
npm run dev

# Terminal 2 (Frontend Vite)
cd client
npm run dev
```
Open `http://localhost:5173` in your browser (`GET http://localhost:5000/api/health` checks backend + DB status).

### 5. Run Tests & Linting
```bash
# Backend integration, RBAC, concurrency, and 10-step E2E tests
cd server
npm test
npm run lint

# Frontend lint & production build
cd ../client
npm run lint
npm run build
```

---

## Demo Login Credentials (`npm run seed`)

All seeded accounts share the demo password: **`Password@123`** (also available via the **Demo Quick Fill** selector on `/login`):

| Role | Email | Password | Seeded Record |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@rescuegrid.in` | `Password@123` | Arjun Nair (Emergency Operator) |
| `CITIZEN` | `citizen1@rescuegrid.in` | `Password@123` | Karthik Subramanian |
| `AMBULANCE` | `ambulance1@rescuegrid.in` | `Password@123` | Unit `AMB-CBE-01` (`AVAILABLE`) |
| `HOSPITAL` | `hospital1@rescuegrid.in` | `Password@123` | PSG Demo Hospital, Peelamedu |
| `VOLUNTEER` | `volunteer1@rescuegrid.in` | `Password@123` | Nandhini Rajendran |
| `RESOURCE_MANAGER` | `resource@rescuegrid.in` | `Password@123` | Meenakshi Sundaram (Central Depot) |

---

## MongoDB Compass Guide

- **Connection String:** `mongodb://localhost:27017/rescuegrid`
- **Collections:** `users`, `emergencyrequests`, `ambulances`, `hospitals`, `volunteers`, `volunteertasks`, `assignments`, `resourceitems`, `resourcetransactions`, `notifications`, `auditlogs`, `counters`
- **Useful Compass Filter Queries:**
  - Active Critical Emergencies: `{ status: { $nin: ["RESOLVED", "REJECTED"] }, priority: "CRITICAL" }`
  - Available Ambulances: `{ status: "AVAILABLE", district: "Coimbatore" }`
  - Stale Hospital Capacity (>6h): `{ capacityUpdatedAt: { $lt: new Date(Date.now() - 6 * 3600 * 1000) } }`
  - Low / Out-of-Stock Supplies: `{ stockStatus: { $in: ["LOW", "OUT"] } }`
  - Pending Org Verifications: `{ verificationStatus: "PENDING" }`

---

## REST API Reference (Base: `/api`)

| Module | Endpoints | Access |
| :--- | :--- | :--- |
| **Health** | `GET /health` | Public |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/onboarding-request`, `GET /auth/me` | Public / Auth |
| **Emergencies** | `POST /emergencies`, `GET /emergencies`, `GET /emergencies/mine`, `GET /emergencies/:id`, `GET /emergencies/:id/suggestions`, `PATCH /emergencies/:id/verify`, `PATCH /emergencies/:id/reject`, `PATCH /emergencies/:id/priority`, `PATCH /emergencies/:id/status`, `POST /emergencies/:id/notes` | Citizen / Admin / Assigned Responders (Resource Manager denied) |
| **Ambulances** | `GET /ambulances`, `GET /ambulances/me`, `PATCH /ambulances/:id/status`, `PATCH /ambulances/:id/location` | Admin / Ambulance (own unit) |
| **Hospitals & Referrals** | `GET /hospitals`, `GET /hospitals/me`, `PATCH /hospitals/:id/capacity`, `GET /hospitals/me/referrals`, `PATCH /referrals/:assignmentId/respond` | Admin / Hospital (own facility) |
| **Assignments** | `POST /assignments`, `GET /assignments`, `GET /assignments/mine`, `PATCH /assignments/:id/accept`, `PATCH /assignments/:id/decline`, `PATCH /assignments/:id/progress` | Admin / Ambulance (own unit) |
| **Volunteers** | `GET /volunteers`, `GET /volunteers/me`, `PATCH /volunteers/me`, `GET /volunteers/tasks`, `POST /volunteers/tasks`, `PATCH /volunteers/tasks/:id/status` | Admin / Volunteer |
| **Resources** | `GET /resources`, `POST /resources`, `PATCH /resources/:id`, `POST /resources/:id/distribute`, `GET /resources/low-stock`, `GET /resources/transactions` | Resource Manager / Admin |
| **Analytics** | `GET /analytics/summary`, `by-district`, `by-category`, `assignment-status`, `resource-utilization`, `export.csv` | Admin |
| **Admin & Audit** | `GET /users`, `PATCH /users/:id/verify`, `PATCH /users/:id/status`, `GET /audit-logs` | Admin (Audit logs append-only) |
| **Notifications** | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | Authenticated User (own) |

---

## Docker Compose

Run the full stack (`mongo`, `server`, `client`) with Docker:

```bash
docker compose up --build -d
# Seed the containerized MongoDB once:
docker compose exec server node src/seed/seed.js
```

Access the app at `http://localhost:5173`. See [docs/DEPLOYMENT_AWS.md](docs/DEPLOYMENT_AWS.md) for AWS + MongoDB Atlas deployment.

---

## Implemented vs Planned

### Implemented
- Full 6-role RBAC (`CITIZEN`, `ADMIN`, `AMBULANCE`, `HOSPITAL`, `VOLUNTEER`, `RESOURCE_MANAGER`), Citizen-only registration, Admin verification workflow for organization onboarding requests.
- Atomic emergency ID generation (`RG-YYYY-000001`), strict state-machine validation (`409` on invalid jumps), Multer uploads (`JPG/PNG/PDF` ≤ 5 MB), `$geoNear` suggestions, internal operator notes, and 6-step citizen timeline.
- Atomic double-booking prevention on ambulance assignments, decline-to-requeue, hospital capacity timestamps with stale-data flagging (`>6h`), volunteer task claiming & lifecycle, atomic supply distribution with low-stock alerts, and citizen-PII isolation for Resource Managers.
- Live Socket.IO room updates, append-only `AuditLog` ledger, Recharts analytics dashboards + formula-safe CSV export, and 7 Jest + Supertest test suites (31 tests).
- Dockerfiles, Nginx reverse-proxy configuration, `docker-compose.yml`, and AWS deployment documentation.

### Planned / Out of Scope for Prototype
- Real telecom/112 CAD dispatch integration, SMS/OTP gateway verification, and live hardware GPS telemetry streams.
- Cloud object storage (Amazon S3) adapter for file attachments (currently stored locally under `server/uploads/`).
- Automated unit/E2E browser tests (Playwright/Cypress) for React UI interactions (current test suite covers full API & E2E workflows via Jest + Supertest, plus Vite build & ESLint verification).
