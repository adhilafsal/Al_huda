# Ramadan Quran Tracker — Phase 1 Architecture Plan

## Vision & Design Reference
Inspired directly by the supplied **QuranZen** dashboard reference: serene soft ivory/grey-green canvas, crisp white cards with subtle borders, muted emerald primary actions, sage green secondary tones, pastel circular icon badges, generous whitespace, and calm readable typography (`Plus Jakarta Sans` + `Amiri` for Arabic surah names).

## Stack
- **React 19** + **TypeScript (strict)**
- **Vite 6**
- **Tailwind CSS v4** with semantic CSS variables in `src/index.css`
- **React Router v7** for client routing
- **Lucide React** for clean iconography
- **Recharts** for serene recitation analytics
- **Modular service layer** (`src/services/`) ready to swap `local` persistence for **Supabase** later with zero UI rewrites

## Directory Layout
```text
src/
├── components/
│   ├── layout/      # AppShell, PageHeader
│   └── ui/          # Reusable design-system primitives (Button, Input, Select, Card, StatCard, ProgressBar, ProgressRing, Badge, Tabs, EmptyState)
├── data/            # All 114 surahs metadata + initial realistic demo data
├── pages/           # Dashboard, All Surahs, Log Recitation, Bookmarks, Analytics, Competition, Design System
├── services/
│   ├── interfaces.ts   # Typed async contracts
│   ├── config.ts       # Data provider toggle ('local' | 'supabase')
│   ├── storage.ts      # Safe typed localStorage adapter
│   ├── mock/           # Working Phase 1 local implementations
│   └── supabase/       # Schema & adapter blueprint for future integration
└── types/           # Domain models (quran, user, competition, analytics)
```

## Roadmap
- **Phase 1 (Current):** Project foundation, architecture, CSS variables & complete QuranZen design system, reusable component library, modular mock services, and faithful dashboard shell.
- **Phase 2:** Authentication, student onboarding, Supabase integration, and role-based access (`student` / `admin`).
- **Phase 3:** Full daily recitation workflows, streak engine, khatam planner, and richer Juz/Surah visualizations.
- **Phase 4:** Admin competition console, cohort management, announcements, shareable journey cards, and exports.
