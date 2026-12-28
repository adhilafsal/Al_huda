# Complete Quran Reader — Phase 3 Guide

Route: **`/student/read-quran`** (accessible to `student` and `super_admin`; kept separate from admin navigation).

## Features Implemented
- **Complete Quran:** All 114 Surahs, 30 Juz, 604 Madani Mushaf pages, 6,236 Ayahs in verified Uthmani script (`Amiri Quran` font with full diacritics and RTL layout).
- **Navigation Modes:** Switch seamlessly between **Surah**, **Juz**, and **Page** views, with Previous/Next pagination, direct Mushaf page number jump, searchable **All 114 Surahs** & **All 30 Juz** index drawer, and quick jump (`2:255`, `36`, or surah name).
- **Reading Preferences (persisted per user in dev storage):**
  - Arabic font size (`22px`–`46px`)
  - 4 reading themes (`Pure White`, `Soft Ivory`, `Warm Sepia`, `Calm Night`)
  - Reading width (`Focused`, `Comfortable`, `Wide`)
  - Show/hide licensed translation (`Pickthall` or `Yusuf Ali`, Public Domain) with translator attribution
  - Transliteration disabled until a verified licensed dataset is available
- **Bookmarks:** Toggle per-ayah bookmarks directly from the reader, inspect them in the Quick Saved panel, and jump straight to bookmarked ayahs from both `/student/read-quran` and `/student/bookmarks`.
- **Continue Reading:** Tracks **last opened reader position** separately from confirmed recitation logs so opening or scrolling never inflates reading progress.
- **Reading Progress Distinction:** Explicitly separates:
  1. **Reader Position** (navigation only)
  2. **Confirmed Reading** (student-submitted logs)
  3. **Admin-Approved** (reserved for Phase 4 verification)
- **Phase 4 Recitation Handoff:** Clicking **"Record this recitation"** (optionally after selecting a start & end ayah range via the `Range` toggle) constructs a validated `RecitationHandoffPayload`, saves a temporary navigation draft, and routes to `/student/log` in **Combined** verification mode for immediate recording upon student confirmation.

## Module Structure
```text
src/modules/quran/
├── constants/    # Totals, themes, widths, verified editions catalog
├── types/        # Shared metadata, normalized positions, handoff contract
├── utils/        # QuranMetadataEngine + verbatim Bismillah display splitter
├── services/     # Lazy cached static JSON loader + per-user preferences service
├── hooks/        # useQuranMetadata, useQuranEdition, useReadingPreferences
├── components/   # QuranReader, SurahSelector, JuzSelector, AyahDisplay, QuranToolbar,
│                 # ReadingPreferences, BookmarkButton, ContinueReading, TranslationDisplay, ReadingProgress
└── pages/        # QuranReaderPage
```
