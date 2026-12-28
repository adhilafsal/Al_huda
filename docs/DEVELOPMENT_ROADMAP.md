# Development Roadmap — Ramadan Quran Tracker

1. **Phase 1 — Foundation, Architecture & Complete Design System** ✅
   - Project scaffold, QuranZen visual language, CSS tokens, reusable UI library, 114-surah metadata, modular mock service layer, Journey dashboard.
2. **Phase 2 — Authentication, User Management & Role-Based Access** ✅
   - Cleanup of student navigation, `IAuthService` / `mockAuthService`, `IAccountService` foundation, `super_admin` / `admin` / `student` roles, QuranZen Login page, session persistence & expiry, strict route guards.
3. **Phase 3 — Complete Quran Reader & Verified Metadata Engine** ✅
   - Verified 604-page Madani Mushaf dataset (Tanzil CC BY 3.0) + Public Domain translations (`en.pickthall`, `en.yusufali`), full reader at `/student/read-quran`, bookmarks, reading preferences, recitation handoff.
4. **Phase 4 (Revised) — Automatic Recitation Recording & Exception Flags** ✅
   - Mandatory approval workflow removed; immediate recording & exception flags (`normal`, `flagged`, `excluded`); canonical range engine; `/student/records` & `/admin/records`; immutable audit trail.
5. **Phase 5 (Sequential Khatm) — Strict Sequential Khatm Tracking & Analytics** ✅
   - Independent per-student reading cursor (`Surah 1:1 → 114:6`), auto-locked `Log Recitation`, unlimited consecutive Khatms, clean 5-card Journey dashboard, private Student & Admin Analytics.
6. **Phase 6.1 — Student Management Module (`/admin/students`)** ✅
   - Full CRUD student management, duplicate username/ID prevention, activate/deactivate/suspend/reactivate with confirmation dialogs, mock password reset, account audit trail, search/status/group filters, sorting, pagination, real Khatm progress columns, and zero progress loss.
7. **Phase 6.2 — Bulk Student Import & Excel Management (`/admin/students/import`)** ✅
   - `.xlsx` and `.csv` templates, drag-and-drop upload, preview & inline correction, in-file & existing duplicate detection (`Skip` / `Update`), real-time import progress, import/error reports, formula-injection-safe exports (All/Active/Inactive/Suspended/Selected/Filtered), audit logging.
8. **Phase 6.3 — Student Groups & Account Management (`/admin/groups`)** ✅
   - Official `Darul Hasanath` branding, group CRUD, member detail view, single/bulk assign/transfer/remove with confirmation, sequential Khatm group statistics, account details modal.
9. **Phase 6.4 — Competition Configuration & Management (`/admin/competition`)** ✅
   - Full competition lifecycle (`draft → scheduled → active → paused → completed → archived`), single-active conflict guard, eligibility modes (`all_active`, `selected_groups`, `selected_students`), configurable Khatm/group/participation targets, private sequential Khatm leaderboard, preserved historical snapshots, immutable audit log.
10. **Phase 6.5 — Prize Tiers & Competition Rules (`/admin/competition`)** ✅
    - Prize CRUD, reorder, toggle, reassignment, visual Darul Hasanath prize preview, duplicate prevention, configurable tie-breaking policies, tie review/resolution, winner finalization snapshots, authorized corrections, and immutable audit trail.
11. **Phase 6.6 — Leaderboard, Reports & Exports (`/admin/competition`)** ✅
    - Private individual & group leaderboards, filters, winner presentation, Student Performance Inspector, Recharts charts, formula-safe CSV, Excel (`.xlsx`), and multi-page PDF exports.
12. **Phase 6.7 — Super Admin Management (`/admin/system`)** ✅
    - `super_admin`-only dashboard, administrator account management with last-active Super Admin protection, role boundaries, and unified global audit viewer.
13. **Phase 6.8 — System Settings & Global Audit (`/admin/system/settings`)** ✅
    - Super Admin settings console (Institution, Competition Defaults, Account Security with live session TTL, Application Prefs), confirmation dialogs, System Activity Monitor, and CSV/XLSX/PDF global audit exports.
14. **Phase 6.9 — Complete System Verification & Performance** ✅
    - Route-based code splitting, Rollup `manualChunks`, full 12-suite verification, security & RBAC review, and updated final documentation.
15. **Phase 7 — Supabase Integration & Production Hardening** *(Not Started)*
    - Replace mock providers with Supabase Auth + PostgreSQL + atomic RPC + strict RLS; remove `src/data/devAccounts.ts`; resolve `xlsx` advisory and add Unicode/Arabic PDF support if needed.
