import {
  Check,
  Copy,
  Download,
  ImagePlus,
  Printer,
  RotateCcw,
  Trash2,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { PageHeader } from '../../../components/layout';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '../../../components/ui';
import { services } from '../../../services';
import type { UserAccount } from '../../../types';
import { CLASS_NAMES, compareClassNames } from '../../groups/services/groupService';
import { useAdminDailyCampaign } from '../../progress/hooks/useDailyTarget';
import { getTodayDateInTimeZone } from '../../progress/utils/dailyTargetEngine';
import { getSystemSettingsSync } from '../../system/services/systemSettingsService';
import {
  POSTER_TEMPLATES,
  type CustomTemplateFit,
  type CustomTemplateTextTone,
  type PosterConfig,
  type PosterEntry,
  type PosterFormatId,
  type PosterLayoutMode,
  type PosterTemplateId,
} from '../types';
import { renderDailyPosterToCanvas } from '../utils/posterRenderer';

const CUSTOM_TEMPLATE_STORAGE_KEY = 'rqt_v1_poster_custom_template_v1';
const MAX_TEMPLATE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

interface StoredCustomTemplate {
  name: string;
  dataUrl: string;
}

function readStoredCustomTemplate(): StoredCustomTemplate | null {
  try {
    const raw = window.localStorage.getItem(CUSTOM_TEMPLATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCustomTemplate>;
    if (typeof parsed.dataUrl === 'string' && parsed.dataUrl.startsWith('data:image/')) {
      return { name: parsed.name || 'Custom template', dataUrl: parsed.dataUrl };
    }
    return null;
  } catch {
    return null;
  }
}

const DEFAULT_HEADLINE = 'MashaAllah! Top Reciter of the Day';
const DEFAULT_BADGE = 'Daily Top Reciter';
const DEFAULT_DUA = 'May Allah accept your recitation and fill your home with barakah.';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AdminPosterGeneratorPage() {
  const settings = getSystemSettingsSync();

  const [students, setStudents] = useState<UserAccount[]>([]);
  const [selectedDate, setSelectedDate] = useState(() =>
    getTodayDateInTimeZone(settings.institution.timeZone),
  );
  const [classFilter, setClassFilter] = useState('all');
  const [template, setTemplate] = useState<PosterTemplateId>('crimson_wave');
  const [format, setFormat] = useState<PosterFormatId>('square');
  const [layoutMode, setLayoutMode] = useState<PosterLayoutMode>('winner');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('auto');

  const [campaignName, setCampaignName] = useState('Huda');
  const [badgeText, setBadgeText] = useState(DEFAULT_BADGE);
  const [headline, setHeadline] = useState(DEFAULT_HEADLINE);
  const [duaNote, setDuaNote] = useState(DEFAULT_DUA);
  const [footerText, setFooterText] = useState(
    `${settings.institution.institutionName || 'Darul Hasanath'} · Quran Completion Campaign`,
  );

  const [showClass, setShowClass] = useState(true);
  const [showAyahs, setShowAyahs] = useState(true);
  const [showStreak, setShowStreak] = useState(true);
  const [showDate, setShowDate] = useState(true);
  const [showLogo, setShowLogo] = useState(true);

  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [customTemplateName, setCustomTemplateName] = useState<string>('');
  const [customTemplateDataUrl, setCustomTemplateDataUrl] = useState<string | null>(null);
  const [customTemplateImg, setCustomTemplateImg] = useState<HTMLImageElement | null>(null);
  const [customTemplateFit, setCustomTemplateFit] = useState<CustomTemplateFit>('cover');
  const [customTemplateOverlayOpacity, setCustomTemplateOverlayOpacity] = useState<number>(0.25);
  const [customTemplateTextTone, setCustomTemplateTextTone] =
    useState<CustomTemplateTextTone>('light');
  const [showTemplateFrame, setShowTemplateFrame] = useState<boolean>(false);
  const [templateNotice, setTemplateNotice] = useState<string>('');
  const [templateError, setTemplateError] = useState<string>('');
  const [isDraggingTemplate, setIsDraggingTemplate] = useState<boolean>(false);

  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [copyError, setCopyError] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const templateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = readStoredCustomTemplate();
    if (saved) {
      setCustomTemplateName(saved.name);
      setCustomTemplateDataUrl(saved.dataUrl);
    }
  }, []);

  useEffect(() => {
    if (!customTemplateDataUrl) {
      setCustomTemplateImg(null);
      return;
    }
    const img = new Image();
    img.onload = () => setCustomTemplateImg(img);
    img.onerror = () => {
      setTemplateError('Could not load the selected image file. Please try a PNG, JPG, or WebP.');
      setCustomTemplateImg(null);
    };
    img.src = customTemplateDataUrl;
  }, [customTemplateDataUrl]);

  useEffect(() => {
    void services.accounts.listAccounts({ role: 'student' }).then(setStudents);
  }, []);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setLogoImg(img);
    img.src = '/images/huda-logo.png';
  }, []);

  useEffect(() => {
    if ('fonts' in document) {
      void document.fonts.ready.then(() => setFontsLoaded(true));
    } else {
      setFontsLoaded(true);
    }
  }, []);

  const summary = useAdminDailyCampaign(students, selectedDate);

  const allClassNames = useMemo(() => {
    const names = new Set<string>([
      ...CLASS_NAMES,
      ...summary.groupRows.map((g) => g.groupName),
    ]);
    return Array.from(names).sort(compareClassNames);
  }, [summary.groupRows]);

  const rankedCandidates = useMemo<PosterEntry[]>(() => {
    const rows =
      classFilter === 'all'
        ? summary.studentRows
        : summary.studentRows.filter((r) => r.groupName === classFilter);

    const activeFirst = [...rows].sort((a, b) => {
      if (b.daily.juzReadToday !== a.daily.juzReadToday) {
        return b.daily.juzReadToday - a.daily.juzReadToday;
      }
      if (b.daily.totalAyahsRecited !== a.daily.totalAyahsRecited) {
        return b.daily.totalAyahsRecited - a.daily.totalAyahsRecited;
      }
      return b.targetStreakDays - a.targetStreakDays;
    });

    const withReading = activeFirst.filter((r) => r.daily.totalAyahsRecited > 0);
    return withReading.map((r, idx) => ({
      rank: idx + 1,
      studentId: r.studentId,
      studentName: r.studentName,
      className: r.groupName,
      juzRead: r.daily.juzReadToday,
      fullJuzCompleted: r.daily.completedJuzs,
      ayahsRecited: r.daily.totalAyahsRecited,
      streakDays: r.targetStreakDays,
      achievementPercent: r.daily.achievementPercent,
      avatarInitials: getInitials(r.studentName),
    }));
  }, [summary.studentRows, classFilter]);

  const posterEntries = useMemo<PosterEntry[]>(() => {
    if (rankedCandidates.length === 0) return [];
    if (layoutMode === 'top3') {
      return rankedCandidates.slice(0, 3);
    }
    if (selectedStudentId !== 'auto') {
      const match = rankedCandidates.find((c) => c.studentId === selectedStudentId);
      if (match) return [match];
    }
    return [rankedCandidates[0]];
  }, [rankedCandidates, layoutMode, selectedStudentId]);

  const posterConfig = useMemo<PosterConfig>(
    () => ({
      template,
      format,
      layoutMode,
      date: selectedDate,
      scopeLabel: classFilter === 'all' ? 'All Classes (1–10)' : classFilter,
      campaignName: campaignName.trim() || 'Huda',
      badgeText: badgeText.trim() || DEFAULT_BADGE,
      headline: headline.trim() || DEFAULT_HEADLINE,
      footerText:
        footerText.trim() ||
        `${settings.institution.institutionName || 'Darul Hasanath'} · Quran Completion Campaign`,
      duaNote,
      showClass,
      showAyahs,
      showStreak,
      showDate,
      showLogo,
      showTemplateFrame: customTemplateImg ? showTemplateFrame : true,
      customTemplateFit,
      customTemplateOverlayOpacity,
      customTemplateTextTone,
      entries: posterEntries,
    }),
    [
      template,
      format,
      layoutMode,
      selectedDate,
      classFilter,
      campaignName,
      badgeText,
      headline,
      footerText,
      duaNote,
      showClass,
      showAyahs,
      showStreak,
      showDate,
      showLogo,
      customTemplateImg,
      showTemplateFrame,
      customTemplateFit,
      customTemplateOverlayOpacity,
      customTemplateTextTone,
      posterEntries,
      settings.institution.institutionName,
    ],
  );

  // Live canvas re-render whenever config, fonts, logo, or custom template update
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderDailyPosterToCanvas(canvas, posterConfig, logoImg, customTemplateImg);
  }, [posterConfig, logoImg, customTemplateImg, fontsLoaded]);

  const loadTemplateFile = (file: File | undefined | null) => {
    if (!file) return;
    setTemplateError('');
    setTemplateNotice('');

    if (!file.type.startsWith('image/')) {
      setTemplateError('Please upload a valid image template (PNG, JPG, or WebP).');
      return;
    }
    if (file.size > MAX_TEMPLATE_FILE_BYTES) {
      setTemplateError('Template file is too large (max 10 MB). Please resize or compress it.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setTemplateError('Failed to read the template file.');
        return;
      }
      setCustomTemplateName(file.name);
      setCustomTemplateDataUrl(dataUrl);
      try {
        window.localStorage.setItem(
          CUSTOM_TEMPLATE_STORAGE_KEY,
          JSON.stringify({ name: file.name, dataUrl }),
        );
        setTemplateNotice('Template saved in this browser for everyday reuse.');
      } catch {
        setTemplateNotice('Template loaded for this session (too large to save in browser storage).');
      }
    };
    reader.onerror = () => {
      setTemplateError('Failed to read the template file.');
    };
    reader.readAsDataURL(file);
  };

  const handleTemplateInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    loadTemplateFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleTemplateDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingTemplate(false);
    loadTemplateFile(event.dataTransfer.files?.[0]);
  };

  const handleRemoveCustomTemplate = () => {
    setCustomTemplateName('');
    setCustomTemplateDataUrl(null);
    setCustomTemplateImg(null);
    setTemplateNotice('');
    setTemplateError('');
    try {
      window.localStorage.removeItem(CUSTOM_TEMPLATE_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scopeSlug = classFilter === 'all' ? 'all-classes' : classFilter.toLowerCase().replace(/\s+/g, '-');
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `huda-top-reciter-${scopeSlug}-${selectedDate}-${format}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setCopyError('');
    try {
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
        setCopyError('Copy image is not supported in this browser. Use Download PNG instead.');
        return;
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Could not generate image.');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2400);
    } catch {
      setCopyError('Could not copy image directly. Please use Download PNG.');
    }
  };

  const handlePrint = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const win = window.open('', '_blank', 'width=900,height=900');
    if (!win) return;
    win.document.write(
      `<!doctype html><html><head><title>Print Poster</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff}img{max-width:100%;max-height:100vh;height:auto}@media print{img{width:100%}}</style></head><body><img src="${dataUrl}" onload="window.print()" /></body></html>`,
    );
    win.document.close();
  };

  const handleResetTemplate = () => {
    setTemplate('crimson_wave');
    setFormat('square');
    setLayoutMode('winner');
    setSelectedStudentId('auto');
    setCampaignName('Huda');
    setBadgeText(DEFAULT_BADGE);
    setHeadline(DEFAULT_HEADLINE);
    setDuaNote(DEFAULT_DUA);
    setFooterText(`${settings.institution.institutionName || 'Darul Hasanath'} · Quran Completion Campaign`);
    setShowClass(true);
    setShowAyahs(true);
    setShowStreak(true);
    setShowDate(true);
    setShowLogo(true);
    setCustomTemplateFit('cover');
    setCustomTemplateOverlayOpacity(0.25);
    setCustomTemplateTextTone('light');
    setShowTemplateFrame(false);
    handleRemoveCustomTemplate();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Poster Generator"
        subtitle="Create shareable winner posters for the student who recited the most Juz each day"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleResetTemplate}
            >
              Reset
            </Button>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Printer className="w-3.5 h-3.5" />}
              onClick={handlePrint}
            >
              Print
            </Button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={copiedNotice ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              onClick={() => void handleCopyImage()}
            >
              {copiedNotice ? 'Copied!' : 'Copy Image'}
            </Button>
            <Button
              size="sm"
              variant="primary"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={handleDownloadPng}
            >
              Download PNG
            </Button>
          </div>
        }
      />

      {copyError && (
        <div className="rounded-[12px] bg-accent-amber-soft border border-[#ead4ad] px-4 py-2.5 text-xs font-medium text-[#8a541d]">
          {copyError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Controls */}
        <div className="lg:col-span-5 space-y-4">
          {/* Date, Class & Winner Source */}
          <Card padding="lg" className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle className="text-base">1. Daily Top Reciter</CardTitle>
              <Badge variant="emerald">{rankedCandidates.length} active</Badge>
            </CardHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Date"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedStudentId('auto');
                }}
              />
              <Select
                label="Class Scope"
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setSelectedStudentId('auto');
                }}
                options={[
                  { value: 'all', label: 'All Classes (1–10)' },
                  ...allClassNames.map((c) => ({ value: c, label: c })),
                ]}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLayoutMode('winner')}
                className={[
                  'flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-[11px] border text-xs font-semibold transition-all cursor-pointer',
                  layoutMode === 'winner'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface-inset text-ink-secondary border-border hover:border-border-strong',
                ].join(' ')}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>#1 Spotlight</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('top3')}
                className={[
                  'flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-[11px] border text-xs font-semibold transition-all cursor-pointer',
                  layoutMode === 'top3'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface-inset text-ink-secondary border-border hover:border-border-strong',
                ].join(' ')}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Top 3 Podium</span>
              </button>
            </div>

            {layoutMode === 'winner' && rankedCandidates.length > 0 && (
              <Select
                label="Featured Student"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                options={[
                  {
                    value: 'auto',
                    label: `Auto (#1: ${rankedCandidates[0].studentName} — ${rankedCandidates[0].juzRead} Juz)`,
                  },
                  ...rankedCandidates.map((c) => ({
                    value: c.studentId,
                    label: `#${c.rank} ${c.studentName} (${c.className} · ${c.juzRead} Juz)`,
                  })),
                ]}
              />
            )}

            {rankedCandidates.length === 0 && (
              <p className="text-xs text-ink-muted rounded-[10px] bg-surface-inset border border-border/70 px-3 py-2.5">
                No students logged recitation on <strong>{selectedDate}</strong>
                {classFilter !== 'all' ? ` in ${classFilter}` : ''}. Pick another date to preview a winner.
              </p>
            )}
          </Card>

          {/* Template & Format */}
          <Card padding="lg" className="space-y-4">
            <CardTitle className="text-base">2. Template & Size</CardTitle>

            {/* Custom Template File Upload Slot */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-ink">
                  Custom Template File
                </label>
                {customTemplateDataUrl && (
                  <Badge variant="emerald">Active</Badge>
                )}
              </div>

              <input
                ref={templateInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleTemplateInputChange}
                className="hidden"
                aria-label="Upload custom poster template image"
              />

              {!customTemplateDataUrl ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => templateInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      templateInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingTemplate(true);
                  }}
                  onDragLeave={() => setIsDraggingTemplate(false)}
                  onDrop={handleTemplateDrop}
                  className={[
                    'rounded-[14px] border-2 border-dashed p-4 text-center transition-all cursor-pointer',
                    isDraggingTemplate
                      ? 'border-primary bg-primary-soft/60'
                      : 'border-border-strong bg-surface-inset hover:border-primary/60 hover:bg-surface-hover/70',
                  ].join(' ')}
                >
                  <div className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center mx-auto mb-2">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-semibold text-ink">
                    Insert your template image
                  </div>
                  <div className="text-[11px] text-ink-muted mt-0.5">
                    Click or drag &amp; drop PNG, JPG, or WebP (max 10 MB)
                  </div>
                </div>
              ) : (
                <div className="rounded-[14px] bg-surface-inset border border-border p-3 space-y-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={customTemplateDataUrl}
                      alt={customTemplateName || 'Custom poster template'}
                      className="w-14 h-14 rounded-[10px] object-cover border border-border shrink-0 bg-surface"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-ink truncate">
                        {customTemplateName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<Upload className="w-3 h-3" />}
                          onClick={() => templateInputRef.current?.click()}
                        >
                          Replace
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={<Trash2 className="w-3 h-3" />}
                          onClick={handleRemoveCustomTemplate}
                          className="text-accent-danger hover:bg-accent-danger-soft"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Fit & Readability Controls */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70">
                    <Select
                      label="Image Fit"
                      value={customTemplateFit}
                      onChange={(e) => setCustomTemplateFit(e.target.value as CustomTemplateFit)}
                      options={[
                        { value: 'cover', label: 'Fill (Cover)' },
                        { value: 'contain', label: 'Full Image (Contain)' },
                      ]}
                    />
                    <Select
                      label="Text Color"
                      value={customTemplateTextTone}
                      onChange={(e) =>
                        setCustomTemplateTextTone(e.target.value as CustomTemplateTextTone)
                      }
                      options={[
                        { value: 'light', label: 'Light Text' },
                        { value: 'dark', label: 'Dark Text' },
                        { value: 'theme', label: 'Match Theme' },
                      ]}
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-medium text-ink-secondary">
                      <span>Background Shade (for readability)</span>
                      <span className="tabular-nums font-semibold">
                        {Math.round(customTemplateOverlayOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={80}
                      step={5}
                      value={Math.round(customTemplateOverlayOpacity * 100)}
                      onChange={(e) => setCustomTemplateOverlayOpacity(Number(e.target.value) / 100)}
                      className="w-full accent-[#0e4a38] cursor-pointer"
                    />
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs text-ink-secondary cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showTemplateFrame}
                      onChange={(e) => setShowTemplateFrame(e.target.checked)}
                      className="accent-[#0e4a38] rounded"
                    />
                    <span>Show built-in border &amp; corner stars</span>
                  </label>
                </div>
              )}

              {templateError && (
                <p className="text-[11px] font-medium text-accent-danger">{templateError}</p>
              )}
              {templateNotice && !templateError && (
                <p className="text-[11px] text-primary font-medium">{templateNotice}</p>
              )}
            </div>

            <div className="pt-2 border-t border-border/70 space-y-2">
              <div className="text-xs font-semibold text-ink">
                {customTemplateDataUrl ? 'Fallback Theme (when removed)' : 'Built-in Templates'}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {POSTER_TEMPLATES.map((tpl) => {
                  const active = !customTemplateDataUrl && template === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setTemplate(tpl.id);
                        if (customTemplateDataUrl) handleRemoveCustomTemplate();
                      }}
                      className={[
                        'flex items-center gap-2.5 p-2.5 rounded-[12px] border text-left transition-all cursor-pointer',
                        active
                          ? 'border-primary bg-primary-soft/50 ring-1 ring-primary/30'
                          : 'border-border bg-surface hover:border-border-strong',
                      ].join(' ')}
                    >
                      <span
                        className="w-8 h-8 rounded-[9px] border shrink-0 flex items-center justify-center"
                        style={{
                          backgroundColor: tpl.previewBg,
                          borderColor: tpl.previewAccent,
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: tpl.previewAccent }}
                        />
                      </span>
                      <span className="text-xs font-semibold text-ink truncate">{tpl.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'square', label: 'Square (1080×1080)', sub: 'Post / WhatsApp' },
                  { id: 'story', label: 'Story (1080×1920)', sub: 'Status / Reel' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={[
                    'p-2.5 rounded-[11px] border text-left transition-all cursor-pointer',
                    format === opt.id
                      ? 'border-primary bg-primary-soft/50 text-primary'
                      : 'border-border bg-surface-inset text-ink-secondary hover:border-border-strong',
                  ].join(' ')}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[10.5px] opacity-80">{opt.sub}</div>
                </button>
              ))}
            </div>
          </Card>

          {/* Customize Text & Visibility */}
          <Card padding="lg" className="space-y-3.5">
            <CardTitle className="text-base">3. Customize Text</CardTitle>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Campaign Name"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
              />
              <Input
                label="Badge Label"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
              />
            </div>

            <Input
              label="Headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
            />

            <Input
              label="Dua / Short Message"
              value={duaNote}
              onChange={(e) => setDuaNote(e.target.value)}
              placeholder="Optional dua or encouragement line"
            />

            <Input
              label="Footer Text"
              value={footerText}
              onChange={(e) => setFooterText(e.target.value)}
            />

            <div className="flex flex-wrap gap-x-4 gap-y-2 pt-2 border-t border-border/70 text-xs text-ink-secondary">
              {(
                [
                  { label: 'Class', checked: showClass, toggle: setShowClass },
                  { label: 'Ayahs', checked: showAyahs, toggle: setShowAyahs },
                  { label: 'Streak', checked: showStreak, toggle: setShowStreak },
                  { label: 'Date', checked: showDate, toggle: setShowDate },
                  { label: 'Logo', checked: showLogo, toggle: setShowLogo },
                ] as const
              ).map((item) => (
                <label key={item.label} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.toggle(e.target.checked)}
                    className="accent-[#0e4a38] rounded"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </Card>
        </div>

        {/* Right Live Preview */}
        <div className="lg:col-span-7 lg:sticky lg:top-20">
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Live Poster Preview</CardTitle>
              <Badge variant="neutral">
                {format === 'square' ? '1080 × 1080 px' : '1080 × 1920 px'}
              </Badge>
            </div>

            <div className="flex justify-center rounded-[16px] bg-canvas-subtle border border-border/80 p-3 sm:p-5 overflow-hidden">
              <canvas
                ref={canvasRef}
                className={[
                  'w-full h-auto rounded-[12px] shadow-xl bg-[#0e3b2e]',
                  format === 'story' ? 'max-w-[360px]' : 'max-w-[540px]',
                ].join(' ')}
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={copiedNotice ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                onClick={() => void handleCopyImage()}
              >
                {copiedNotice ? 'Copied to Clipboard!' : 'Copy for WhatsApp'}
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={handleDownloadPng}
              >
                Download High-Res PNG
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
