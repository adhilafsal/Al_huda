import {
  ExternalLink,
  FileText,
  Maximize2,
  Minimize2,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Badge, Button, Card } from '../../../components/ui';

export interface QuranPdfViewerProps {
  initialPage?: number;
  currentLabel: string;
  onPrintCurrentReader: () => void;
}

const DEFAULT_PUBLIC_PDF = '/quran.pdf';

export function QuranPdfViewer({
  initialPage = 1,
  currentLabel,
  onPrintCurrentReader,
}: QuranPdfViewerProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState<string>('');
  const [isObjectUrl, setIsObjectUrl] = useState(false);
  const [pageInput, setPageInput] = useState(String(initialPage));
  const [targetPage, setTargetPage] = useState(initialPage);
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewerBoxRef = useRef<HTMLDivElement>(null);

  // Auto-load public/quran.pdf if the institution placed one there
  useEffect(() => {
    let cancelled = false;
    fetch(DEFAULT_PUBLIC_PDF, { method: 'HEAD' })
      .then((res) => {
        if (!cancelled && res.ok) {
          const ct = res.headers.get('content-type') ?? '';
          if (ct.includes('pdf') || ct === '') {
            setPdfUrl(DEFAULT_PUBLIC_PDF);
            setPdfName('Arabic Quran PDF');
            setIsObjectUrl(false);
          }
        }
      })
      .catch(() => {
        // Optional default file not present
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Revoke object URLs on unmount/replace to avoid memory leaks
  useEffect(() => {
    return () => {
      if (isObjectUrl && pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [isObjectUrl, pdfUrl]);

  const loadFile = (file: File | undefined | null) => {
    if (!file) return;
    setError('');

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Please select a valid PDF file (.pdf).');
      return;
    }

    if (isObjectUrl && pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
    }

    const nextUrl = URL.createObjectURL(file);
    setPdfUrl(nextUrl);
    setPdfName(file.name);
    setIsObjectUrl(true);
    setTargetPage(Math.max(1, initialPage));
    setPageInput(String(Math.max(1, initialPage)));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    loadFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    loadFile(event.dataTransfer.files?.[0]);
  };

  const handleRemove = () => {
    if (isObjectUrl && pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
    }
    setPdfUrl(null);
    setPdfName('');
    setIsObjectUrl(false);
    setError('');
  };

  const handleJumpPage = () => {
    const parsed = Math.max(1, Number(pageInput) || 1);
    setTargetPage(parsed);
    setPageInput(String(parsed));
  };

  const embeddedSrc = pdfUrl ? `${pdfUrl}#page=${targetPage}&view=FitH` : '';

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Open Quran PDF file"
      />

      {!pdfUrl ? (
        <Card padding="lg" className="space-y-5">
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={[
              'rounded-[18px] border-2 border-dashed px-6 py-12 text-center transition-all cursor-pointer space-y-3',
              isDragging
                ? 'border-gold bg-gold-soft/45'
                : 'border-border-strong bg-surface-inset hover:border-gold hover:bg-surface-hover/60',
            ].join(' ')}
          >
            <div className="w-14 h-14 rounded-2xl bg-primary text-gold flex items-center justify-center mx-auto shadow-md">
              <FileText className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-bold text-ink">Open a Quran PDF</h3>
              <p className="text-xs text-ink-muted mt-1 max-w-md mx-auto">
                Click or drag &amp; drop any Mushaf PDF from your device to read it directly inside
                Huda. Your file stays private in this browser.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Upload className="w-3.5 h-3.5" />}
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
              >
                Choose PDF File
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Printer className="w-3.5 h-3.5" />}
                onClick={(e) => {
                  e.stopPropagation();
                  onPrintCurrentReader();
                }}
              >
                Save {currentLabel} as PDF
              </Button>
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-accent-danger text-center">{error}</p>
          )}
        </Card>
      ) : (
        <div
          ref={viewerBoxRef}
          className={[
            'flex flex-col rounded-[20px] border border-border bg-surface card-shadow overflow-hidden',
            isFullscreen ? 'fixed inset-3 z-50' : 'h-[78vh] min-h-[540px]',
          ].join(' ')}
        >
          {/* PDF Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-b border-border bg-surface-inset shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-primary text-gold flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-ink truncate max-w-[180px] sm:max-w-[260px]">
                {pdfName}
              </span>
              <Badge variant="gold">PDF</Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <label htmlFor="quran-pdf-page" className="text-[11px] font-medium text-ink-muted">
                  Page
                </label>
                <input
                  id="quran-pdf-page"
                  type="number"
                  min={1}
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleJumpPage();
                  }}
                  className="w-16 h-8 rounded-[8px] border border-border-strong bg-surface px-2 text-xs text-ink tabular-nums focus:outline-none focus:border-gold"
                />
                <Button size="sm" variant="outline" onClick={handleJumpPage}>
                  Go
                </Button>
              </div>

              <Button
                size="sm"
                variant="outline"
                leftIcon={<Upload className="w-3.5 h-3.5" />}
                onClick={() => fileInputRef.current?.click()}
              >
                Replace
              </Button>
              <a
                href={embeddedSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-8.5 px-3 rounded-[9px] border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-surface-hover transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Open Tab</span>
              </a>
              <button
                type="button"
                onClick={() => setIsFullscreen((prev) => !prev)}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen PDF'}
                className="w-8.5 h-8.5 rounded-[9px] border border-border-strong bg-surface flex items-center justify-center text-ink-secondary hover:text-primary hover:bg-surface-hover transition-colors cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleRemove}
                aria-label="Close PDF"
                title="Close PDF"
                className="w-8.5 h-8.5 rounded-[9px] border border-border-strong bg-surface flex items-center justify-center text-accent-danger hover:bg-accent-danger-soft transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Embedded PDF Canvas */}
          <iframe
            key={embeddedSrc}
            src={embeddedSrc}
            title={pdfName || 'Quran PDF Viewer'}
            className="w-full flex-1 bg-[#2a2c2b] border-0"
          />
        </div>
      )}
    </div>
  );
}
