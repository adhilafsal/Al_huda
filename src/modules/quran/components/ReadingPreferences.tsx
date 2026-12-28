import { Minus, Plus, X } from 'lucide-react';
import { Card, Select } from '../../../components/ui';
import {
  MAX_ARABIC_FONT_SIZE,
  MIN_ARABIC_FONT_SIZE,
  READING_THEMES,
  TRANSLATION_EDITIONS,
} from '../constants';
import type { ReaderPreferences, ReadingTheme, ReadingWidth } from '../types';

export interface ReadingPreferencesProps {
  preferences: ReaderPreferences;
  onUpdate: (patch: Partial<ReaderPreferences>) => void;
  onIncreaseFont: () => void;
  onDecreaseFont: () => void;
  onClose?: () => void;
}

export function ReadingPreferences({
  preferences,
  onUpdate,
  onIncreaseFont,
  onDecreaseFont,
  onClose,
}: ReadingPreferencesProps) {
  return (
    <Card padding="md" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-ink">Reading Preferences</h3>
          <p className="text-[11px] text-ink-muted">Saved locally for your reading comfort</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="w-7 h-7 rounded-[8px] flex items-center justify-center text-ink-muted hover:bg-surface-hover hover:text-ink cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Arabic Font Size */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-ink-secondary">Arabic Font Size</span>
          <div className="flex items-center justify-between gap-2 h-10 rounded-[10px] border border-border-strong bg-surface px-2">
            <button
              type="button"
              onClick={onDecreaseFont}
              disabled={preferences.arabicFontSize <= MIN_ARABIC_FONT_SIZE}
              aria-label="Decrease Arabic font size"
              className="w-7 h-7 rounded-[7px] flex items-center justify-center hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-semibold tabular-nums text-ink">
              {preferences.arabicFontSize}px
            </span>
            <button
              type="button"
              onClick={onIncreaseFont}
              disabled={preferences.arabicFontSize >= MAX_ARABIC_FONT_SIZE}
              aria-label="Increase Arabic font size"
              className="w-7 h-7 rounded-[7px] flex items-center justify-center hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Reading Theme */}
        <Select
          label="Reading Theme"
          value={preferences.theme}
          onChange={(e) => onUpdate({ theme: e.target.value as ReadingTheme })}
          options={(Object.keys(READING_THEMES) as ReadingTheme[]).map((key) => ({
            value: key,
            label: READING_THEMES[key].label,
          }))}
        />

        {/* Reading Width */}
        <Select
          label="Reading Width"
          value={preferences.width}
          onChange={(e) => onUpdate({ width: e.target.value as ReadingWidth })}
          options={[
            { value: 'narrow', label: 'Focused (Narrow)' },
            { value: 'comfortable', label: 'Comfortable' },
            { value: 'wide', label: 'Wide' },
          ]}
        />

        {/* Translation Selector */}
        <Select
          label="Verified Translation"
          value={preferences.translationEdition}
          onChange={(e) => onUpdate({ translationEdition: e.target.value })}
          disabled={!preferences.showTranslation}
          options={TRANSLATION_EDITIONS.map((ed) => ({
            value: ed.identifier,
            label: ed.label,
          }))}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/70">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.showTranslation}
              onChange={(e) => onUpdate({ showTranslation: e.target.checked })}
              className="rounded border-border-strong accent-primary w-4 h-4 cursor-pointer"
            />
            <span>Show Translation</span>
          </label>

          <label
            className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted cursor-not-allowed"
            title="No verified licensed transliteration dataset bundled yet"
          >
            <input
              type="checkbox"
              checked={false}
              disabled
              className="rounded border-border-strong w-4 h-4"
            />
            <span>Transliteration (awaiting verified source)</span>
          </label>
        </div>

        <p className="text-[11px] text-ink-muted">
          Uthmani Arabic: Tanzil Project (CC BY 3.0) • Translations: Public Domain
        </p>
      </div>
    </Card>
  );
}
