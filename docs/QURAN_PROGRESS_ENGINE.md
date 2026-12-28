# Quran Progress Engine — Phase 5

The reusable progress module lives in `src/modules/progress/` and is pure, deterministic, idempotent, and completely independent of UI components.

## Source of Truth
- Verified Quran length: **`6,236` ayahs** (sourced from Phase 3's `public/data/quran/quran-meta.json` — never estimated).
- Canonical coordinates: global ayah indices **`1..6236`**.

## Eligible Records
- **Included immediately:** `normal` and `flagged` records.
- **Excluded:** `excluded` records and deleted records.
- Zero mandatory approvals, waiting queues, or pending statuses.

## Calculated Metrics (`StudentProgressSnapshot`)
- `totalSessions`, `excludedSessions`, `flaggedSessions`
- `totalAyahsRecited` (sum across eligible sessions including legitimate repeats)
- `repeatedAyahsInActiveCycle`
- `completedCyclesCount` (full `6,236/6,236` completions)
- `currentCycleNumber` (`completedCyclesCount + 1`)
- `activeCycleUniqueAyahs`, `activeCyclePercent`, `remainingAyahs`
- `todaySessions`, `todayAyahs`, `consistencyStreakDays`, `lastActivityDate`
- `dailySeries`, `weeklySeries`, `monthlySeries`, `topSurahs`

## Analytics Routes
- **Student Analytics (`/student/analytics`):** Strictly scoped to the authenticated student's own records. Displays daily/weekly/monthly bars, cumulative unique progress curve, date filters, completion history, consistency streak, and most-read surahs.
- **Admin Analytics (`/admin/analytics`):** Restricted to `admin` and `super_admin`. Shows cohort totals, student-wise completion table with filters (student, date range, completion count, progress %), and per-student calculation inspection modal. No public leaderboard is exposed.
