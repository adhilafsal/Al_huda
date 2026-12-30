# Daily Quran Reading Target System — Tharteel (Minimum 3 Juz/Day)

**Campaign:** Tharteel — Quran Completion Campaign  
**Official Default Target:** **3 Juz per student per day** (30 Juz = 1 complete Khatm in 10 days at target rate).  
**Configurability:** Super Admins can adjust `competitionDefaults.dailyJuzTarget` (`1–30`) in `/admin/system/settings`; the default remains `3`.

## 1. Architecture & Single Source of Truth
The Daily Target Engine (`src/modules/progress/utils/dailyTargetEngine.ts`) is **purely derived** from verified `RecitationRecord[]` entries using the exact same deduplication, exclusion (`flag !== 'excluded'`), deterministic sorting (`date`, `startTime`, `createdAt`, `id`), and strict sequential Khatm rules as `sequentialKhatmEngine.ts`.

- Opening the Quran reader **never** counts toward daily target progress.
- Only explicitly submitted sequential recitation records count.
- Duplicate record IDs are ignored.
- Falling below target never blocks submissions or erases previous progress.
- Existing competition rankings and prize calculations are **not** altered automatically.

## 2. Canonical Juz Boundary Calculation
Calculations **never** divide total ayahs by 30 (`6236 / 30` is inaccurate because Juz lengths vary from **110 ayahs in Juz 6** up to **564 ayahs in Juz 30**).

Instead, `calculateRangeJuzBreakdown()` intersects each sequential ayah range `[startPosition, endPosition]` with the verified 30 canonical Juz boundaries from `public/data/quran/quran-meta.json` (with byte-identical fallback constants `CANONICAL_JUZ_BOUNDARIES` for offline unit tests):

- For each overlapping Juz $j$:
  - $\text{overlapAyahs} = \min(\text{endPosition}, j.\text{endGlobalAyah}) - \max(\text{startPosition}, j.\text{startGlobalAyah}) + 1$
  - Fraction read in Juz $j$: $\text{overlapAyahs} / j.\text{ayahCount}$
  - Juz $j$ counts as **completed** only when `overlapEnd === j.endGlobalAyah` in canonical sequential order.
- A single session spanning multiple Juz boundaries (or crossing from Juz 30 of Khatm #1 into Juz 1 of Khatm #2) accumulates each Juz cleanly.

## 3. Daily Statuses & Timezone Handling
- Reading dates use the institution's configured IANA timezone (`institution.timeZone`, default `Asia/Kolkata`) via `Intl.DateTimeFormat('en-CA', ...)`.
- Multiple sessions on the same day accumulate into one `DailyReadingProgress` record (`firstPosition`, `lastPosition`, `completedJuzs`, `juzReadToday`, `partialJuzProgress`, `totalAyahsRecited`, `submissionTimestamps`, `recordIds`).
- Statuses (compared with epsilon `1e-6` to avoid floating-point rounding drift):
  - `not_started` — 0 ayahs submitted
  - `in_progress` — `0 < juzReadToday < dailyTarget`
  - `target_achieved` — `juzReadToday == dailyTarget`
  - `target_exceeded` — `juzReadToday > dailyTarget`
- Progress bars clamp to `100%` while preserving raw `achievementPercent` (e.g. `133.33%` for `4 / 3 Juz`).

## 4. Student & Admin Dashboards
- **Student Dashboard (`/student`):** `DailyTargetSection` shows **Today's Quran Reading** (Target, Progress, Remaining, Ayahs, progress bar, status badge), cumulative metrics (Total Juz Completed, Current Khatm Juz `X / 30`, Target Streak days, Campaign Achievement %), and full preserved **Daily Reading History**.
- **Admin Dashboard (`/admin`):** `AdminDailyCampaignSection` shows Enrolled, Achieved (with Exceeded count), Below Target, Not Started, Total Juz Read Today, Achievement %, Date/Student/Group/Status filters, Recharts Group Juz chart, Group-wise & Individual tables, and a **Configure Target** shortcut for Super Admins.
- **Reports & Exports:** Integrated into both the Admin Dashboard and `ReportsExportPanel` (`/admin/competition`) with formula-safe CSV (CWE-1236), Excel (`.xlsx`), and `%PDF-1.4` exports for Daily, Group Daily, Weekly, and Monthly campaign reports.

## 5. Phase 7 Supabase Compatibility
See [DATABASE_PLAN.md](DATABASE_PLAN.md) section `Daily Progress Tracking (Tharteel 3-Juz Target)`. Daily totals are derived server-side from `recitation_logs` (or maintained via atomic PostgreSQL RPC / trigger) with RLS ensuring students can never modify their own Juz totals or target achievement status directly.
