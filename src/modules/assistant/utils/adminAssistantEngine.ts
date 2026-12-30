import type { UserAccount } from '../../../types';
import type { AdminDailyCampaignSummary } from '../../progress/utils/dailyTargetEngine';
import type { GroupDashboardSummary } from '../../groups/types/group';
import { compareClassNames } from '../../groups/services/groupService';

export interface AssistantActionLink {
  label: string;
  to?: string;
  downloadClassDailyPdf?: string; // class name or 'all'
}

export interface AssistantStatPill {
  label: string;
  value: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  bullets?: string[];
  stats?: AssistantStatPill[];
  actions?: AssistantActionLink[];
  timestamp: string;
}

export interface AssistantDataContext {
  students: UserAccount[];
  dailySummary: AdminDailyCampaignSummary;
  groupSummary: GroupDashboardSummary;
}

export const SUGGESTED_PROMPTS: string[] = [
  "Today's summary",
  'Top reciter today',
  'Best performing class',
  'Not started today',
  'Class 1 report',
  'Completed Khatms',
];

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function makeReply(
  text: string,
  extra?: Partial<Omit<AssistantMessage, 'id' | 'role' | 'text' | 'timestamp'>>,
): AssistantMessage {
  return {
    id: `ast-${Date.now().toString(36)}-${Math.floor(Math.random() * 9000 + 1000)}`,
    role: 'assistant',
    text,
    timestamp: nowTimeLabel(),
    ...extra,
  };
}

export function createWelcomeMessage(ctx: AssistantDataContext): AssistantMessage {
  return makeReply(
    `Assalamu Alaikum. I'm Monu, your live Huda analytics assistant. Ask me about Classes 1–10, daily Juz, top reciters, or any student.`,
    {
      stats: [
        { label: 'Students', value: String(ctx.students.length) },
        { label: 'Juz Today', value: String(ctx.dailySummary.totalJuzReadToday) },
        { label: 'Hit Rate', value: `${ctx.dailySummary.overallAchievementPercent}%` },
      ],
    },
  );
}

/**
 * Deterministic local analytics assistant over live Huda data.
 * Runs 100% client-side with zero external API keys required;
 * designed so a Gemini / server-side LLM backend can plug in cleanly in Phase 7.
 */
export function answerAdminQuery(rawQuery: string, ctx: AssistantDataContext): AssistantMessage {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return makeReply('Please type a question about your students, classes, daily Juz, or Khatms.');
  }

  const { dailySummary, groupSummary, students } = ctx;

  // 1. Specific Class report ("class 1", "class 5", "c3", etc.)
  const classMatch = /\bclass\s*(\d{1,2})\b/i.exec(q) ?? /\bc(\d{1,2})\b/i.exec(q);
  if (classMatch) {
    const className = `Class ${Number(classMatch[1])}`;
    const dailyRow = dailySummary.groupRows.find(
      (g) => g.groupName.toLowerCase() === className.toLowerCase(),
    );
    const khatmStat = groupSummary.groupStats.find(
      (g) => g.group.name.toLowerCase() === className.toLowerCase(),
    );
    const classStudents = dailySummary.studentRows.filter(
      (r) => r.groupName.toLowerCase() === className.toLowerCase(),
    );

    if (!khatmStat && classStudents.length === 0) {
      return makeReply(`I couldn't find any students enrolled in ${className} yet.`, {
        actions: [{ label: 'Manage Classes', to: '/admin/groups' }],
      });
    }

    const bullets = classStudents
      .slice(0, 8)
      .map(
        (s) =>
          `${s.studentName}: ${s.daily.juzReadToday}/${s.daily.dailyTarget} Juz today (${s.daily.totalAyahsRecited} ayahs) · ${s.completedKhatms} Khatm(s)`,
      );

    return makeReply(
      `Here is the live performance report for ${className} on ${dailySummary.date}:`,
      {
        stats: [
          { label: 'Students', value: String(khatmStat?.studentCount ?? classStudents.length) },
          { label: 'Today Juz', value: String(dailyRow?.totalJuzRead ?? 0) },
          { label: 'Khatms', value: String(khatmStat?.totalCompletedKhatms ?? 0) },
          { label: 'Hit %', value: `${dailyRow?.achievementPercent ?? 0}%` },
        ],
        bullets: bullets.length > 0 ? bullets : ['No students assigned to this class yet.'],
        actions: [
          { label: `Download ${className} Daily PDF`, downloadClassDailyPdf: className },
          { label: 'Open Classes', to: '/admin/groups' },
        ],
      },
    );
  }

  // 2. Top reciter today / poster
  if (
    q.includes('top reciter') ||
    q.includes('most juz') ||
    q.includes('highest today') ||
    q.includes('best student') ||
    q.includes('winner') ||
    q.includes('poster')
  ) {
    const activeToday = dailySummary.studentRows.filter((r) => r.daily.totalAyahsRecited > 0);
    if (activeToday.length === 0) {
      return makeReply(
        `No students have logged recitation on ${dailySummary.date} yet. Once entries are recorded, I can identify the top reciter automatically.`,
        { actions: [{ label: 'Open Poster Generator', to: '/admin/poster' }] },
      );
    }

    const top3 = activeToday.slice(0, 3);
    const winner = top3[0];
    return makeReply(
      `Top reciter on ${dailySummary.date} is ${winner.studentName} (${winner.groupName}) with ${winner.daily.juzReadToday} Juz recited (${winner.daily.totalAyahsRecited.toLocaleString()} ayahs)!`,
      {
        stats: [
          { label: '#1 Reciter', value: winner.studentName.split(' ')[0] },
          { label: 'Juz Today', value: `${winner.daily.juzReadToday}` },
          { label: 'Ayahs', value: winner.daily.totalAyahsRecited.toLocaleString() },
        ],
        bullets: top3.map(
          (r, i) =>
            `#${i + 1} ${r.studentName} (${r.groupName}) — ${r.daily.juzReadToday} Juz · ${r.daily.totalAyahsRecited.toLocaleString()} ayahs · ${r.targetStreakDays}d streak`,
        ),
        actions: [
          { label: 'Create Winner Poster', to: '/admin/poster' },
          { label: `Download ${winner.groupName} PDF`, downloadClassDailyPdf: winner.groupName },
        ],
      },
    );
  }

  // 3. Best performing class / class ranking
  if (
    (q.includes('best') || q.includes('top') || q.includes('high') || q.includes('rank')) &&
    (q.includes('class') || q.includes('group'))
  ) {
    const ranked = [...groupSummary.groupStats]
      .filter((s) => s.studentCount > 0 || s.totalCompletedKhatms > 0)
      .sort((a, b) => {
        if (b.totalCompletedKhatms !== a.totalCompletedKhatms) {
          return b.totalCompletedKhatms - a.totalCompletedKhatms;
        }
        if (b.averagePartialPercent !== a.averagePartialPercent) {
          return b.averagePartialPercent - a.averagePartialPercent;
        }
        return b.combinedPartialAyahs - a.combinedPartialAyahs;
      });

    if (ranked.length === 0) {
      return makeReply('No classes have enrolled students yet.', {
        actions: [{ label: 'Open Classes', to: '/admin/groups' }],
      });
    }

    const best = ranked[0];
    return makeReply(
      `${best.group.name} is currently the #1 highest performing class with ${best.totalCompletedKhatms} completed Khatm(s) and ${best.averagePartialPercent}% average progress.`,
      {
        stats: [
          { label: '#1 Class', value: best.group.name },
          { label: 'Khatms', value: String(best.totalCompletedKhatms) },
          { label: 'Avg %', value: `${best.averagePartialPercent}%` },
        ],
        bullets: ranked.slice(0, 5).map(
          (g, i) =>
            `#${i + 1} ${g.group.name} — ${g.totalCompletedKhatms} Khatm(s) · ${g.averagePartialPercent}% avg · ${g.studentCount} students`,
        ),
        actions: [
          { label: `Download ${best.group.name} PDF`, downloadClassDailyPdf: best.group.name },
          { label: 'Open Classes', to: '/admin/groups' },
        ],
      },
    );
  }

  // 4. Not started / below target / pending today
  if (
    q.includes('not started') ||
    q.includes('haven\'t read') ||
    q.includes('havent read') ||
    q.includes('missing') ||
    q.includes('below target') ||
    q.includes('pending') ||
    q.includes('incomplete')
  ) {
    const wantsBelow = q.includes('below') || q.includes('incomplete');
    const matches = dailySummary.studentRows.filter((r) =>
      wantsBelow
        ? r.daily.status === 'in_progress' || r.daily.status === 'not_started'
        : r.daily.status === 'not_started',
    );

    if (matches.length === 0) {
      return makeReply(
        wantsBelow
          ? `MashaAllah! Every student has achieved today's ${dailySummary.dailyTarget} Juz target.`
          : `MashaAllah! Every student has logged at least some reading on ${dailySummary.date}.`,
      );
    }

    return makeReply(
      `Found ${matches.length} student${matches.length === 1 ? '' : 's'} ${
        wantsBelow ? 'below the daily target' : 'who have not started reading'
      } on ${dailySummary.date}:`,
      {
        stats: [
          { label: 'Students', value: String(matches.length) },
          { label: 'Target', value: `${dailySummary.dailyTarget} Juz` },
        ],
        bullets: matches
          .slice(0, 12)
          .map(
            (s) =>
              `${s.studentName} (${s.groupName}) — ${s.daily.juzReadToday}/${s.daily.dailyTarget} Juz · ${s.daily.remainingJuz} Juz remaining`,
          ),
        actions: [
          { label: 'View Daily Analysis', to: '/admin' },
          { label: 'Download All Daily PDFs', downloadClassDailyPdf: 'all' },
        ],
      },
    );
  }

  // 5. Completed Khatms
  if (q.includes('khatm') || q.includes('complete') || q.includes('finish')) {
    const finishers = groupSummary.groupStats
      .flatMap((g) => g.members)
      .filter((m) => m.progress.completedKhatms > 0)
      .sort((a, b) => {
        if (b.progress.completedKhatms !== a.progress.completedKhatms) {
          return b.progress.completedKhatms - a.progress.completedKhatms;
        }
        return b.progress.currentKhatmAyahsCompleted - a.progress.currentKhatmAyahsCompleted;
      });

    const totalKhatms = finishers.reduce((s, m) => s + m.progress.completedKhatms, 0);

    if (finishers.length === 0) {
      return makeReply('No students have completed a full sequential Khatm yet.', {
        actions: [{ label: 'Open Analytics', to: '/admin/analytics' }],
      });
    }

    return makeReply(
      `${finishers.length} student${finishers.length === 1 ? ' has' : 's have'} completed a total of ${totalKhatms} sequential Khatm${totalKhatms === 1 ? '' : 's'}.`,
      {
        stats: [
          { label: 'Finishers', value: String(finishers.length) },
          { label: 'Total Khatms', value: String(totalKhatms) },
        ],
        bullets: finishers.slice(0, 10).map(
          (m) =>
            `${m.student.fullName} (${m.student.groupName || 'Unassigned'}) — ${m.progress.completedKhatms} Khatm(s) · Khatm #${m.progress.currentKhatmNumber} (${m.progress.currentKhatmPercentage}%)`,
        ),
        actions: [{ label: 'Open Cohort Analytics', to: '/admin/analytics' }],
      },
    );
  }

  // 6. Daily / overall summary
  if (
    q.includes('summary') ||
    q.includes('today') ||
    q.includes('report') ||
    q.includes('overview') ||
    q.includes('status') ||
    q.includes('pdf') ||
    q.includes('stats')
  ) {
    const sortedClasses = [...dailySummary.groupRows].sort((a, b) =>
      compareClassNames(a.groupName, b.groupName),
    );
    return makeReply(
      `Here is the live Huda campaign summary for ${dailySummary.date} (target: ${dailySummary.dailyTarget} Juz/day):`,
      {
        stats: [
          { label: 'Enrolled', value: String(dailySummary.totalEnrolledStudents) },
          { label: 'Achieved', value: String(dailySummary.studentsAchievedTarget) },
          { label: 'Below', value: String(dailySummary.studentsBelowTarget) },
          { label: 'Juz Today', value: String(dailySummary.totalJuzReadToday) },
        ],
        bullets: sortedClasses.map(
          (c) =>
            `${c.groupName}: ${c.totalJuzRead} Juz read · ${c.achievedCount}/${c.studentCount} hit target (${c.achievementPercent}%)`,
        ),
        actions: [
          { label: 'Download All Daily PDFs', downloadClassDailyPdf: 'all' },
          { label: 'Create Top Reciter Poster', to: '/admin/poster' },
          { label: 'Open Analytics', to: '/admin/analytics' },
        ],
      },
    );
  }

  // 7. Lookup student by name or username
  const matchedStudents = students.filter((s) => {
    const full = s.fullName.toLowerCase();
    const user = s.username.toLowerCase();
    return (
      q.includes(user) ||
      full.split(/\s+/).some((part) => part.length >= 3 && q.includes(part))
    );
  });

  if (matchedStudents.length > 0) {
    const stu = matchedStudents[0];
    const dailyRow = dailySummary.studentRows.find((r) => r.studentId === stu.id);
    const memberInfo = groupSummary.groupStats
      .flatMap((g) => g.members)
      .find((m) => m.student.id === stu.id);

    return makeReply(
      `${stu.fullName} (@${stu.username}) is in ${stu.groupName || 'Unassigned'}.`,
      {
        stats: [
          { label: 'Today Juz', value: `${dailyRow?.daily.juzReadToday ?? 0}` },
          { label: 'Khatms', value: String(memberInfo?.progress.completedKhatms ?? 0) },
          { label: 'Cycle %', value: `${memberInfo?.progress.currentKhatmPercentage ?? 0}%` },
          { label: 'Streak', value: `${dailyRow?.targetStreakDays ?? 0}d` },
        ],
        bullets: [
          `Today's ayahs: ${(dailyRow?.daily.totalAyahsRecited ?? 0).toLocaleString()} (remaining: ${dailyRow?.daily.remainingJuz ?? dailySummary.dailyTarget} Juz)`,
          memberInfo
            ? `Next expected position: Surah ${memberInfo.progress.nextExpectedSurah}:${memberInfo.progress.nextExpectedAyah} (Page ${memberInfo.progress.nextExpectedPage}, Juz ${memberInfo.progress.nextExpectedJuz})`
            : 'No sequential cursor data yet.',
        ],
        actions: [
          { label: 'Manage Students', to: '/admin/students' },
          ...(stu.groupName
            ? [{ label: `Download ${stu.groupName} PDF`, downloadClassDailyPdf: stu.groupName }]
            : []),
        ],
      },
    );
  }

  // 8. Help / fallback
  return makeReply(
    "I can analyze your live Huda data instantly! Try asking me things like:",
    {
      bullets: [
        "\"Today's summary\" — full daily campaign KPIs & class totals",
        '"Top reciter today" — #1 and Top 3 students by Juz read',
        '"Best performing class" — class rankings by Khatms & progress',
        '"Not started today" or "Below target" — follow-up list',
        '"Class 1 report" — breakdown & PDF link for any class (1–10)',
        '"Completed Khatms" or any student\'s name (e.g., "Amina")',
      ],
      actions: [
        { label: 'Open Poster Generator', to: '/admin/poster' },
        { label: 'Open Classes', to: '/admin/groups' },
      ],
    },
  );
}
