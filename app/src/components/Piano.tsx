import { formatNote, noteNameInKey, type Key, type KeyboardHints } from '@tonetaste/theory';
import type { KeyboardEvent, PointerEvent } from 'react';
import { useI18n } from '../i18n';
import { pcKeyLabel } from '../input/pcKeyboard';

const FROM = 36; // C2
const TO = 95; // B6
const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
const isWhite = (note: number) => WHITE_PCS.includes(note % 12);

/**
 * The keys of the piano image (public/piezas/piano.webp, 1600 px wide), measured on the picture itself
 * (2026-11-23: the old numbers were for a 1284 px version and the lit black keys sat a few pixels off):
 * each octave is 306.6 px from x 36.4; its white key edges and the sides of its black keys, outline
 * included. The lowest C♯ of the picture sits a little to the right of the others.
 */
const IMG_W = 1600;
const OCTAVES = 5;
const OCTAVE_W = 306.6;
const OCTAVE_X = 36.4;
const WHITE_IN_OCTAVE = [0, 42.6, 86.6, 130.6, 174.1, 218.6, 263.6];
const BLACK_IN_OCTAVE = [[21.1, 52.3], [74.9, 104.2], [152.3, 181.3], [201.3, 230.4], [250, 280.4]];
const FIRST_C_SHARP = [24.6, 53.1];
const WHITE_EDGES = [
  ...Array.from({ length: OCTAVES }, (_, n) => WHITE_IN_OCTAVE.map((x) => OCTAVE_X + n * OCTAVE_W + x)).flat(),
  OCTAVE_X + OCTAVES * OCTAVE_W,
];
const BLACKS = Array.from({ length: OCTAVES }, (_, n) =>
  BLACK_IN_OCTAVE.map((pair, i) => (n === 0 && i === 0 ? FIRST_C_SHARP : pair).map((x) => OCTAVE_X + n * OCTAVE_W + x)),
).flat();
const pct = (px: number) => `${(px / IMG_W) * 100}%`;
/** How far down a white key the black keys reach, as a share of the white key's height (piano.webp). */
const BLACK_DEPTH = 65;

/**
 * A white key's outline: full width below the black keys, narrower above where its neighbours cut in,
 * so its amber light never spills over a black key.
 */
function whiteShape(x0: number, x1: number): string {
  const w = x1 - x0;
  const left = BLACKS.find(([, right]) => right > x0 && right < x1);
  const right = BLACKS.find(([leftEdge]) => leftEdge > x0 && leftEdge < x1);
  const l = left ? ((left[1] - x0) / w) * 100 : 0;
  const r = right ? ((right[0] - x0) / w) * 100 : 100;
  const d = BLACK_DEPTH;
  return `polygon(${l}% 0, ${r}% 0, ${r}% ${d}%, 100% ${d}%, 100% 100%, 0 100%, 0 ${d}%, ${l}% ${d}%)`;
}

/** Brings any note into the five octaves on screen. */
function fold(note: number): number {
  let folded = note;
  while (folded < FROM) folded += 12;
  while (folded > TO) folded -= 12;
  return folded;
}

interface PianoProps {
  /** The chord to light up, low to high; the first note is the bass. */
  lit: number[];
  /** Keys held right now. */
  pressed: number[];
  /** Tensions and "handle with care" notes over the current chord (spec §10). */
  hints: KeyboardHints | null;
  musicalKey: Key | null;
  /** Octave of the computer keyboard, to print its letters on the keys; null hides them (a MIDI keyboard is connected). */
  pcOctave?: number | null;
  /** ← → on the focused piano move the computer keyboard an octave. */
  onOctave?(delta: number): void;
  onNoteOn(note: number): void;
  onNoteOff(note: number): void;
}

/** Five-octave piano that lights the current chord (the bass in a stronger tone) and can be played. */
export function Piano({ lit, pressed, hints, musicalKey, pcOctave = null, onOctave, onNoteOn, onNoteOff }: PianoProps) {
  const { t, theory } = useI18n();
  const litKeys = lit.map(fold);
  const bassKey = litKeys[0];
  const pressedKeys = pressed.map(fold);

  let whiteIndex = 0;
  let blackIndex = 0;
  const keys = [];
  for (let note = FROM; note <= TO; note++) {
    const white = isWhite(note);
    const [x0, x1] = white ? [WHITE_EDGES[whiteIndex], WHITE_EDGES[whiteIndex + 1]] : BLACKS[blackIndex];
    if (white) whiteIndex++;
    else blackIndex++;
    const on = litKeys.includes(note);
    const classes = ['tecla', white ? 'blanca' : 'negra'];
    if (on) classes.push('on');
    if (on && note === bassKey) classes.push('bajo');
    if (pressedKeys.includes(note)) classes.push('pulsada');
    const pc = note % 12;
    const letter = pcOctave === null ? null : pcKeyLabel(note, pcOctave);
    const hint = on || !hints ? null : hints.tensions.includes(pc) ? 'tension' : hints.avoid.includes(pc) ? 'cuidado' : null;

    keys.push(
      <button
        key={note}
        type="button"
        // The piano is for the pointer; keyboard users play with the letter keys.
        tabIndex={-1}
        className={classes.join(' ')}
        style={{ left: pct(x0), width: pct(x1 - x0), clipPath: white ? whiteShape(x0, x1) : undefined }}
        aria-pressed={on}
        aria-label={t('piano.note', { note: formatNote(noteNameInKey(note, musicalKey ?? undefined), theory) })}
        onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          onNoteOn(note);
        }}
        onPointerUp={() => onNoteOff(note)}
        onPointerCancel={() => onNoteOff(note)}
      >
        {hint && <span className={`punto ${hint}`} />}
        {letter && (
          <span className="pc" aria-hidden="true">
            {letter}
          </span>
        )}
        {white && pc === 0 && <span className="oct">C{note / 12 - 1}</span>}
      </button>,
    );
  }

  return (
    <div
      className="ws-piano"
      role="group"
      tabIndex={pcOctave !== null && onOctave ? 0 : undefined}
      aria-label={pcOctave !== null && onOctave ? t('piano.focusLabel', { octave: pcOctave }) : t('piano.label')}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (!onOctave || pcOctave === null || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
        event.preventDefault();
        onOctave(event.key === 'ArrowLeft' ? -1 : 1);
      }}
    >
      {keys}
    </div>
  );
}
