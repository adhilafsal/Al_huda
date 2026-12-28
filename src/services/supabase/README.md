# Supabase Integration Blueprint (Future Phase)

Supabase is intentionally **not connected** yet. All authentication, account, recitation, bookmark, and competition operations go through the interfaces in `../interfaces.ts`.

## Username-to-Auth-Identity Mapping (Phase 2 Requirement)

The UI uses **username-based login** (`student01`, `admin`, etc.). When migrating to Supabase Auth:

1. Maintain a `profiles` table containing unique `username` (citext/lowercased), `id uuid references auth.users(id)`, `role`, and `status`.
2. Create a secure **Edge Function** (preferred) or controlled **RPC** that accepts `{ username, password }`:
   - Looks up the user's status (`active` only — reject `inactive`/`suspended`).
   - Resolves `username` to its internal backing auth email (e.g., `<uuid>@auth.internal` or real managed email) without returning the email to unauthenticated callers.
   - Calls `supabase.auth.signInWithPassword(...)` and returns the authenticated session.
3. Implement `supabaseAuthService` fulfilling `IAuthService` (including `resolveAuthIdentity`) and swap it in `../index.ts`.
4. Remove `src/data/devAccounts.ts` and `mockAuthService`.

## Suggested PostgreSQL Schema

- `profiles` (`id uuid pk`, `student_id text unique`, `username text unique`, `full_name`, `role enum('super_admin','admin','student')`, `status enum('active','inactive','suspended')`, `group_name`, `daily_goal_ayahs`, `target_khatams`, `last_login_at`, `created_at`)
- `recitation_logs` (`id uuid pk`, `student_id uuid fk`, `surah_number int`, `from_ayah int`, `to_ayah int`, `ramadan_day int`, `note text`, `verified_by uuid`, `created_at`)
- `reading_positions` (`student_id uuid pk`, `surah_number int`, `ayah_number int`, `updated_at`)
- `bookmarks` (`id uuid pk`, `student_id uuid fk`, `surah_number int`, `ayah_number int`, `label text`, `note text`, `created_at`)
- `competitions` (`id uuid pk`, `title`, `description`, `start_date`, `end_date`, `target_khatams`, `status`, `created_by uuid`)
- `competition_participants` (`competition_id uuid fk`, `student_id uuid fk`, `joined_at`)

All tables must enforce **Row Level Security (RLS)** so students can only access their own records, admins manage students/competitions/private leaderboard, and only `super_admin` manages administrators and system configuration.
