import { TRANSLATION_EDITIONS } from '../constants';

export interface TranslationDisplayProps {
  text: string;
  editionIdentifier: string;
  fontSize: number;
  textClassName?: string;
  mutedClassName?: string;
}

export function TranslationDisplay({
  text,
  editionIdentifier,
  fontSize,
  textClassName = 'text-ink-secondary',
  mutedClassName = 'text-ink-muted',
}: TranslationDisplayProps) {
  const edition = TRANSLATION_EDITIONS.find((e) => e.identifier === editionIdentifier);

  return (
    <div className="mt-3.5 pt-3 border-t border-current/8">
      <p
        className={`leading-relaxed font-normal ${textClassName}`}
        style={{ fontSize: `${fontSize}px` }}
      >
        {text}
      </p>
      {edition && (
        <p className={`text-[10.5px] mt-1.5 ${mutedClassName}`}>
          {edition.translator} · {edition.license}
        </p>
      )}
    </div>
  );
}
