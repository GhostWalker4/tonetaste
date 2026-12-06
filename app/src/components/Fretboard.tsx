import { STANDARD_TUNING, formatNote, mod12, spellChord, type Chord, type GuitarShape, type Key } from '@tonetaste/theory';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { asset } from '../lib/asset';

const FRETS = 12;
const W = 756;
/** The height when nothing is measured yet; the neck then grows to fill the frame (2026-11-23 sketch). */
const H_DEFAULT = 156;
/** Room under the neck for the fret numbers. */
const NUMBERS = 18;

/**
 * The neck is the author's image (mastil.webp, scripts/diseno/piezas_lote34.py: twelve frets, high e on
 * top, pearl dots baked in): its nut, fret wires and strings in image pixels (1438 × 228), drawn at half
 * size from (IMG_X, IMG_Y). Open strings and mute marks sit on the nut.
 */
const IMG_W = 1438;
const IMG_H = 228;
const NUT_W = 48;
const WIRES = [48, 213, 354, 484, 604, 709, 822, 931, 1031, 1139, 1239, 1333, 1427];
const STRINGS = [27, 64, 101, 138, 174, 210]; // high E on top, as in tablature
const SCALE = 0.5;
const IMG_X = 26;
const IMG_Y = 4;
const MARKERS = [3, 5, 7, 9, 12];

const wire = (fret: number) => IMG_X + WIRES[fret] * SCALE;
const OPEN_X = IMG_X + (NUT_W / 2) * SCALE;
const fretX = (fret: number) => (fret === 0 ? OPEN_X : (wire(fret - 1) + wire(fret)) / 2);

interface Props {
  chord: Chord | null;
  musicalKey: Key | null;
  shape: GuitarShape | null;
  onPlay(midi: number): void;
}

/**
 * The guitar neck: the chosen shape of the chord in strong dots, and every other place where a chord
 * tone lives in faint ones (the map for arpeggios).
 */
export function Fretboard({ chord, musicalKey, shape, onPlay }: Props) {
  const { t, theory } = useI18n();
  const spelled = chord ? spellChord(chord, musicalKey ?? undefined) : null;
  const tones = new Set(spelled?.tones.map((tone) => tone.pc));
  const name = (midi: number) => (spelled ? formatNote(spelled.nameOf(mod12(midi)), theory) : '');

  // The neck fills the box it is given: the width stays the twelve frets, the strings spread over the
  // height (the picture stretches only vertically, so the dots stay round).
  const ref = useRef<SVGSVGElement>(null);
  const [H, setH] = useState(H_DEFAULT);
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const observer = new ResizeObserver(() => {
      const { width, height } = box.getBoundingClientRect();
      if (width > 0 && height > 0) setH(Math.max(H_DEFAULT * 0.8, Math.min(W * 0.45, (W * height) / width)));
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const scaleY = (H - IMG_Y - NUMBERS) / IMG_H;
  const stringY = (string: number) => IMG_Y + STRINGS[5 - string] * scaleY;
  /** The dots grow with the room between strings, up to a limit. */
  const gap = (STRINGS[1] - STRINGS[0]) * scaleY;
  const rHeld = Math.min(14, Math.max(9.5, gap * 0.46));
  const rOther = rHeld * 0.8;

  return (
    <svg ref={ref} className="ws-mastil" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t('fret.label')} style={{ ['--nota' as string]: `${rHeld / 10.5}` }}>
      <image href={asset('piezas/mastil.webp')} x={IMG_X} y={IMG_Y} width={IMG_W * SCALE} height={IMG_H * scaleY} preserveAspectRatio="none" aria-hidden="true" />
      {MARKERS.map((fret) => (
        <text key={fret} className="numero" x={fretX(fret)} y={H - 3}>
          {fret}
        </text>
      ))}

      {STANDARD_TUNING.map((open, string) =>
        Array.from({ length: FRETS + 1 }, (_, fret) => {
          const midi = open + fret;
          if (!tones.has(mod12(midi))) return null;
          if (fret === 0 && shape?.frets[string] === null) return null; // the mute mark goes there
          const held = shape?.frets[string] === fret;
          const root = chord && mod12(midi) === chord.root;
          return (
            <g
              key={`${string}-${fret}`}
              className={`nota${held ? ' pisada' : ''}${root ? ' raiz' : ''}`}
              transform={`translate(${fretX(fret)} ${stringY(string)})`}
              role="button"
              tabIndex={held ? 0 : -1}
              aria-label={t('fret.note', { note: name(midi), string: 6 - string, fret })}
              onClick={() => onPlay(midi)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onPlay(midi);
                }
              }}
            >
              <circle r={held ? rHeld : rOther} />
              <text y="0.5">{name(midi)}</text>
            </g>
          );
        }),
      )}
      {shape?.frets.map((fret, string) =>
        fret === null ? (
          <path key={string} className="muda" d={`M ${OPEN_X - 4} ${stringY(string) - 4} l 8 8 m 0 -8 l -8 8`} />
        ) : null,
      )}
    </svg>
  );
}
