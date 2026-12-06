import { useEffect, useRef } from 'react';
import { useI18n, type TextKey } from '../i18n';

export interface GuideNote {
  /** Position in % of the screen, tilt in degrees, and the path of its arrow (0–100 units). */
  x: number;
  y: number;
  tilt: number;
  arrow: string;
  title: TextKey;
  text: TextKey;
}

/** Handwritten notes with arrows that explain each area of a screen. Shown once, then with "? Guide". */
export function Guide({ notes, onClose }: { notes: GuideNote[]; onClose(): void }) {
  const { t } = useI18n();
  const close = useRef<HTMLButtonElement>(null);

  // When the guide closes, the focus goes back to where it was (or to the button that opens the guide),
  // so a keyboard user is not left outside the page.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    return () => {
      const target = before?.isConnected ? before : document.querySelector<HTMLElement>('.ws-guia-btn');
      target?.focus();
    };
  }, []);

  useEffect(() => {
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="ws-guia" role="dialog" aria-modal="true" aria-label={t('bar.guide')} onClick={onClose}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {notes.map((note) => (
          <path key={note.title} vectorEffect="non-scaling-stroke" d={note.arrow} />
        ))}
      </svg>
      {notes.map((note) => (
        <div
          key={note.title}
          className="nota"
          style={{ left: `${note.x}%`, top: `${note.y}%`, ['--r' as string]: `${note.tilt}deg` }}
        >
          {t(note.title)}
          <small>{t(note.text)}</small>
        </div>
      ))}
      <button type="button" className="cerrar-guia" ref={close} onClick={onClose}>
        {t('guide.close')}
      </button>
    </div>
  );
}
