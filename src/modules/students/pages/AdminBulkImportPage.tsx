import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../../components/layout';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  ProgressBar,
  StatCard,
} from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { services } from '../../../services';
import type { AccountActorContext, UserAccount } from '../../../types';
import type {
  DuplicateResolution,
  ImportExecutionResult,
  RawImportRow,
} from '../types/importExport';
import {
  buildErrorReportCsv,
  buildImportReportCsv,
  buildTemplateCsvString,
  buildTemplateWorkbook,
  downloadWorkbook,
  executeBulkStudentImport,
  isSupportedImportFileName,
  parseImportBuffer,
  triggerBlobDownload,
  validateImportRows,
} from '../utils';

export function AdminBulkImportPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [existingAccounts, setExistingAccounts] = useState<UserAccount[]>([]);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [fileFingerprint, setFileFingerprint] = useState('');
  const [lastCompletedFingerprint, setLastCompletedFingerprint] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState('');

  const [rawRows, setRawRows] = useState<RawImportRow[]>([]);
  const [resolutions, setResolutions] = useState<Map<number, DuplicateResolution>>(new Map());

  const [isImporting, setIsImporting] = useState(false);
  const [progressDone, setProgressDone] = useState(0);
  const [progressTotal, setProgressTotal] = useState(0);
  const [executionResult, setExecutionResult] = useState<ImportExecutionResult | null>(null);

  const actor = useMemo<AccountActorContext | null>(
    () =>
      user
        ? { actorId: user.id, actorName: user.fullName, actorRole: user.role }
        : null,
    [user],
  );

  const loadExisting = useCallback(async () => {
    const accounts = await services.accounts.listAccounts();
    setExistingAccounts(accounts);
  }, []);

  useEffect(() => {
    void loadExisting();
  }, [loadExisting]);

  const validation = useMemo(() => {
    if (rawRows.length === 0) return null;
    return validateImportRows(rawRows, existingAccounts, resolutions);
  }, [rawRows, existingAccounts, resolutions]);

  const processFile = async (file: File) => {
    setParseError('');
    setExecutionResult(null);

    if (!isSupportedImportFileName(file.name)) {
      setParseError('Unsupported file format. Please upload a .xlsx or .csv file.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseImportBuffer(file.name, buffer);
      setFileName(file.name);
      setFileSize(file.size);
      setFileFingerprint(`${file.name}:${file.size}:${parsed.length}:${parsed[0]?.username ?? ''}`);
      setRawRows(parsed);
      setResolutions(new Map());
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse uploaded file.');
      setRawRows([]);
      setFileName('');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const updateRawCell = (rowNumber: number, field: keyof RawImportRow, value: string) => {
    setRawRows((prev) =>
      prev.map((r) => (r.rowNumber === rowNumber ? { ...r, [field]: value } : r)),
    );
    setFileFingerprint((prev) => `${prev}-edited-${Date.now()}`);
    setExecutionResult(null);
  };

  const setRowResolution = (rowNumber: number, next: DuplicateResolution) => {
    setResolutions((prev) => {
      const copy = new Map(prev);
      copy.set(rowNumber, next);
      return copy;
    });
  };

  const setAllDuplicateResolutions = (next: DuplicateResolution) => {
    if (!validation) return;
    const copy = new Map<number, DuplicateResolution>();
    for (const row of validation.rows) {
      if ((row.duplicateUsernameInDb || row.duplicateStudentIdInDb) && !row.duplicateInFile) {
        copy.set(row.rowNumber, next);
      }
    }
    setResolutions(copy);
  };

  const handleRunImport = async () => {
    if (!validation || !actor) return;
    if (fileFingerprint && fileFingerprint === lastCompletedFingerprint) return;

    setIsImporting(true);
    setProgressDone(0);
    setProgressTotal(validation.rows.length);

    try {
      const result = await executeBulkStudentImport({
        fileName,
        rows: validation.rows,
        accountService: services.accounts,
        actor,
        onProgress: (done, total) => {
          setProgressDone(done);
          setProgressTotal(total);
        },
      });

      await services.accounts.recordBulkImportAudit(
        `Processed ${result.totalProcessed}: ${result.importedCount} imported, ${result.updatedCount} updated, ${result.skippedCount} skipped, ${result.failedCount} failed.`,
        actor,
        fileName,
      );

      setExecutionResult(result);
      setLastCompletedFingerprint(fileFingerprint);
      await loadExisting();
    } finally {
      setIsImporting(false);
    }
  };

  const alreadyImportedThisFile =
    Boolean(fileFingerprint) && fileFingerprint === lastCompletedFingerprint;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bulk Student Import"
        subtitle="Upload Excel (.xlsx) or CSV (.csv) rosters with preview, duplicate detection, and safe audit logging"
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={() => downloadWorkbook(buildTemplateWorkbook(), 'student-import-template.xlsx')}
            >
              Excel Template
            </Button>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={() =>
                triggerBlobDownload(
                  buildTemplateCsvString(),
                  'student-import-template.csv',
                  'text/csv;charset=utf-8',
                )
              }
            >
              CSV Template
            </Button>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={() => navigate('/admin/students')}
            >
              Back
            </Button>
          </>
        }
      />

      {/* Upload Dropzone & Instructions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="lg" className="lg:col-span-7">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={[
              'rounded-[16px] border-2 border-dashed p-8 text-center transition-colors cursor-pointer space-y-3',
              isDragging
                ? 'border-primary bg-primary-soft/50'
                : 'border-border-strong bg-surface-inset/60 hover:border-primary/60 hover:bg-surface-tinted/50',
            ].join(' ')}
          >
            <div className="w-12 h-12 rounded-full bg-primary-soft text-primary flex items-center justify-center mx-auto">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink">
                Drag & drop your Excel (.xlsx) or CSV (.csv) file here
              </p>
              <p className="text-xs text-ink-muted mt-1">or click to browse from your computer</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
                e.target.value = '';
              }}
            />
          </div>

          {fileName && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-surface-tinted border border-[#cfe0d8] px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <FileSpreadsheet className="w-4 h-4 text-primary shrink-0" />
                <span className="font-semibold text-ink truncate">{fileName}</span>
                <span className="text-ink-muted tabular-nums">
                  ({(fileSize / 1024).toFixed(1)} KB)
                </span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setFileName('');
                  setRawRows([]);
                  setExecutionResult(null);
                  setParseError('');
                }}
              >
                Clear
              </Button>
            </div>
          )}

          {parseError && (
            <div
              role="alert"
              className="mt-4 rounded-[12px] bg-accent-danger-soft border border-[#ecc9c5] px-3.5 py-2.5 text-xs text-accent-danger font-medium"
            >
              {parseError}
            </div>
          )}
        </Card>

        <Card variant="tinted" padding="lg" className="lg:col-span-5 space-y-3">
          <CardTitle>Template Columns & Rules</CardTitle>
          <div className="text-xs text-ink-secondary space-y-1.5">
            {[
              ['Student Name', 'Required'],
              ['Username', 'Required (unique, 3–32 chars)'],
              ['Student ID', 'Required (unique)'],
              ['Group', 'Optional (defaults to General Circle)'],
              ['Initial Password', 'Required (min 6 chars, dev mock)'],
              ['Account Status', 'Optional (active / inactive / suspended)'],
            ].map(([col, rule]) => (
              <div key={col} className="flex justify-between gap-2 border-b border-[#cfe0d8] pb-1 last:border-b-0">
                <span className="font-semibold text-ink">{col}</span>
                <span className="text-ink-muted text-right">{rule}</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-ink-muted leading-relaxed">
            Existing recitation records and completed Khatms are never overwritten. Passwords are
            never included in exported reports or audit logs.
          </p>
        </Card>
      </div>

      {/* Validation Summary & Preview Table */}
      {validation && !executionResult && (
        <div className="space-y-4">
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard label="Total Rows" value={validation.summary.totalRows} tone="blue" icon={<FileSpreadsheet className="w-4 h-4" />} />
            <StatCard label="Valid" value={validation.summary.validCount} tone="emerald" icon={<CheckCircle2 className="w-4 h-4" />} />
            <StatCard label="Invalid" value={validation.summary.invalidCount} tone="amber" icon={<XCircle className="w-4 h-4" />} />
            <StatCard label="Dup Usernames" value={validation.summary.duplicateUsernameCount} tone="violet" icon={<AlertTriangle className="w-4 h-4" />} />
            <StatCard label="Dup IDs" value={validation.summary.duplicateStudentIdCount} tone="sage" icon={<AlertTriangle className="w-4 h-4" />} />
            <StatCard label="Missing Req." value={validation.summary.missingRequiredCount} tone="amber" icon={<AlertTriangle className="w-4 h-4" />} />
          </section>

          <Card padding="lg" className="space-y-4">
            <CardHeader className="mb-1 flex-wrap">
              <div>
                <CardTitle>Import Preview & Error Correction</CardTitle>
                <CardDescription>
                  Correct invalid fields inline, choose Skip or Update for existing duplicates, or
                  download the error report.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(validation.summary.invalidCount > 0 ||
                  validation.summary.duplicateUsernameCount > 0 ||
                  validation.summary.duplicateStudentIdCount > 0) && (
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                    onClick={() =>
                      triggerBlobDownload(
                        buildErrorReportCsv(validation.rows),
                        'student-import-errors.csv',
                        'text/csv;charset=utf-8',
                      )
                    }
                  >
                    Error Report
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setAllDuplicateResolutions('skip')}>
                  Skip All Dups
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAllDuplicateResolutions('update')}
                >
                  Update All Existing
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={isImporting}
                  disabled={alreadyImportedThisFile || validation.rows.length === 0}
                  onClick={() => void handleRunImport()}
                >
                  {alreadyImportedThisFile ? 'Already Imported' : `Run Import (${validation.rows.length})`}
                </Button>
              </div>
            </CardHeader>

            {isImporting && (
              <div className="space-y-1.5">
                <ProgressBar
                  value={progressTotal ? Math.round((progressDone / progressTotal) * 100) : 0}
                  tone="emerald"
                  size="sm"
                  label={`Importing row ${progressDone} of ${progressTotal}…`}
                  showLabel
                />
              </div>
            )}

            <div className="overflow-x-auto border border-border rounded-[14px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-surface-inset border-b border-border text-ink-muted font-semibold">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Username</th>
                    <th className="py-2.5 px-3">Student ID</th>
                    <th className="py-2.5 px-3">Group</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Validation & Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {validation.rows.map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={
                        !row.isValid
                          ? 'bg-accent-danger-soft/35'
                          : row.isDuplicate
                            ? 'bg-accent-amber-soft/35'
                            : ''
                      }
                    >
                      <td className="py-2 px-3 tabular-nums text-ink-muted">{row.rowNumber}</td>
                      <td className="py-2 px-3">
                        <input
                          value={row.fullName}
                          onChange={(e) => updateRawCell(row.rowNumber, 'fullName', e.target.value)}
                          className="w-36 h-8 rounded-[7px] border border-border-strong bg-surface px-2 text-xs"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          value={row.username}
                          onChange={(e) => updateRawCell(row.rowNumber, 'username', e.target.value)}
                          className="w-28 h-8 rounded-[7px] border border-border-strong bg-surface px-2 text-xs"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          value={row.studentId}
                          onChange={(e) => updateRawCell(row.rowNumber, 'studentId', e.target.value)}
                          className="w-24 h-8 rounded-[7px] border border-border-strong bg-surface px-2 text-xs font-mono"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          value={row.groupName}
                          onChange={(e) => updateRawCell(row.rowNumber, 'groupName', e.target.value)}
                          placeholder="General Circle"
                          className="w-32 h-8 rounded-[7px] border border-border-strong bg-surface px-2 text-xs"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          value={row.accountStatus}
                          onChange={(e) =>
                            updateRawCell(row.rowNumber, 'accountStatus', e.target.value)
                          }
                          placeholder="active"
                          className="w-24 h-8 rounded-[7px] border border-border-strong bg-surface px-2 text-xs"
                        />
                      </td>
                      <td className="py-2 px-3 space-y-1 min-w-[200px]">
                        {!row.isValid ? (
                          <div className="space-y-1">
                            <Badge variant="danger">Invalid</Badge>
                            <p className="text-[10.5px] text-accent-danger leading-snug">
                              {row.errors.join('; ')}
                            </p>
                          </div>
                        ) : row.duplicateInFile ? (
                          <div className="space-y-0.5">
                            <Badge variant="amber">Duplicate in File (Skipped)</Badge>
                            <p className="text-[10.5px] text-ink-muted">
                              Edit username/ID above to resolve.
                            </p>
                          </div>
                        ) : row.duplicateUsernameInDb || row.duplicateStudentIdInDb ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="amber">Existing Match</Badge>
                            <select
                              value={row.resolution}
                              onChange={(e) =>
                                setRowResolution(
                                  row.rowNumber,
                                  e.target.value as DuplicateResolution,
                                )
                              }
                              aria-label={`Duplicate handling for row ${row.rowNumber}`}
                              className="h-7 rounded-[7px] border border-border-strong bg-surface px-2 text-[11px]"
                            >
                              <option value="skip">Skip Duplicate</option>
                              <option value="update">Update Existing</option>
                            </select>
                          </div>
                        ) : (
                          <Badge variant="emerald">Ready to Import</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Completion Summary */}
      {executionResult && (
        <Card variant="tinted" padding="lg" className="space-y-4">
          <CardHeader className="mb-1 flex-wrap">
            <div>
              <CardTitle>Import Completed</CardTitle>
              <CardDescription>
                {executionResult.fileName} processed at{' '}
                {new Date(executionResult.executedAt).toLocaleString()}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={() =>
                  triggerBlobDownload(
                    buildImportReportCsv(executionResult),
                    'student-import-report.csv',
                    'text/csv;charset=utf-8',
                  )
                }
              >
                Download Import Report
              </Button>
              <Button size="sm" variant="primary" onClick={() => navigate('/admin/students')}>
                Go to Students
              </Button>
            </div>
          </CardHeader>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card padding="sm" className="text-center">
              <div className="text-xl font-bold text-primary tabular-nums">
                {executionResult.importedCount}
              </div>
              <div className="text-[11px] text-ink-muted">Imported</div>
            </Card>
            <Card padding="sm" className="text-center">
              <div className="text-xl font-bold text-accent-blue tabular-nums">
                {executionResult.updatedCount}
              </div>
              <div className="text-[11px] text-ink-muted">Updated</div>
            </Card>
            <Card padding="sm" className="text-center">
              <div className="text-xl font-bold text-[#a66733] tabular-nums">
                {executionResult.skippedCount}
              </div>
              <div className="text-[11px] text-ink-muted">Skipped</div>
            </Card>
            <Card padding="sm" className="text-center">
              <div className="text-xl font-bold text-accent-danger tabular-nums">
                {executionResult.failedCount}
              </div>
              <div className="text-[11px] text-ink-muted">Failed</div>
            </Card>
          </div>
        </Card>
      )}
    </div>
  );
}
