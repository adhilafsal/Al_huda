# Administrative Exception Flags & Audit Trail — Phase 4 (Revised)

Mandatory approval workflows (`Pending`, `Approved`, `Rejected`, `Correction Requested`) have been **completely removed**.

## Lightweight Exception Flags
| Flag | Counts in Progress? | Purpose |
|---|---|---|
| `normal` | **Yes (immediately)** | Standard automatically recorded session |
| `flagged` | **Yes (still counted)** | Marked by an admin for follow-up/review |
| `excluded` | **No (removed)** | Explicitly excluded invalid record; can be restored |

- Flagging **never** automatically removes a record from a student's official progress.
- Only an administrator's explicit `excluded` action removes a record from official calculations.
- Students cannot flag, exclude, or modify other students' records.

## Admin Records Dashboard (`/admin/records`)
Shows live cohort metrics (no approval queue): Total Students, Total Sessions, Recorded Today, Unique Ayahs Covered, Avg Completion %, Most Active Students (admin-only private view), and Recent Activity.

Admins can filter by Student/Username, Date, Surah, Juz, and Flag State, inspect overlaps, flag/exclude/restore records (with required reason on flag/exclude), and correct erroneous ranges at `/admin/records/edit?edit=<id>`.

## Immutable Audit History
Every action (`recorded`, `edited`, `deleted`, `flagged`, `excluded`, `restored`) appends a `RecitationAuditLog` entry storing actor ID/name/role, previous & new flag/range summary, reason, and timestamp.
