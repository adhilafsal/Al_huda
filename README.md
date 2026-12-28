# Ramadan Quran Tracker — Darul Hasanath

A serene, modern institutional web application for **Darul Hasanath** to encourage students to recite more Quran during Ramadan, read the complete verified 604-page Quran, record strict sequential daily recitation, and participate in an administrator-managed sequential Khatm competition.

> **Current Status:** **Phases 1 through 6.9 Complete** (Local Mock Backend). **NOT production-ready** until Phase 7 connects **Supabase Auth, PostgreSQL, atomic RPCs, and Row Level Security (RLS)**.

## Tech Stack
- **React 19** + **TypeScript (strict)** + **Vite 6** (with route-based code splitting & Rollup manual chunks)
- **Tailwind CSS v4** with semantic CSS variables (QuranZen-inspired design system)
- **React Router v7** with role-based route guards
- **Lucide React**, **Recharts**, and **SheetJS (`xlsx`)**
- Modular service contracts prepared for drop-in **Supabase** migration

## Development Commands

```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run typecheck
npm.cmd run build
```

## Development-Only Test Accounts

> **WARNING:** Local mock authentication (`mockAuthService`) uses `localStorage` purely for development convenience and is **NOT production-secure**. Never deploy `src/data/devAccounts.ts` to production.

| Role | Username | Password (Dev Only) | Default Route |
|---|---|---|---|
| **Super Admin** | `superadmin` | `DevSuper!2026` | `/admin` |
| **Admin** | `admin` | `DevAdmin!2026` | `/admin` |
| **Student** | `student01` | `DevStudent!2026` | `/student` |

Additional status test fixtures in `src/data/devAccounts.ts`: `student02` (`inactive`), `student03` (`suspended`).

## Navigation & Role Boundaries
- **Students (exactly 4 primary items):** **Journey** (`/student`), **Read Quran** (`/student/read-quran`), **Log Recitation** (`/student/log`), **Profile** (`/student/profile`). Competition & private leaderboards are strictly hidden and blocked.
- **Admins:** **Dashboard**, **Students** (CRUD + Bulk Import `.xlsx`/`.csv`), **Groups**, **Analytics**, **Records** (exception flags), and **Competition** (lifecycle, prizes, rules, private leaderboard, reports, CSV/XLSX/PDF exports).
- **Super Admins:** Full Admin access plus **System** (`/admin/system`), Admin Account Management, Global Immutable Audit Viewer, and **System Settings** (`/admin/system/settings`).

## Running Automated Tests (All 12 Suites)
Tests are bundled via `esbuild` and executed with Node's native test runner (`node:test`):
- ESM suites: `auth`, `quran`, `recitation`, `progress`, `sequentialKhatm`, `students`, `groups`, `competition`, `prizes`
- CJS suites (SheetJS): `bulkImport`, `reportsAndSuperAdmin`, `systemSettingsAndAudit`

## Documentation
- [Project Architecture](docs/PROJECT_ARCHITECTURE.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Quran Reader Guide](docs/QURAN_READER.md)
- [Quran Metadata Source & Verification](docs/QURAN_METADATA_SOURCE.md)
- [Recitation Recording Guide](docs/RECITATION_RECORDING.md)
- [Recitation Verification & Audit](docs/RECITATION_VERIFICATION.md)
- [Quran Progress Engine](docs/QURAN_PROGRESS_ENGINE.md)
- [Multiple Completion Cycle System](docs/COMPLETION_CYCLE_SYSTEM.md)
- [Database Plan (Phase 7 Supabase)](docs/DATABASE_PLAN.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Phase Tracker](docs/PHASE_TRACKER.md)
