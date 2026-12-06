/**
 * The home without 3D (2026-12-05): a still of the whole basement, dimmed, behind one tall strip per
 * station of the stair, each with its object up close. Both pictures are Blender renders
 * (scripts/escenario/construir.py fijas). Only the first two stations exist; the others are there, asleep.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { STATIONS, pad2, stationKey } from '../basement/stations';
import { useI18n } from '../i18n';
import { reducedMotion } from './settings';
import { asset } from '../lib/asset';
import { usePopover } from './popover';

const picture = (name: string) => asset(`inicio/${name}.webp`);

/** How long the strip takes to open into its station (the CSS animation `ligero-elegida`). */
const OPENING_MS = 560;

export function LightHome({ onOpen }: { onOpen(workspace: 'chords' | 'songs'): void }) {
  const { t } = useI18n();
  // The strip being opened: it comes forward while the others step back, then its station appears.
  const [chosen, setChosen] = useState<number | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const open = (index: number, workspace: 'chords' | 'songs') => {
    if (chosen !== null) return;
    if (reducedMotion()) return onOpen(workspace);
    setChosen(index);
    timer.current = window.setTimeout(() => onOpen(workspace), OPENING_MS);
  };
  return (
    <div className={`ligero${chosen === null ? '' : ' abriendo'}`}>
      <img className="ligero-fondo" src={picture('sala')} alt="" aria-hidden="true" />
      <nav className="ligero-tiras" aria-label={t('light.alt')}>
        {STATIONS.map((station, index) => {
          if (index === 0) return null;
          const object = t(stationKey(index, 'object'));
          const title = t(stationKey(index, 'title'));
          return (
            <button
              key={station.id}
              type="button"
              className={`ligero-tira${station.soon ? ' pronto' : ''}${chosen === index ? ' elegida' : ''}`}
              style={{ '--lejos': chosen === null ? 0 : Math.abs(index - chosen) } as CSSProperties}
              aria-label={`${pad2(index)} · ${object}: ${title}`}
              // A station that is not built yet stays visible, so everyone learns that it is coming.
              aria-disabled={station.soon}
              onClick={() => station.workspace && open(index, station.workspace)}
            >
              <span className="ligero-foto" aria-hidden="true">
                <img src={picture(`estacion-${index}`)} alt="" draggable={false} />
              </span>
              <span className="ligero-texto" aria-hidden="true">
                <span className="ligero-num">{pad2(index)}</span>
                <span className="ligero-objeto">{object}</span>
                <span className="ligero-titulo">{title}</span>
                <span className="ligero-estado">{station.soon ? t(stationKey(index, 'version')) : t('light.enter')}</span>
              </span>
            </button>
          );
        })}
      </nav>
      <footer className="ligero-pie">
        <p className="ligero-pista">{t('light.hint')}</p>
      </footer>
    </div>
  );
}

const CREDITS = ['credits.app', 'credits.piano', 'credits.guitar', 'credits.models', 'credits.fonts', 'credits.libs'] as const;

/** Who made what, and under which licence. */
export function Credits() {
  const { t } = useI18n();
  return (
    <details className="creditos">
      <summary>{t('credits.title')}</summary>
      <ul>
        {CREDITS.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ul>
    </details>
  );
}

/**
 * The credits behind an icon by the language (author, 2026-12-05): a scroll, its name on hover, and a
 * small card on click. Escape, the × or a click anywhere else closes it.
 */
export function CreditsButton() {
  const { t } = useI18n();
  const { open, setOpen, button, card } = usePopover();
  return (
    <>
      <button
        ref={button}
        type="button"
        className="creditos-btn"
        aria-label={t('credits.title')}
        aria-expanded={open}
        aria-controls="creditos"
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 5.5A1.5 1.5 0 0 1 6.5 4h11a1.5 1.5 0 0 1 0 3h-11A1.5 1.5 0 0 1 5 5.5z" />
          <path d="M5 18.5A1.5 1.5 0 0 1 6.5 17h11a1.5 1.5 0 0 1 0 3h-11A1.5 1.5 0 0 1 5 18.5z" />
          <path d="M7 7v10M17 7v10M9.5 10h5M9.5 12.5h5M9.5 15h3" />
        </svg>
        <span className="tip" aria-hidden="true">{t('credits.title')}</span>
      </button>
      {open && (
        <div ref={card} id="creditos" className="creditos-pop" role="dialog" aria-labelledby="creditos-titulo">
          <button type="button" className="cerrar" aria-label={t('panel.close')} onClick={() => { setOpen(false); button.current?.focus(); }}>
            ×
          </button>
          <h2 id="creditos-titulo">{t('credits.title')}</h2>
          <ul>
            {CREDITS.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
