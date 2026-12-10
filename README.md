# DiraPlus · דירה פלוס

**A Hebrew (RTL) platform for managing shared roommate apartments** - expense splitting with debt simplification, a shared apartment calendar with conflict detection, and a public marketplace for finding replacement roommates.

Roommates register their apartment themselves: whoever registers it becomes the apartment **lead** and gets an invite code; every other roommate signs up with their own username and password plus that code. There is no system-administrator account.

**Live site:** https://dirapluss.vercel.app · **API:** https://dirapluss.vercel.app/api/health

Final project · *Advanced Web Technologies (61776)*

| | |
|---|---|
| **Frontend** | React 18 · Vite 6 · Tailwind CSS 3 · Recharts (repository root: `src/`, `index.html`) |
| **Server** | Node.js ≥ 20.12 · Express 4 · MongoDB native driver 6 (`server/`, plus `api/index.js` for Vercel) |
| **Database** | MongoDB Atlas - or a built-in in-memory database when `MONGODB_URI` is not set |
| **Deployment** | Site + API → Vercel (API via `api/index.js`) · DB → MongoDB Atlas |

---

## Contents
1. [Quick start (local)](#1-quick-start-local)
2. [Demo users](#2-demo-users)
3. [Project structure](#3-project-structure)
4. [Environment variables](#4-environment-variables)
5. [Deployment: Atlas + Vercel](#5-deployment-mongodb-atlas--vercel)
6. [Verification & scripts](#6-verification--scripts)
7. [Architecture in one minute](#7-architecture-in-one-minute)
8. [Troubleshooting](#8-troubleshooting)

---

## 1. Quick start (local)

Requirements: **Node.js 20.12+** (tested on Node 26) and npm.

```bash
npm install                  # React app dependencies (repository root)
npm --prefix server install  # API dependencies
npm run dev                  # starts the site on http://localhost:5173 AND the API on http://localhost:4000
```

`npm run dev` starts the Express API automatically (like the course example) and Vite proxies `/api` to it. No `.env` is needed: the API runs on the in-memory database with demo data. To run the API by itself: `npm run dev:server`.

Open **http://localhost:5173**, then go to *התחברות* and open the **"משתמשי Demo (לחץ לפתוח)"** box, or go to *הרשמה → רישום דירה חדשה* to register a new apartment.

> **In-memory mode.** Without `MONGODB_URI`, the server stores its data in memory and seeds realistic Hebrew demo data on every start. A blue banner in the app indicates this mode. Changes are lost when the server restarts.

**Using MongoDB locally or on Atlas:**

```bash
cd server
cp .env.example .env          # then set MONGODB_URI=mongodb+srv://...
npm run seed                  # optional: wipe & re-seed the demo data
npm run dev
```

## 2. Demo users

All demo passwords are **`1234`**.

| Role | Username | Who | What to try |
|---|---|---|---|
| Apartment lead (`lead`) | `lead` | נועה לוי · דירת הגפן, כרמיאל | Publish/edit rooms, approve applicants, roommates tab (hand over the lead role, remove a roommate), invite code |
| Roommate (`roommate`) | `roommate` | איתי כהן · דירת הגפן, כרמיאל | Expenses & "מי חייב למי", calendar, apartment statistics, apply for rooms |
| Room seeker | `alon` | אלון רוזן · no apartment | Apply for rooms, join an apartment with an invite code |
| Guest | - | not logged in | Home page and the public room board |

More seeded users (all `1234`): `maya`, `yonatan` (lead), `shira`, `daniel`, `roni` (lead), `omer`, `tamar`, `uri` (lead), `lia`, plus `michal` and `guy`, who have no apartment and are looking for one.

**Invite codes:** `KRM-4821` (Karmiel), `HOD-7310` (Hod HaSharon), `TLV-2594` (Tel Aviv), `HFA-6187` (Haifa).

## 3. Project structure

```
DiraPlus/
├── index.html · vite.config.js   React app entry (Vite + Tailwind), like the course example
├── src/
│   ├── main.jsx                  browser entry point
│   ├── app/                      App, ScreenSwitcher, AppOverlays, AppStatus, routes (RBAC)
│   │   ├── store/                useApiStore (central data store), authActions, session, toasts, navigation, overlays
│   │   └── hooks/                useSession, useNavigation, useRouteGuard, usePending, useToast, ...
│   ├── features/                 auth · home · listings · applications · expenses · calendar · lead · statistics
│   │   └── <feature>/            pages/ (screens) · components/ (parts of a screen, modals) · hooks/ (logic)
│   ├── shared/components/        Header, ConfirmDialog, Toaster + ui/ kit (Button, Modal, Field, Card, ...)
│   ├── services/api.js           ← the ONLY place that calls fetch()
│   └── utils/                    dates, format, validators, domain styles
├── public/                       static files (favicon)
├── scripts/                      verifyPhase3.mjs, verifyPhase4.mjs (frontend tests)
├── api/index.js                  Vercel serverless entry: exports the Express app from server/
├── vercel.json                   sends /api/* to api/index.js
├── server/                       Express + MongoDB
│   ├── src/
│   │   ├── config/ db/           env, connection (Atlas or in-memory), memory store
│   │   ├── models/               entities (validation rules), collections (indexes, $jsonSchema)
│   │   ├── repositories/         data access (one per collection)
│   │   ├── services/             business logic (debt simplification, conflict detection, RBAC, ...)
│   │   ├── controllers/ routes/  HTTP mapping
│   │   ├── middleware/           connectDb, auth (Bearer), roles, errors, logger
│   │   └── seed/                 demo data + seeder
│   └── scripts/                  checkSyntax.js, verifyPhase1.js, verifyPhase2.js
├── DiraPlus_Submission_Book.pdf  Hebrew project book (requirements, diagrams, maintainer & user guide) + .docx
└── README.md
```

## 4. Environment variables

### Server (`server/.env` locally · Vercel dashboard in production)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `4000` | HTTP port for the local server (not used on Vercel) |
| `MONGODB_URI` | *(empty)* | Atlas connection string. Empty → in-memory database |
| `MONGODB_DB_NAME` | `diraplus` | Database name |
| `TOKEN_SECRET` | dev secret | **Must be set in production.** HMAC key for signing Bearer tokens |
| `TOKEN_TTL_HOURS` | `12` | Token lifetime in hours |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin(s), comma separated. A `https://<name>.vercel.app` origin also allows that project's preview URLs |
| `SEED_ON_EMPTY` | `true` | Seed demo data when the database has no users |
| `ALLOW_MEMORY_FALLBACK` | `true` | Use the in-memory DB if Atlas is unreachable (set `false` in production) |
| `SCHEMA_VALIDATION_ACTION` | `warn` | MongoDB `$jsonSchema` action: `warn` or `error` |

### Frontend (`.env` in the repository root locally · Vercel dashboard in production)

| Variable | Example | Description |
|---|---|---|
| `VITE_API_BASE_URL` | *(empty)* | Leave empty: locally the Vite proxy forwards `/api`, and on Vercel the site calls its own `/api` (`api/index.js`). Set it only if the API runs on a separate host; `/api` is added automatically |

Templates: [`server/.env.example`](server/.env.example) and [`.env.example`](.env.example).

## 5. Deployment: MongoDB Atlas → Vercel

The site and the API are deployed together as one Vercel project: Vite builds the site, and [`api/index.js`](api/index.js) exports the same Express app as a serverless function. [`vercel.json`](vercel.json) sends every `/api/*` request to it, so the site calls its own `/api`.

### 5.1 MongoDB Atlas
1. Create a free **M0** cluster at https://cloud.mongodb.com.
2. **Database Access** → add a user with *Read and write to any database*.
3. **Network Access** → add `0.0.0.0/0`. Vercel functions have no fixed outbound IPs.
4. **Connect → Drivers** → copy the URI, e.g. `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`.
   - URL-encode special characters in the password (`@` → `%40`).

The collections, indexes and schema validators are created automatically on first start. Demo data is seeded when the database is empty.

### 5.2 Vercel (site + API)
1. Vercel → **Add New → Project** → import the repo.
2. **Root Directory:** the repository root (`./`). Vercel detects the framework (*Vite*), build command `npm run build` and output folder `dist`.
3. **Environment Variables:** `MONGODB_URI` (your Atlas URI), `TOKEN_SECRET` (long random string) and `ALLOW_MEMORY_FALLBACK=false`. Do **not** set `VITE_API_BASE_URL`.
4. Deploy. The app uses hash routes (`#/listings`), so no rewrite rules are needed for the site.
5. Check `https://<your-project>.vercel.app/api/health`. It should return `"db":{"connected":true,"mode":"mongodb"}`.

> The first request after a quiet period starts a new function instance and opens the Atlas connection, so it can be slow. The client allows up to 70 seconds for the first load and shows a *"השרת מתעורר"* banner meanwhile.

## 6. Verification & scripts

| Where | Command | What it does |
|---|---|---|
| server | `npm run dev` / `npm start` | Start the API (watch mode / production) |
| server | `npm run seed` | Wipe and re-seed the configured database |
| server | `npm run check` | `node --check` on every server file |
| server | `npm run verify` | Syntax check + **31** data-layer checks + **69** HTTP integration checks (RBAC, apartment sign-up, lead tools, debt algorithm, conflicts, cascade delete, ...) |
| root | `npm run dev` / `npm run build` / `npm run preview` | Vite (dev also starts the API) |
| root | `npm run verify` | **26** store/API/auth-flow checks against the real backend + **13** architecture/logic checks + production build |

Pass `--mongo` to `node scripts/verifyPhase1.js` or `node scripts/verifyPhase2.js` to run them against `MONGODB_URI` instead of the in-memory database.

## 7. Architecture in one minute

- **Backend** - every request follows `HTTP → middleware (helmet, cors, json, logger, connectDb, auth, roles) → routes → controllers → services → repositories → MongoDB`.
  - Controllers only translate HTTP.
  - All business rules live in **services**: debt simplification, time-slot conflict detection, a limit of 5 applicants per room, ownership checks, cascade deletes, statistics.
  - **Repositories** are the only code that touches collections.
- **Frontend** - components never call `fetch`. Data flows `component → hook / useApiStore action → services/api.js → API`, and each action returns `{ ok, data | error }` with Hebrew toasts.
- **RBAC** is enforced twice:
  - **frontend:** `src/app/routes.js` and `useRouteGuard` decide what each role can open;
  - **server:** `requireRoles` handles roles, and `accessService` handles ownership: every user acts only inside their own apartment, and only its lead can manage it.
  - The server re-reads the user's role from the database on every request, so a forged token claim has no effect.
- The full project documentation (requirements, diagrams, maintainer and user guide) is in **[`DiraPlus_Submission_Book.pdf`](DiraPlus_Submission_Book.pdf)** (Word version: `DiraPlus_Submission_Book.docx`).

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| Red *"טעינת הנתונים נכשלה"* banner | The API is not reachable. Check that the server is running, and in production check `VITE_API_BASE_URL` |
| CORS error in the browser console | Only when the API runs on another host: its `CLIENT_ORIGIN` must exactly match the site origin (no trailing slash) |
| `MongoServerSelectionError` in the Vercel function logs | Atlas Network Access must include `0.0.0.0/0`; check the user and password in the URI |
| Blue *"מצב הדגמה"* banner in production | `MONGODB_URI` is missing in the Vercel project, so the server is using the in-memory DB |
| Logged out unexpectedly | The token expired (`TOKEN_TTL_HOURS`) or `TOKEN_SECRET` changed. Log in again |
| `EPERM` during `npm ci` on Windows | A running dev server holds `esbuild.exe` or Rollup's native module open. Stop `npm run dev` first |
