# Design System — Ramadan Quran Tracker

Modeled faithfully on the **QuranZen** master dashboard reference.

## Color Tokens (`src/index.css`)
- **Canvas Ivory:** `#f3f5f0` (`--color-canvas`)
- **Surface White:** `#ffffff` (`--color-surface`)
- **Surface Tinted Sage:** `#eaf1ec` (`--color-surface-tinted`)
- **Surface Inset Row:** `#f4f6f3` (`--color-surface-inset`)
- **Primary Muted Emerald:** `#3e8a63` (`--color-primary`)
- **Secondary Sage:** `#68a080` (`--color-secondary`)
- **Supporting Accents:** Blue (`#527e9d`), Amber (`#c9854c`), Violet (`#7b6ea6`), Danger (`#c0564b`)
- **Text:** Charcoal (`#1c2620`), Secondary (`#5d6a62`), Muted (`#839087`)

## Reusable Components (`src/components/ui/`)
`Design System` was removed from the visible navigation in Phase 2, but all reusable design tokens and components remain preserved and actively used across the app:
- `Button`, `Input`, `Select`, `Card`, `StatCard`, `ProgressBar`, `ProgressRing`, `Badge`, `SurahNumberBadge`, `Tabs`, `EmptyState`.

## Navigation & Institutional Identity
- Official institution: **Darul Hasanath**
- Student navigation strictly contains **4 primary items**: `Journey`, `Read Quran`, `Log Recitation`, `Profile`.
- Admin navigation separates `Dashboard`, `Students`, `Groups`, `Analytics`, `Records`, `Competition`, plus `System` (`super_admin` only).

## Typography
- UI: `Plus Jakarta Sans`
- Arabic Surah names: `Amiri`
- Tabular numerals enabled for stats, progress percentages, and rankings.
