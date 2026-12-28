# Project Architecture — Ramadan Quran Tracker

## Overview
The application follows a modular layered architecture separating **UI components**, **state/context**, **service contracts**, and **data adapters** so local mock services can be replaced by **Supabase** in the final integration phase without rewriting pages or components.

```text
src/
├── components/
│   ├── auth/        # RequireAuth, RequireRole, RedirectIfAuthenticated, RoleHomeRedirect
│   ├── layout/      # AppShell (role-aware header & profile menu), PageHeader
│   └── ui/          # QuranZen design-system primitives (retained internally even after nav cleanup)
├── context/
│   ├── AuthContext.tsx     # Session restoration, login/logout, expiry notice, RBAC helpers
│   └── AppDataContext.tsx  # Recitation logs, progress, bookmarks, competition preview
├── data/
│   ├── surahs.ts           # All 114 surahs (6,236 ayahs)
│   ├── mockData.ts         # Phase 1 realistic demo recitation & competition data
│   └── devAccounts.ts      # Development-only simulated user records (DO NOT DEPLOY)
├── pages/                  # Student pages, Admin/Super Admin pages, Login, Unauthorized
├── services/
│   ├── interfaces.ts       # IAuthService, IAccountService, IProfileService, IRecitationService, IBookmarkService, ICompetitionService
│   ├── config.ts           # Data provider mode ('local' | 'supabase')
│   ├── storage.ts          # Safe typed localStorage helper (dev persistence only)
│   ├── index.ts            # Unified service container
│   ├── mock/               # Phase 1 & 2 mock adapters
│   └── supabase/           # Future Supabase schema & username-to-auth mapping blueprint
├── types/                  # Strict TypeScript domain models (user, auth, quran, competition, analytics)
└── utils/
    └── rbac.ts             # Central role labels, permissions, and redirect helpers
```

## Authentication & Authorization Architecture (Phase 2)

### Core Components
1. **`IAuthService` (`src/services/interfaces.ts`)**
   - `login(credentials)` -> validates non-empty username/password, checks account status, returns typed `AuthResult`.
   - `logout()` -> clears session.
   - `restoreSession()` -> restores active session on page refresh, checks expiry, and re-validates live account status.
   - `resolveAuthIdentity(username)` -> placeholder hook for secure future username-to-Supabase Auth identity resolution.
2. **`mockAuthService` (`src/services/mock/mockAuthService.ts`)**
   - Simulates async login latency, session token creation, 8-hour session expiry (`DEFAULT_SESSION_TTL_MS`), and immediate session revocation if an account becomes `inactive` or `suspended`.
3. **`mockAccountService` (`src/services/mock/accountService.ts`)**
   - Foundation for admin account management supporting `active`, `inactive`, `suspended` states plus `suspendAccount`, `reactivateAccount`, `deactivateAccount`, and `recordLastLogin`.
4. **`AuthContext` (`src/context/AuthContext.tsx`)**
   - Hydrates session on startup, broadcasts expired-session notices, and exposes `user`, `isAuthenticated`, `isLoading`, `login`, `logout`, `hasPermission`.
5. **Route Guards (`src/components/auth/ProtectedRoute.tsx`)**
   - Protect **direct URL navigation**, not just menu visibility.

### Role & Permission Matrix

| Capability / Route | Student | Admin | Super Admin |
|---|---|---|---|
| `/login`, `/unauthorized` | Public | Public | Public |
| `/student`, `/student/log`, `/student/surahs`, `/student/bookmarks`, `/student/analytics`, `/student/profile` | Allowed | Restricted (`/unauthorized`) | Allowed |
| `/admin`, `/admin/records` | Restricted (`/unauthorized`) | Allowed | Allowed |
| `/admin/competition` (private leaderboard) | Restricted (`/unauthorized`) | Allowed | Allowed |
| `/admin/system` (system config / admin mgmt) | Restricted (`/unauthorized`) | Restricted (`/unauthorized`) | Allowed |
| Legacy `/competition` URL | Redirects → `/admin/competition` → Restricted | Allowed | Allowed |

## Phase 3 Quran Module (`src/modules/quran/`)
- Verified local static datasets in `public/data/quran/` (`quran-meta.json`, `quran-uthmani.json`, `en.pickthall.json`, `en.yusufali.json`), lazy-loaded and cached by `quranDataService`.
- Reusable `QuranMetadataEngine` calculates exact Madani 604-page boundaries, Juz/Hizb/Rub el Hizb positions, cross-surah & partial-Juz validation, and `RecitationHandoffPayload` for Phase 4.
- Student navigation updated to: **Journey**, **Read Quran**, **Log Recitation**, **Profile**. Admin navigation remains strictly separate.

## Phase 4 Recitation Module (`src/modules/recitation/`) — Automatic Recording Revision
- Unified canonical `RecitationRecord` (with `flag: 'normal' | 'flagged' | 'excluded'`) & `RecitationAuditLog` models (`src/modules/recitation/types/`).
- No mandatory approval queue: every valid submission is recorded immediately and counted in official unique Quran coverage.
- `resolveRecitationRange()` normalizes Page, Surah/Ayah, Juz, and Combined references via Phase 3's `QuranMetadataEngine`, cross-validating conflicts and deriving omitted fields.
- `analyzeRangeOverlap()` and `computeOfficialCoverage()` deduplicate repeated/overlapping ayahs and exclude only records explicitly flagged `excluded` by an admin.
- Routes: `/student/log` (multi-method submission & edit), `/student/records` (My Records & daily/overall stats), `/admin/records` (cohort overview, exception flags, overlap detection, audit trail), `/admin/records/edit` (admin range correction).

## Phase 5 Progress & Sequential Khatm Module (`src/modules/progress/`)
- Official competition metric is **complete, strictly sequential Quran Khatms** (`Surah 1:1 → 114:6`, exact `6,236` ayahs).
- `computeStudentSequentialProgress()` and `validateSequentialSubmission()` (`utils/sequentialKhatmEngine.ts`) maintain an independent per-student cursor (`nextExpectedPosition`), reject skipped/out-of-order ranges, seal each Khatm at `114:6`, and reset automatically to `1:1` for unlimited consecutive Khatms.
- `Log Recitation` (`/student/log`) locks starting Surah/Ayah/Page/Juz to the cursor; students only choose the ending Surah/Ayah.
- `calculateAdminProgressSummary()` ranks privately for administrators by `completedKhatms` DESC (partial progress secondary).

## Phase 6.1 Student Management Module (`src/modules/students/`)
- Route: `/admin/students` (protected by `RequireRole allowedRoles={['admin', 'super_admin']}`).
- Extended `IAccountService` & `mockAccountService` with `createStudent`, `updateStudent`, `changeAccountStatus`, `resetStudentPassword`, and `listAccountAuditLogs`.
- Enforces duplicate username/Student ID prevention, admin-only role checks, confirmation dialogs for status changes, and immutable `AccountAuditLog` entries (never stores plaintext passwords).
- Preserves all historical recitation records and completed Khatms across edits, deactivations, suspensions, reactivations, and password resets.

## Phase 6.2 Bulk Student Import & Excel Management (`src/modules/students/`)
- Route: `/admin/students/import` (`RequireRole allowedRoles={['admin', 'super_admin']}`).
- Powered by SheetJS (`xlsx`) for native `.xlsx` templates/import/export + RFC-4180 CSV parser/exporter with CWE-1236 formula injection sanitization (`sanitizeSpreadsheetCell()`).
- Detects both in-file duplicates and existing database username/Student ID matches with explicit `skip` (default) or `update` handling. Never overwrites recitation records, completed Khatms, or sequential cursors.
- Never includes passwords in exports, error reports, or audit logs.

## Phase 6.3 Student Groups & Darul Hasanath Branding (`src/modules/groups/`)
- Official institution name configured centrally as **`Darul Hasanath`** (`SERVICE_CONFIG.institutionName`), applied across navigation, login, profile, admin views, and competition title (no invented email domains).
- Route: `/admin/groups` (`RequireRole allowedRoles={['admin', 'super_admin']}`).
- `groupService` manages group CRUD (renaming syncs assigned students), single/bulk assignment, transfers, and removal while enforcing one canonical group per student and writing immutable audit entries.
- `computeGroupDashboardSummary()` calculates group Khatm totals strictly via the Phase 5 sequential Khatm engine (partial progress never counted as completed Khatms).

## Phase 6.4 Competition Configuration & Management (`src/modules/competition/`)
- Route: `/admin/competition` (`RequireRole allowedRoles={['admin', 'super_admin']}`).
- Modules: `types/competition.ts`, `utils/competitionMetrics.ts`, `services/competitionManagementService.ts`, `pages/AdminCompetitionPage.tsx`.
- **Lifecycle state machine:** `draft → scheduled → active → paused → completed → archived` (valid transitions strictly enforced via `VALID_STATUS_TRANSITIONS`; single active competition conflict prevented).
- **Eligibility modes:** `all_active`, `selected_groups`, `selected_students` (always restricted to active `student` accounts).
- **Official ranking rules:** Delegates directly to Phase 5 `computeStudentSequentialProgress()`; ranks strictly by `completedKhatms` DESC, with `currentKhatmAyahsCompleted` as secondary tie-breaker only. Targets never alter official Khatm calculations.
- **Historical preservation:** Transitioning to `completed` captures an immutable `finalResultsSnapshot`; `completed` and `archived` competitions are locked read-only.
- **Audit trail:** Every create, update, and status change writes an immutable `CompetitionAuditLog` (`rqt_v1_competition_audit_logs_v2` / `competition_audit_logs_v2`). Students are blocked at both UI route and service layers.

## Phase 6.5 Prize Tiers & Competition Rules (`src/modules/competition/`)
- Added `types/prize.ts`, `utils/winnerEngine.ts`, `services/prizeAndRulesService.ts`, and 3 tabbed panels in `AdminCompetitionPage.tsx`: `PrizeManagementPanel`, `RulesManagementPanel`, and `WinnerFinalizationPanel`.
- **Single ranking source:** `calculateWinners()` calls `computeCompetitionMetrics()` (Phase 6.4 / Phase 5 `sequentialKhatmEngine.ts`) — zero duplicate or conflicting ranking logic.
- **Prize model:** 6 prize types (`cash`, `trophy`, `certificate`, `gift`, `special_recognition`, `custom`), optional administrator-defined `prizeValue` (no hardcoded monetary amounts), duplicate name/position/category prevention, and separate special recognition awards.
- **Tie-breaking policies:** `khatm_then_partial_shared`, `khatm_then_partial_admin_review`, and `khatm_only_shared`. Standard competition ranking (`1, 1, 3`) preserves shared positions; identical results are never silently split.
- **Finalization & corrections:** Finalizing freezes an immutable `FinalizedCompetitionResults` snapshot (blocked if unresolved ties exist under admin-review policy). Subsequent changes require an authorized correction with a mandatory documented reason and append to `competition_prize_audit_v1`.

## Phase 6.6 Leaderboard, Reports & Exports (`src/modules/competition/`)
- Added `components/LeaderboardPanel.tsx`, `components/ReportsExportPanel.tsx`, and `utils/reportExportUtils.ts`.
- Private individual & group leaderboards, search/group/eligibility/sort filters, provisional vs finalized winner standing, and Student Performance Inspector reusing `computeStudentSequentialProgress()`.
- Recharts analytics (daily recitation activity & group completed Khatms).
- Three export formats for 7 report types: **CSV** (reusing CWE-1236 `sanitizeSpreadsheetCell` / `rowsToCsvString`), **Excel (`.xlsx`)** via SheetJS, and zero-dependency multi-page **`%PDF-1.4`** generator (`buildSimplePdfBytes`). Passwords and credentials are never exported.

## Phase 6.7 Super Admin Management (`src/modules/system/` & `src/pages/AdminSystemPage.tsx`)
- Route `/admin/system` restricted exclusively to `super_admin` via `RequireRole` and service-layer `assertSuperAdminActor()`.
- Extended `IAccountService` & `mockAccountService` with `createAdminAccount`, `updateAdminAccount`, `changeAdminAccountStatus`, and `resetAdminPassword` (never logs plaintext passwords).
- Protects the **last active Super Admin** from demotion, deactivation, or suspension.
- Global read-only audit viewer (`aggregateGlobalAuditLogs` & `filterGlobalAuditLogs`) unifies account, group, recitation, competition, and prize/rule audit trails.

## Phase 6.8 & 6.9 System Settings, Activity Monitor & Code Splitting
- Route `/admin/system/settings` (`RequireRole allowedRoles={['super_admin']}`) managed by `systemSettingsService` (`rqt_v1_system_settings_v1`, `rqt_v1_system_settings_audit_v1`).
- **Live runtime wiring:** `mockAuthService.login()` reads `accountSecurity.sessionDurationHours` (clamped safely `1–24` hours).
- **Global Audit Export:** `buildGlobalAuditExportPayload()` supports formula-safe CSV, Excel (`.xlsx`), and `%PDF-1.4` exports without credentials.
- **Performance (Phase 6.9):** `src/App.tsx` lazy-loads route pages via `React.lazy()` + `Suspense`; `vite.config.ts` splits `vendor-react`, `vendor-charts`, `vendor-xlsx`, and `vendor-icons`.

## Mock Authentication Limitations
- Passwords in `src/data/devAccounts.ts` are **plaintext development-only fixtures** and must never ship to production.
- `localStorage` session storage (`rqt_v1_dev_auth_session`) is **NOT a security boundary** and can be inspected/tampered with in DevTools.
- There is no real backend cryptographic signing, rate limiting, CSRF protection, or MFA yet.

## Future Supabase Integration Requirements
1. Replace `mockAuthService` with a `supabaseAuthService` implementing `IAuthService` using `@supabase/supabase-js`.
2. Add a secure server-side Edge Function / RPC to map human-readable **usernames** to backing Supabase Auth email/UUID identities without exposing raw emails publicly.
3. Enforce **Row Level Security (RLS)** on every PostgreSQL table so role permissions are validated at the database layer — never solely in React route guards.
4. Store session tokens via Supabase Auth's secure session mechanism and remove `src/data/devAccounts.ts`.
