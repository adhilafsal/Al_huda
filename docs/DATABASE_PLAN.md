# Database Plan — Future Supabase Integration

Supabase is **not connected** in Phase 3. This document aligns the Phase 2 Auth foundation and Phase 3 Normalized Quran Metadata Engine with the planned PostgreSQL schema.

## Core Tables

### 1. Identity & Access
- `profiles`: `id uuid pk references auth.users(id)`, `student_id text unique`, `username text unique`, `full_name text`, `role enum('super_admin','admin','student')`, `status enum('active','inactive','suspended')`, `group_name text`, `daily_goal_ayahs int`, `target_khatams int`, `last_login_at timestamptz`, `created_at timestamptz`

### 2. Normalized Reading Positions & Preferences
- `reader_preferences`: `user_id uuid pk references profiles(id)`, `arabic_font_size int`, `translation_font_size int`, `theme text`, `width text`, `show_translation boolean`, `translation_edition text`, `updated_at timestamptz`
- `last_opened_positions`: `user_id uuid pk references profiles(id)`, `mode text`, `surah_number int`, `ayah_number int`, `juz int`, `page int`, `updated_at timestamptz` *(navigation only — never counted as recitation)*
- `bookmarks`: `id uuid pk`, `user_id uuid fk references profiles(id)`, `surah_number int`, `ayah_number int`, `global_ayah int`, `label text`, `note text`, `created_at timestamptz`

### 3. Recitation Logs & Audit Trail (Automatic Recording Revision)
- `recitation_logs`: `id uuid pk`, `student_id uuid fk references profiles(id)`, `date date`, `start_time time`, `end_time time`, `start_position int`, `end_position int`, `start_surah int`, `start_ayah int`, `end_surah int`, `end_ayah int`, `start_page int`, `end_page int`, `start_juz int`, `end_juz int`, `total_ayahs int`, `reference_method text`, `source enum('manual','quran_reader')`, `flag enum('normal','flagged','excluded') default 'normal'`, `flag_reason text`, `flagged_by uuid references profiles(id)`, `flagged_at timestamptz`, `notes text`, `created_at timestamptz`, `updated_at timestamptz`
- `recitation_audit_logs`: `id uuid pk`, `record_id uuid fk references recitation_logs(id)`, `action enum('recorded','edited','deleted','flagged','excluded','restored')`, `previous_flag text`, `new_flag text`, `previous_summary text`, `new_summary text`, `actor_id uuid references profiles(id)`, `actor_role text`, `reason text`, `timestamp timestamptz` *(append-only immutable trail)*

### 4. Sequential Khatm Cycles & Student Cursor (Phase 5)
- `student_quran_progress`: `student_id uuid pk references profiles(id)`, `completed_khatms int default 0`, `current_khatm_number int default 1`, `next_expected_position int default 1`, `current_khatm_ayahs_completed int default 0`, `last_recorded_at timestamptz`
- `khatm_cycles`: `id uuid pk`, `student_id uuid fk references profiles(id)`, `khatm_number int`, `status enum('completed','in_progress')`, `start_date date`, `completion_date timestamptz`, `ayahs_completed int`, `recitation_record_ids uuid[]`, `unique(student_id, khatm_number)`
  *(Always deterministically reproducible from `recitation_logs` where `flag != 'excluded'` in canonical order `1:1 → 114:6`.)*

### 5. Competitions, Prizes, Groups & System Audit (Admin-Only / Super Admin)
- `student_groups`: `id uuid pk`, `name text unique`, `description text`, `status text`, `created_at timestamptz`
- `competitions`: `id uuid pk`, `name text`, `description text`, `year int`, `start_date date`, `end_date date`, `time_zone text`, `status text`, `participation_mode text`, `individual_khatm_target int`, `group_khatm_target int`, `participation_target_percent int`, `rules text`, `final_results_snapshot jsonb`, `created_at timestamptz`
- `prize_tiers`: `id uuid pk`, `competition_id uuid fk references competitions(id)`, `name text`, `position int`, `winner_category text`, `prize_type text`, `prize_value text`, `is_special_recognition boolean`, `is_active boolean`
- `competition_rules`: `competition_id uuid pk references competitions(id)`, `tie_break_policy text`, `prize_eligibility_rule text`, `require_min_completed_khatms int`, `finalization_conditions text`
- `finalized_competition_results`: `competition_id uuid pk references competitions(id)`, `snapshot jsonb`, `finalized_by uuid`, `finalized_at timestamptz`, `correction_count int`
- `system_settings`: `id int pk`, `institution jsonb`, `competition_defaults jsonb`, `account_security jsonb`, `application jsonb`, `updated_at timestamptz`
- `global_audit_logs`: `id uuid pk`, `source text`, `action text`, `target text`, `actor_id uuid`, `actor_role text`, `previous_summary text`, `new_summary text`, `reason text`, `timestamp timestamptz` *(append-only immutable)*

### 6. Daily Progress Tracking (Tharteel 3-Juz Target)
- `daily_reading_progress` *(optional materialized view / RPC-maintained cache — never an independent source of truth)*: `student_id uuid fk references profiles(id)`, `reading_date date`, `completed_juzs int default 0`, `juz_read numeric(6,2) default 0`, `partial_juz_progress numeric(4,2) default 0`, `total_ayahs_recited int default 0`, `first_position int`, `last_position int`, `daily_target int default 3`, `status enum('not_started','in_progress','target_achieved','target_exceeded')`, `session_count int default 0`, `submission_timestamps timestamptz[]`, `primary key (student_id, reading_date)`
- Canonical Juz boundaries stored in a read-only reference table `quran_juz_boundaries (juz_number int pk, start_global_ayah int, end_global_ayah int, ayah_count int)` matching `public/data/quran/quran-meta.json` (`1..148`, ..., `5673..6236`).
- All daily target calculations run server-side from `recitation_logs` (`flag != 'excluded'`) using `system_settings.institution->>'timeZone'` and `system_settings.competition_defaults->>'dailyJuzTarget'` (default `3`).

## Security Requirements (RLS)
- Students can read/write only their own `reader_preferences`, `last_opened_positions`, `bookmarks`, and insert/edit/delete their own non-excluded `recitation_logs` (`flag` defaults to `'normal'` and cannot be changed by students).
- Students have **read-only** access to their own `daily_reading_progress` and `student_quran_progress`; they can **never** update Juz totals or target achievement status directly.
- Admins can view all `recitation_logs`, correct erroneous records, flag/exclude/restore records with audit history, manage student statuses, and manage competitions & private leaderboards.
- Only `super_admin` can manage administrator accounts and system configuration.
