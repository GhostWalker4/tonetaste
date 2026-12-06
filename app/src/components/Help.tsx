import { useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';

interface Props {
  /** What the «?» is about, for screen readers. */
  label: string;
  children: ReactNode;
  /** Which way the bubble grows from the «?»: to the right (`start`) or to the left (`end`). */
  side?: 'start' | 'end';
  className?: string;
}

/**
 * A grey «?» that opens a speech bubble like Don Tempo's in the basement, titled «Help», with its tail
 * pointing at the «?». It opens on hover, focus or click, and closes on leaving, blur or Escape.
 */
export function Help({ label, children, side = 'start', className = '' }: Props) {
  const { t } = useI18n();
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;
  return (
    <span className={`f-ayuda ${side} ${className}`} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <button
        type="button"
        className="ws-info f-ayuda-btn"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onFocus={() => setPinned(true)}
        onBlur={() => setPinned(false)}
        onClick={() => setPinned(true)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          setPinned(false);
          setHovered(false);
        }}
      >
        ?
      </button>
      {open && (
        <span className="f-globo ws-info-texto" role="tooltip">
          <b className="f-globo-nombre">{t('help.title')}</b>
          {children}
        </span>
      )}
    </span>
  );
}
