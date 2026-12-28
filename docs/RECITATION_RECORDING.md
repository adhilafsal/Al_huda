# Automatic Recitation Recording & Range Normalization — Phase 4 (Revised)

## Automatic Recording Model
There is **no mandatory administrator approval queue** and no waiting period:
1. Student submits a session using **Page**, **Surah & Ayah**, **Juz**, or **Combined Check** at `/student/log`.
2. The canonical range engine (`src/modules/recitation/utils/recitationRangeEngine.ts`) validates the range against the verified 604-page Madani Mushaf dataset.
3. The record is saved immediately with `flag: 'normal'`.
4. The student's official unique Quran coverage updates immediately.
5. The record appears immediately on `/student/records`, `/student`, `/admin`, and `/admin/records`.

## Canonical Reference & Deduplication Rules
- Repeated recitation sessions are **saved** and never blocked.
- Repeated/overlapping ayahs are detected via `analyzeRangeOverlap()` and **never double-counted** in unique Quran coverage.
- `computeOfficialCoverage()` counts unique ayahs strictly from records where `flag !== 'excluded'`.
- Editing or deleting a record automatically recalculates unique coverage.
- Students can only edit or delete their own non-excluded records.
