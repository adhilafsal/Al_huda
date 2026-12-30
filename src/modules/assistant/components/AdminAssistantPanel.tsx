import {
  ArrowUp,
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  Clock,
  Download,
  Maximize2,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRecitation } from '../../../context/RecitationContext';
import { services } from '../../../services';
import type { UserAccount } from '../../../types';
import {
  buildDailyCampaignExportData,
  downloadExportReport,
  downloadSeparateClassPdfs,
} from '../../competition/utils/reportExportUtils';
import { groupService, type StudentGroup } from '../../groups';
import { computeGroupDashboardSummary } from '../../groups/utils/groupStats';
import { useAdminDailyCampaign } from '../../progress/hooks/useDailyTarget';
import { getTodayDateInTimeZone } from '../../progress/utils/dailyTargetEngine';
import { useQuranMetadata } from '../../quran';
import { getSystemSettingsSync } from '../../system/services/systemSettingsService';
import {
  answerAdminQuery,
  SUGGESTED_PROMPTS,
  type AssistantActionLink,
  type AssistantMessage,
} from '../utils/adminAssistantEngine';
import {
  isMonuVoiceMuted,
  setMonuVoiceMuted,
  speakMonuGreeting,
} from '../utils/monuVoice';

export interface AdminAssistantPanelProps {
  compact?: boolean;
  onNavigate?: () => void;
}

function getStatsGridClass(count: number, compact: boolean): string {
  if (count <= 2) return 'grid-cols-2';
  if (count === 3) return 'grid-cols-3';
  return compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4';
}

const STARTER_CARDS = [
  {
    prompt: "Today's summary",
    title: "Today's Summary",
    sub: 'KPIs & class totals',
    icon: BarChart3,
    tint: 'bg-[#f4efe2] text-[#9b7320]',
  },
  {
    prompt: 'Top reciter today',
    title: 'Top Reciter',
    sub: 'Most Juz read today',
    icon: Trophy,
    tint: 'bg-[#eceae4] text-[#141817]',
  },
  {
    prompt: 'Best performing class',
    title: 'Leading Class',
    sub: 'Classes 1–10 ranking',
    icon: Award,
    tint: 'bg-[#e7f3ee] text-[#186045]',
  },
  {
    prompt: 'Not started today',
    title: 'Pending Today',
    sub: 'Students to follow up',
    icon: Clock,
    tint: 'bg-[#faf0df] text-[#a36319]',
  },
] as const;

export function AdminAssistantPanel({
  compact = false,
  onNavigate,
}: AdminAssistantPanelProps) {
  const navigate = useNavigate();
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();
  const settings = getSystemSettingsSync();

  const [students, setStudents] = useState<UserAccount[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState<boolean>(() => isMonuVoiceMuted());

  const bottomRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    void Promise.all([
      services.accounts.listAccounts({ role: 'student' }),
      groupService.listGroups(),
    ]).then(([stuList, grpList]) => {
      setStudents(stuList);
      setGroups(grpList);
    });
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const todayDate = getTodayDateInTimeZone(settings.institution.timeZone);
  const dailySummary = useAdminDailyCampaign(students, todayDate);
  const groupSummary = useMemo(
    () => computeGroupDashboardSummary(groups, students, records, engine ?? undefined),
    [groups, students, records, engine],
  );

  const dataCtx = useMemo(
    () => ({ students, dailySummary, groupSummary }),
    [students, dailySummary, groupSummary],
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const sendQuery = (queryText: string) => {
    const clean = queryText.trim();
    if (!clean || isThinking) return;

    const userMsg: AssistantMessage = {
      id: `usr-${Date.now().toString(36)}`,
      role: 'user',
      text: clean,
      timestamp: new Date().toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    const reply = answerAdminQuery(clean, dataCtx);
    timerRef.current = window.setTimeout(() => {
      setMessages((prev) => [...prev, reply]);
      setIsThinking(false);
    }, 240);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuery(input);
  };

  const handleAction = async (action: AssistantActionLink) => {
    if (action.to) {
      navigate(action.to);
      onNavigate?.();
      return;
    }
    if (action.downloadClassDailyPdf) {
      if (action.downloadClassDailyPdf === 'all') {
        const payloads = groupSummary.groupStats.map((g) =>
          buildDailyCampaignExportData(dailySummary, g.group.name),
        );
        await downloadSeparateClassPdfs(payloads);
      } else {
        downloadExportReport(
          buildDailyCampaignExportData(dailySummary, action.downloadClassDailyPdf),
          'pdf',
        );
      }
    }
  };

  const handleReset = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setIsThinking(false);
    setMessages([]);
    setInput('');
  };

  const hasConversation = messages.length > 0;

  return (
    <div
      className={[
        'font-monu flex flex-col bg-surface overflow-hidden',
        compact
          ? 'h-full'
          : 'rounded-[24px] border border-border card-shadow h-[calc(100vh-195px)] min-h-[560px]',
      ].join(' ')}
    >
      {/* Creative Obsidian & Burnished Gold Header */}
      <div className="relative bg-[#111413] text-white px-4 py-3.5 overflow-hidden border-b border-[#c69a3b]/60 shrink-0">
        {/* Subtle gold ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 right-6 w-36 h-36 rounded-full bg-[#c69a3b]/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25 monu-dot-grid"
        />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#edd083] via-[#c69a3b] to-[#9b7120] text-[#111413] font-bold text-[17px] flex items-center justify-center shadow-[0_4px_14px_-2px_rgba(198,154,59,0.5)]">
                M
              </div>
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#2bc480] ring-2 ring-[#111413]"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[16px] font-semibold tracking-[-0.01em] leading-none">
                  Monu
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#c69a3b]/20 border border-[#c69a3b]/45 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-[#f0d590]">
                  <Sparkles className="w-2.5 h-2.5" />
                  Live
                </span>
              </div>
              <p className="text-[11.5px] text-white/65 mt-0.5 truncate">
                Your Huda campaign companion
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                const nextMuted = !voiceMuted;
                setVoiceMuted(nextMuted);
                setMonuVoiceMuted(nextMuted);
                if (!nextMuted) {
                  speakMonuGreeting(true);
                }
              }}
              title={voiceMuted ? 'Unmute Monu voice' : 'Mute Monu voice'}
              aria-label={voiceMuted ? 'Unmute Monu voice' : 'Mute Monu voice'}
              className="w-8 h-8 rounded-[10px] text-white/70 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              {voiceMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            {compact && (
              <button
                type="button"
                onClick={() => {
                  navigate('/admin/assistant');
                  onNavigate?.();
                }}
                title="Open full workspace"
                aria-label="Open Monu full workspace"
                className="w-8 h-8 rounded-[10px] text-white/70 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleReset}
              title="New conversation"
              aria-label="Start new conversation"
              className="w-8 h-8 rounded-[10px] text-white/70 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Chat / Creative Welcome Canvas */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 bg-canvas/55 monu-dot-grid">
        {!hasConversation ? (
          <div className="h-full flex flex-col justify-between gap-4 max-w-xl mx-auto animate-modal-enter">
            {/* Editorial Greeting */}
            <div className="text-center pt-2 space-y-1.5">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-[15px] bg-[#141817] text-[#e8ca7a] shadow-md mb-1 border border-[#c69a3b]/40">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-[19px] font-semibold text-ink tracking-[-0.015em] leading-snug">
                Assalamu Alaikum!
              </h3>
              <p className="text-[12.5px] text-ink-muted leading-relaxed max-w-[300px] mx-auto">
                I&apos;m <span className="font-semibold text-ink">Monu</span>. Ask about today&apos;s
                reciters, Classes 1–10, or grab a class PDF instantly.
              </p>
            </div>

            {/* Live Snapshot Strip */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Students', value: String(students.length), icon: Users },
                { label: 'Juz Today', value: String(dailySummary.totalJuzReadToday), icon: BookOpen },
                { label: 'Hit Rate', value: `${dailySummary.overallAchievementPercent}%`, icon: Trophy },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-[15px] bg-surface border border-border/90 p-2.5 text-center card-shadow min-w-0"
                  >
                    <Icon className="w-3.5 h-3.5 text-gold mx-auto mb-1" />
                    <div className="text-[16px] font-bold text-ink tabular-nums leading-none truncate">
                      {item.value}
                    </div>
                    <div className="text-[9.5px] font-semibold text-ink-muted uppercase tracking-[0.06em] mt-1 truncate">
                      {item.label}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Interactive 2x2 Starter Actions */}
            <div className="grid grid-cols-2 gap-2.5 pb-1">
              {STARTER_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => sendQuery(card.prompt)}
                    className="group rounded-[16px] bg-surface border border-border/90 p-3 text-left card-shadow hover:border-gold hover:-translate-y-[1px] active:scale-[0.985] transition-all cursor-pointer flex flex-col gap-2"
                  >
                    <span
                      className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${card.tint}`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-ink leading-tight truncate">
                        {card.title}
                      </div>
                      <div className="text-[10.5px] text-ink-muted mt-0.5 truncate">
                        {card.sub}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              if (isUser) {
                return (
                  <div key={msg.id} className="flex flex-col items-end gap-1 animate-modal-enter">
                    <div className="max-w-[84%] rounded-[18px] rounded-br-[5px] bg-[#141817] text-white px-4 py-2.5 text-[13.5px] leading-relaxed shadow-xs">
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-ink-muted px-1">{msg.timestamp}</span>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex items-start gap-2.5 animate-modal-enter">
                  <span className="w-7 h-7 rounded-[10px] bg-[#141817] text-[#e8ca7a] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 border border-[#c69a3b]/45">
                    M
                  </span>
                  <div className="min-w-0 flex-1 max-w-[90%] space-y-1">
                    <div className="rounded-[18px] rounded-tl-[5px] bg-surface border border-border/90 px-4 py-3 text-[13.5px] text-ink leading-relaxed card-shadow space-y-3">
                      <p>{msg.text}</p>

                      {msg.stats && msg.stats.length > 0 && (
                        <div className={`grid gap-2 ${getStatsGridClass(msg.stats.length, compact)}`}>
                          {msg.stats.map((st) => (
                            <div
                              key={st.label}
                              className="min-w-0 rounded-[12px] bg-surface-tinted border border-[#e3dccb] px-2 py-2.5 text-center"
                            >
                              <div className="text-[15px] font-bold text-ink tabular-nums leading-tight truncate">
                                {st.value}
                              </div>
                              <div className="text-[9.5px] font-semibold text-ink-muted uppercase tracking-[0.05em] mt-1 leading-tight truncate">
                                {st.label}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.bullets && msg.bullets.length > 0 && (
                        <ul className="space-y-1.5 text-[12.5px] text-ink-secondary pl-4 list-disc leading-snug">
                          {msg.bullets.map((line, idx) => (
                            <li key={idx} className="tabular-nums">
                              {line}
                            </li>
                          ))}
                        </ul>
                      )}

                      {msg.actions && msg.actions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {msg.actions.map((act, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => void handleAction(act)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gold-soft border border-gold-border text-[11px] font-semibold text-primary hover:bg-[#f2e4be] transition-colors cursor-pointer"
                            >
                              {act.downloadClassDailyPdf ? (
                                <Download className="w-3 h-3 text-[#9b7320] shrink-0" />
                              ) : (
                                <ArrowUpRight className="w-3 h-3 text-[#9b7320] shrink-0" />
                              )}
                              <span>{act.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] text-ink-muted px-1 block">{msg.timestamp}</span>
                  </div>
                </div>
              );
            })}

            {isThinking && (
              <div className="flex items-center gap-2.5 animate-modal-enter">
                <span className="w-7 h-7 rounded-[10px] bg-[#141817] text-[#e8ca7a] text-[11px] font-bold flex items-center justify-center shrink-0 border border-[#c69a3b]/45">
                  M
                </span>
                <div className="rounded-[16px] rounded-tl-[5px] bg-surface border border-border px-4 py-3 card-shadow flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-gold animate-bounce" style={{ animationDelay: '120ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-gold animate-bounce" style={{ animationDelay: '240ms' }} />
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Modern Pill Composer */}
      <div className="border-t border-border bg-surface px-3.5 py-3 space-y-2 shrink-0">
        {hasConversation && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendQuery(prompt)}
                className="px-2.5 py-1 rounded-full bg-surface-inset border border-border text-[11px] font-medium text-ink-secondary hover:border-gold hover:bg-gold-soft hover:text-primary whitespace-nowrap transition-colors cursor-pointer shrink-0"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-1.5 rounded-full border border-border-strong bg-surface-inset/60 pl-4 pr-1.5 py-1.5 focus-within:border-gold focus-within:bg-surface focus-within:ring-3 focus-within:ring-gold/15 transition-all"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Monu anything…"
            className="flex-1 min-w-0 bg-transparent text-[13.5px] text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || isThinking}
            aria-label="Send message to Monu"
            className="w-9 h-9 rounded-full bg-[#141817] text-[#e8ca7a] hover:bg-[#222927] disabled:bg-surface-hover disabled:text-ink-muted disabled:cursor-not-allowed flex items-center justify-center transition-all cursor-pointer shrink-0"
          >
            <ArrowUp className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </form>
      </div>
    </div>
  );
}
