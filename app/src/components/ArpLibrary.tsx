import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import type { Arpeggio, SavedArpeggio } from '../state/types';
import { sameArpeggio } from '../state/store';

/**
 * «My arpeggios» in the wedge (sketch approved on 2026-12-05): the arpeggios saved in the key on screen.
 * Picking one brings it back to the piano; × takes it out of the list (parts that use it keep theirs).
 */
export function ArpLibrary({
  items,
  keyLabel,
  onScreen,
  usedIn,
  onPick,
  onForget,
}: {
  items: SavedArpeggio[];
  /** «C mayor», or null with no key chosen. */
  keyLabel: string | null;
  /** The arpeggio shown under the piano, to tick it in the list. */
  onScreen: Arpeggio | null;
  /** The parts of the song that play each arpeggio, by id. */
  usedIn: (item: SavedArpeggio) => string[];
  onPick(item: SavedArpeggio): void;
  onForget(item: SavedArpeggio): void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  // Closes with Esc or a click anywhere else, and when the key changes the list.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  useEffect(() => setOpen(false), [keyLabel]);

  const empty = items.length === 0;
  return (
    <div className="f-arps" ref={box}>
      <button
        ref={toggle}
        type="button"
        className="f-arps-boton"
        aria-expanded={open}
        aria-controls="mis-arpegios"
        disabled={empty}
        title={empty ? t('arps.empty') : t('arps.hint')}
        onClick={() => setOpen(!open)}
      >
        {t('arps.button', { n: items.length })}
      </button>
      {open && !empty && (
        <div className="f-arps-menu" id="mis-arpegios">
          <h3>{keyLabel ? t('arps.inKey', { key: keyLabel }) : t('arps.noKey')}</h3>
          <ul>
            {items.map((item, index) => {
              const name = t('arps.item', { n: index + 1 });
              const shown = !!onScreen && sameArpeggio(item, onScreen);
              const parts = usedIn(item);
              return (
                <li key={item.id} className={shown ? 'on' : undefined}>
                  <button
                    type="button"
                    className="f-arps-elegir"
                    aria-current={shown || undefined}
                    onClick={() => {
                      onPick(item);
                      setOpen(false);
                      toggle.current?.focus();
                    }}
                  >
                    <span className="f-arps-marca" aria-hidden="true">
                      {shown ? '✓' : ''}
                    </span>
                    <span>{name}</span>
                    {parts.length > 0 && <span className="f-arps-parte">♪ {parts.join(', ')}</span>}
                    <span className="f-arps-puntos" aria-hidden="true">
                      {item.muted.map((muted, step) => (
                        <i key={step} className={muted ? 'mudo' : undefined} />
                      ))}
                    </span>
                  </button>
                  <button type="button" className="f-arps-borrar" aria-label={t('arps.forget', { name })} title={t('arps.forget', { name })} onClick={() => onForget(item)}>
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
