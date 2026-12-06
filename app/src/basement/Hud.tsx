/**
 * Everything drawn over the 3D basement: welcome screen, station title, progress bar, labels on the
 * objects, Don Tempo's speech bubble, the intro and settings panels, and the cursor.
 */
import { donText } from '../app/donTempo';
import { Credits } from '../app/LightHome';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { live, store, useAppState, useLive } from '../app/session';
import { useI18n, type Lang, type TextKey } from '../i18n';
import {
  closePanel,
  closeWorkspace,
  currentStop,
  enter,
  exitCorner,
  getUi,
  goTo,
  hush,
  motion,
  openWorkspace,
  pick,
  scrollBy,
  useUi,
} from './nav';
import { coarsePointer, dom, pickRef, reduceMotion } from './Rig';
import { LAST, STATIONS, pad2, stationKey } from './stations';

/** Wheel, keys and pointer: scroll or ← → to move, click or Enter to go to the corner, Esc to come back. */
function useControls(canvasHost: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const overUi = (target: EventTarget | null) => target instanceof Element && !!target.closest('.panel, .trabajo, .carga');

    const onWheel = (event: WheelEvent) => {
      if (getUi().workspace || overUi(event.target)) return;
      scrollBy(event.deltaMode === 1 ? event.deltaY * 30 : event.deltaY);
    };

    const onKey = (event: KeyboardEvent) => {
      const ui = getUi();
      if (ui.mode === 'idle') return;
      const target = event.target instanceof Element ? event.target : null;
      if (event.key === 'Escape') {
        if (document.querySelector('.ws-guia')) return; // the guide closes itself first
        if (ui.workspace) closeWorkspace();
        else exitCorner();
        return;
      }
      if (ui.workspace || target?.closest('input, select, textarea')) return;
      if (target?.closest('button') && (event.key === 'Enter' || event.key === ' ')) return;
      if (ui.mode !== 'stairs') return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        goTo(Math.round(motion.tTarget) + 1);
        event.preventDefault();
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        goTo(Math.round(motion.tTarget) - 1);
        event.preventDefault();
      } else if (event.key === 'Enter') {
        pick(currentStop());
      }
    };

    let drag: { x: number; y: number; start: number; touch: boolean; moved: boolean } | null = null;
    const onMove = (event: PointerEvent) => {
      motion.pointerMoved = true;
      motion.mousePx.set(event.clientX, event.clientY);
      motion.mouse.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
      if (!drag) return;
      // On touch screens, dragging up and down walks the stair.
      if (drag.touch) motion.tTarget = Math.max(0, Math.min(LAST, drag.start + (drag.y - event.clientY) / 260));
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 5) drag.moved = true;
    };
    const onDown = (event: PointerEvent) => {
      motion.cursorKick = 1;
      if (!canvasHost.current?.contains(event.target as Node)) return;
      drag = { x: event.clientX, y: event.clientY, start: motion.tTarget, touch: event.pointerType !== 'mouse' && getUi().mode === 'stairs', moved: false };
    };
    const onUp = () => {
      if (!drag) return;
      const ended = drag;
      drag = null;
      if (ended.touch) motion.tTarget = Math.round(motion.tTarget);
      if (ended.moved) return;
      const hit = pickRef.current();
      if (hit !== null) pick(hit);
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [canvasHost]);
}

/** Station title on the right: each letter drops in with a small bounce. */
function StationTitle() {
  const { t } = useI18n();
  const { shown, mode } = useUi();
  const index = Math.max(0, shown);
  const title = t(stationKey(index, 'title'));
  let letter = 0;
  return (
    <section className={`titulo-estacion${mode === 'corner' ? ' escondido' : ''}`} aria-live="polite">
      <p className="numero">
        {pad2(index)} <span className="sep">/</span> {pad2(LAST)} <span className="sep">·</span> {t(stationKey(index, 'object'))}
      </p>
      <h2 className="titulo" key={`${index}-${title}`} aria-label={title}>
        {title.split(' ').map((word, w) => (
          <span key={w} className="palabra" aria-hidden="true">
            {[...word].map((char, c) => (
              <span key={c} className="letra" style={{ animationDelay: `${letter++ * 24}ms` }}>
                {char}
              </span>
            ))}{' '}
          </span>
        ))}
      </h2>
      <p className="frase" key={`f-${index}`}>
        {t(stationKey(index, 'phrase'))}
      </p>
      <p className="version">{index > 0 ? t(stationKey(index, 'version')) : ''}</p>
    </section>
  );
}

function Progress() {
  const { t } = useI18n();
  const { shown, mode } = useUi();
  return (
    <nav className="progreso" aria-label={t('hud.stations')} style={{ ['--avance' as string]: `${(Math.max(0, shown) / LAST) * 100}%` }}>
      {STATIONS.map((_, index) => (
        <button
          key={index}
          type="button"
          className={`marca-paso${index === shown ? ' activo' : ''}`}
          aria-label={t(stationKey(index, 'title'))}
          aria-current={index === shown ? 'step' : undefined}
          onClick={(event) => {
            event.currentTarget.blur();
            if (mode === 'corner') exitCorner();
            goTo(index);
          }}
        >
          <span className="nombre">{t(stationKey(index, 'title'))}</span>
          <i />
        </button>
      ))}
    </nav>
  );
}

/** Labels that float over each station's object. The rig moves them; here they are only created. */
function Tags() {
  const { t } = useI18n();
  const tag = (key: string, content: ReactNode, className = '') => (
    <button
      key={key}
      type="button"
      className={`etiqueta-3d ${className}`}
      ref={(element) => {
        dom.tags[key] = element;
      }}
      onClick={(event) => {
        event.currentTarget.blur();
        pick(key === 'ajustes' ? 'ajustes' : Number(key));
      }}
    >
      {content}
    </button>
  );
  return (
    <>
      {STATIONS.map((station, index) =>
        index === 0
          ? null
          : tag(
              String(index),
              <>
                <b>{pad2(index)}</b> {t(stationKey(index, 'object'))}
                {station.soon && <em> {t('hud.soon')}</em>}
              </>,
            ),
      )}
      {tag('ajustes', t('hud.settingsTag'), 'ajustes')}
    </>
  );
}

/** Don Tempo talks by typing into a bubble that follows him; his pendulum speeds up while he does. */
function Bubble() {
  const { t } = useI18n();
  const { line } = useUi();
  const full = line ? donText(t, line.text, line.vars) : '';
  const [typed, setTyped] = useState(0);

  useEffect(() => {
    if (!line) {
      motion.talking = 0;
      return;
    }
    setTyped(reduceMotion ? full.length : 0);
    motion.talking = 1;
    let count = reduceMotion ? full.length : 0;
    const typing = setInterval(() => {
      count++;
      setTyped(count);
      if (count >= full.length) {
        clearInterval(typing);
        motion.talking = 0.4;
      }
    }, 22);
    const hide = setTimeout(hush, Math.max(4.5, full.length * 0.06) * 1000);
    return () => {
      clearInterval(typing);
      clearTimeout(hide);
    };
    // A new line (or a new language) restarts the typing.
  }, [line?.id, full]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className={`globo${line ? ' visible' : ''}`}
      ref={(element) => {
        dom.bubble = element;
      }}
    >
      <span className="globo-nombre">{t('tempo.name')}</span>
      {/* Screen readers get the whole sentence at once, not letter by letter. */}
      <p aria-hidden="true">{full.slice(0, typed)}</p>
      <p className="solo-lectores" role="status">
        {full}
      </p>
    </div>
  );
}

function IntroPanel({ index }: { index: number }) {
  const { t } = useI18n();
  const station = STATIONS[index];
  const start = useRef<HTMLButtonElement>(null);
  useEffect(() => start.current?.focus(), []);
  return (
    <div className="panel-intro">
      <p className="panel-kicker">
        {pad2(index)} · {t(stationKey(index, 'object'))} · {t(stationKey(index, 'version'))}
      </p>
      <h3 className="panel-titulo">{t(stationKey(index, 'title'))}</h3>
      <p className="texto">{t(stationKey(index, 'phrase'))}</p>
      <div className="separador" />
      {station.workspace ? (
        <>
          <button
            type="button"
            className="boton-principal grande"
            ref={start}
            onClick={(event) => {
              event.currentTarget.blur(); // so Enter or Esc later never press it again
              openWorkspace(station.workspace!, reduceMotion);
            }}
          >
            {t('panel.start')}
          </button>
          <p className="texto-suave" style={{ marginTop: 12 }}>
            {t('panel.startHint')}
          </p>
        </>
      ) : (
        <p className="texto-suave">{t('panel.soon', { version: t(stationKey(index, 'version')) })}</p>
      )}
    </div>
  );
}

function SettingsPanel({ onLightMode }: { onLightMode(): void }) {
  const { t, lang, setLang } = useI18n();
  const state = useAppState();
  const { midi } = useLive();
  const midiText: TextKey =
    midi.status === 'unsupported' ? 'midi.unsupported'
    : midi.status === 'denied' ? 'midi.denied'
    : midi.status === 'requesting' ? 'midi.requesting'
    : midi.status === 'ready' && midi.devices.length > 0 ? 'midi.connected'
    : midi.status === 'ready' ? 'midi.noDevices'
    : 'midi.idle';
  return (
    <>
      <p className="panel-kicker">{t('settings.kicker')}</p>
      <h3 className="panel-titulo">{t('hud.settingsTag')}</h3>
      <p className="texto-suave">{t('settings.radio')}</p>
      <div className="separador" />

      <label className="panel-campo">
        <span className="panel-kicker">{t('bar.language')}</span>
        <select value={lang} onChange={(event) => setLang(event.target.value as Lang)}>
          <option value="es">Español</option>
          <option value="en">English</option>
        </select>
      </label>

      <p className="panel-kicker">{t('settings.midi')}</p>
      <p className="texto" role="status">
        {t(midiText, { devices: midi.devices.join(', ') })}
      </p>
      {midi.status === 'idle' && (
        <button type="button" className="boton-secundario" onClick={() => void live.connectMidi()}>
          {t('midi.connect')}
        </button>
      )}

      <p className="panel-kicker">{t('settings.pedal')}</p>
      <button type="button" className="ws-interruptor" aria-pressed={state.pedalEnabled} onClick={() => store.setPedalEnabled(!state.pedalEnabled)}>
        {t('bar.pedal')}
      </button>
      <p className="texto-suave">{t('settings.pedalHint')}</p>

      <div className="separador" />
      <button type="button" className="boton-secundario" onClick={onLightMode}>
        {t('settings.light')}
      </button>
      <Credits />
    </>
  );
}

/** The approved cursor: a compass-needle arrowhead. Off on touch screens and with reduced motion. */
function Cursor({ active }: { active: boolean }) {
  const enabled = active && !coarsePointer && !reduceMotion;
  useEffect(() => {
    document.documentElement.classList.toggle('cursor-propio', enabled);
    return () => document.documentElement.classList.remove('cursor-propio');
  }, [enabled]);
  return (
    <div
      className="cursor"
      aria-hidden="true"
      style={{ opacity: enabled ? 1 : 0 }}
      ref={(element) => {
        dom.cursor = element;
      }}
    >
      <svg width="18" height="22" viewBox="-9 -1 18 22" style={{ position: 'absolute', left: -9, top: -1 }}>
        <path d="M0 0 L8 19 L0 14.5 L-8 19 Z" />
      </svg>
    </div>
  );
}

export function Hud({ canvasHost, onLightMode }: { canvasHost: React.RefObject<HTMLElement | null>; onLightMode(): void }) {
  const { t } = useI18n();
  const ui = useUi();
  useControls(canvasHost);
  const enterButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ui.ready && ui.mode === 'idle') enterButton.current?.focus();
  }, [ui.ready, ui.mode]);

  const inWorkspace = ui.workspace !== null;
  return (
    <>
      <div className={`carga${ui.mode === 'idle' ? '' : ' oculto'}`} aria-hidden={ui.mode !== 'idle'}>
        <div className="carga-caja">
          <h1>{t('app.title')}</h1>
          <p className="carga-frase" role="status">
            {t(ui.failed ? 'load.failed' : ui.ready ? 'load.ready' : 'load.loading')}
          </p>
          <div className="barra">
            <div className={`barra-progreso${ui.ready ? ' lista' : ''}`} />
          </div>
          <button
            type="button"
            className="btn-entrar"
            ref={enterButton}
            disabled={!ui.ready || ui.mode !== 'idle'}
            onClick={(event) => {
              event.currentTarget.blur();
              enter();
            }}
          >
            {t('load.enter')}
          </button>
          <p className="carga-nota">{t('load.hint')}</p>
          <button type="button" className="carga-enlace" disabled={ui.mode !== 'idle'} onClick={onLightMode}>
            {t('load.light')}
          </button>
        </div>
      </div>

      <div className="hud" hidden={inWorkspace} inert={ui.mode === 'idle'}>
        <div className="enfoque" aria-hidden="true" ref={(element) => { dom.focus = element; }} />
        <header className="hud-arriba">
          <div className="marca">
            <svg viewBox="0 0 40 26" width="34" height="22" aria-hidden="true">
              <rect x="1" y="1" width="38" height="24" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="13" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="27" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M9 25l3-5h16l3 5" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span className="logo">TONETASTE</span>
          </div>
          <div className="controles">
            <button
              type="button"
              className="texto-boton"
              onClick={(event) => {
                event.currentTarget.blur();
                pick('ajustes');
              }}
            >
              {t('hud.settings')}
            </button>
          </div>
        </header>

        <StationTitle />
        <Progress />
        <p className="pista" style={{ opacity: ui.mode === 'stairs' ? 1 : 0 }}>
          {t('hud.hint')}
        </p>
        <Tags />
        <Bubble />

        <aside
          className={`panel${ui.panel ? ' abierto' : ''}`}
          aria-hidden={!ui.panel}
          inert={!ui.panel}
          ref={(element) => {
            dom.panel = element;
          }}
        >
          <button type="button" className="volver" onClick={() => (ui.panel === 'settings' && ui.mode !== 'corner' ? closePanel() : exitCorner())}>
            {t(ui.panel === 'settings' ? 'panel.close' : 'panel.back')} <kbd>Esc</kbd>
          </button>
          {ui.panel === 'intro' && ui.corner > 0 && <IntroPanel key={ui.corner} index={ui.corner} />}
          {ui.panel === 'settings' && <SettingsPanel onLightMode={onLightMode} />}
        </aside>
      </div>

      <Cursor active={ui.mode !== 'idle' && !inWorkspace} />
    </>
  );
}
