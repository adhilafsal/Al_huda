# Sequential Quran Khatm System — Official Architecture

## Core Competition Metric
The Ramadan competition ranks students primarily by **complete, strictly sequential Quran Khatms** (`Surah 1:1` → `Surah 114:6`, exact `6,236` ayahs in canonical order).
- Example: Student A (**10 Khatms**) ranks above Student B (**5 Khatms**) ranks above Student C (**1 Khatm**).
- Partial Khatm progress is always displayed separately and never counted as an additional Khatm.

## Strict Sequential Reading Cursor
Each student has an independent cursor (`StudentQuranProgress.nextExpectedPosition`):
- Starts at **Surah 1:1** (global ayah `1`).
- After recording `5:1–5:16`, the next expected position automatically becomes **`5:17`**.
- The **Log Recitation** page locks starting Surah, Ayah, Page, and Juz to the student's cursor; the student only selects the ending position.
- Out-of-order starts, skipped ayahs, reversed ranges, and duplicate submissions are rejected with the exact expected position.
- Cross-Surah, cross-Juz, and cross-page ranges are seamlessly supported.

## Multiple Unlimited Khatm Cycles
When a submission ends at **Surah 114:6** (global ayah `6,236`):
1. Current `KhatmCycle` is marked `completed` with its completion timestamp.
2. `completedKhatms` increments.
3. Next `KhatmCycle` (`khatmNumber + 1`) opens immediately.
4. `nextExpectedPosition` resets to **Surah 1:1** (global ayah `1`).
5. No maximum Khatm limit is imposed (supports 1, 2, 10, 100+ consecutive Khatms).

## Implementation
- Engine: `src/modules/progress/utils/sequentialKhatmEngine.ts`
- Models: `StudentQuranProgress`, `KhatmCycle` (`src/modules/progress/types/progress.ts`)
- Ranking & Admin Summary: `calculateAdminProgressSummary()` (`src/modules/progress/utils/progressCalculator.ts`)
- Service validation: `recitationRecordService.submitRecord({ enforceSequential: true })`
- Browsing or scrolling in the Quran Reader **never** advances the sequential cursor.
