# Ramadan Quran Tracker

A serene, modern web application built to encourage students to recite more Quran during Ramadan, record daily recitation, monitor personal progress, and participate in an administrator-managed Quran completion challenge.

## Tech Stack
- **React 19** + **TypeScript (strict)** + **Vite 6**
- **Tailwind CSS v4** with semantic CSS variables (QuranZen-inspired design system)
- **React Router v7** with role-based route guards
- **Lucide React** icons & **Recharts** analytics
- Modular service layer prepared for future **Supabase** integration (not yet connected)

## Getting Started

```powershell
npm.cmd install
npm.cmd run dev
```

Build and type-check:
```powershell
npm.cmd run build
```

## Development-Only Test Accounts (Phase 2)

> **WARNING:** Authentication in Phase 2 is **simulated locally** (`mockAuthService`) and uses `localStorage` purely for development convenience. It is **NOT production-secure** and these credentials must never be deployed to production.

| Role | Username | Password (Dev Only) | Default Route |
|---|---|---|---|
| **Super Admin** | `superadmin` | `DevSuper!2026` | `/admin` |
| **Admin** | `admin` | `DevAdmin!2026` | `/admin` |
| **Student** | `student01` | `DevStudent!2026` | `/student` |

Additional status test accounts exist in `src/data/devAccounts.ts`:
- `student02` (`inactive`) — verifies inactive login rejection
- `student03` (`suspended`) — verifies suspended login rejection

## Navigation & Access Summary
- **Students** see **Journey**, **Read Quran** (`/student/read-quran`), **Log Recitation**, and **Profile**. `Design System` and `Competition` are hidden from student navigation.
- **Admins** access **Dashboard**, **Competition** (admin-only private leaderboard), and **Records** foundation.
- **Super Admins** additionally access **System** configuration (`/admin/system`) and cross-role student preview.

## Documentation
- [Project Architecture](docs/PROJECT_ARCHITECTURE.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Quran Reader Guide](docs/QURAN_READER.md)
- [Quran Metadata Source & Verification](docs/QURAN_METADATA_SOURCE.md)
- [Recitation Recording Guide](docs/RECITATION_RECORDING.md)
- [Recitation Verification & Audit](docs/RECITATION_VERIFICATION.md)
- [Quran Progress Engine](docs/QURAN_PROGRESS_ENGINE.md)
- [Multiple Completion Cycle System](docs/COMPLETION_CYCLE_SYSTEM.md)
- [Database Plan](docs/DATABASE_PLAN.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Phase Tracker](docs/PHASE_TRACKER.md)
- [Supabase Integration Blueprint](src/services/supabase/README.md)
