import { keySignature, staffNotes, type Chord, type Key } from '@tonetaste/theory';
import { useI18n } from '../i18n';
import { asset } from '../lib/asset';

const C4 = 28;
/**
 * The staff is the author's image (pentagrama.webp, 520 × 301): the y of its lines, in image pixels.
 * Treble E4…F5 and bass G2…A3; the two staves are not spaced alike, so each one has its own step.
 */
const IMG_W = 520;
const IMG_H = 301;
const TREBLE = { low: 30, y: 109, half: (109 - 61) / 8 }; // E4 on the bottom line
const BASS = { low: 18, y: 228, half: (228 - 174) / 8 }; // G2 on the bottom line
const y = (step: number) => {
  if (step >= TREBLE.low) return TREBLE.y - (step - TREBLE.low) * TREBLE.half;
  if (step <= BASS.low + 8) return BASS.y - (step - BASS.low) * BASS.half;
  // between the staves (B3, C4, D4): evenly from the bass's top line to the treble's bottom one
  return BASS.y - 8 * BASS.half - ((step - BASS.low - 8) / (TREBLE.low - BASS.low - 8)) * (BASS.y - 8 * BASS.half - TREBLE.y);
};
/** Glyphs were drawn for a 5 px half-space; the image has 6.4 px, and they are drawn a bit bolder to read small. */
const GLYPH = 1.5;
/** Where each sign of the key signature goes on the treble staff; the bass staff is two octaves lower. */
const SHARP_STEPS: Record<string, number> = { F: 38, C: 35, G: 39, D: 36, A: 33, E: 37, B: 34 };
const FLAT_STEPS: Record<string, number> = { B: 34, E: 37, A: 33, D: 36, G: 32, C: 35, F: 31 };
type Sign = '#' | 'b' | 'n' | '##' | 'bb';
const FLAT = 'M -2.5 -12.5 V 3 M -2.5 -2.5 C 0 -5.5, 4 -4.5, 3.5 -1.5 C 3 1, 0 2, -2.5 3';

/** Accidentals are drawn, not typed: music glyphs sit at a different height in every font. */
function Accidental({ sign, x, y }: { sign: Sign; x: number; y: number }) {
  return (
    <g className="alteracion" transform={`translate(${x} ${y}) scale(1.5)`}>
      {sign === '#' && (
        <>
          <path d="M -2 -7 V 8 M 2 -8 V 7" />
          <path className="gruesa" d="M -4.5 -1.5 L 4.5 -4 M -4.5 4 L 4.5 1.5" />
        </>
      )}
      {sign === 'n' && (
        <>
          <path d="M -2.5 -8 V 3.5 M 2.5 -3.5 V 8" />
          <path className="gruesa" d="M -2.5 -2 L 2.5 -3.5 M -2.5 3.5 L 2.5 2" />
        </>
      )}
      {sign === 'b' && <path d={FLAT} />}
      {sign === 'bb' && (
        <>
          <path d={FLAT} transform="translate(-3.5 0)" />
          <path d={FLAT} transform="translate(3.5 0)" />
        </>
      )}
      {sign === '##' && <path className="gruesa" d="M -3 -3 L 3 3 M 3 -3 L -3 3" />}
    </g>
  );
}

interface Props {
  musicalKey: Key | null;
  chord: Chord | null;
  notes: number[];
}

/** Grand staff with the key signature and the notes of the chord, for those who read music. */
export function Staff({ musicalKey, chord, notes }: Props) {
  const { t } = useI18n();
  const signature = keySignature(musicalKey);
  const drawn = staffNotes(notes, musicalKey, chord);
  const steps = signature.accidental === '#' ? SHARP_STEPS : FLAT_STEPS;
  const sigX = (index: number) => 110 + index * 19;
  const chordX = Math.max(290, 124 + Math.max(signature.letters.length, 1) * 19 + 64);

  // Ledger lines: middle C, and whatever goes above or below the two staves.
  const ledgers = new Set<number>();
  for (const { step } of drawn) {
    if (step === C4) ledgers.add(C4);
    for (let s = 40; s <= step; s += 2) ledgers.add(s);
    for (let s = 16; s >= step; s -= 2) ledgers.add(s);
  }

  return (
    <svg className="ws-pentagrama" viewBox={`16 34 ${IMG_W - 50} ${IMG_H - 64}`} role="img" aria-label={t('staff.label')}>
      <image href={asset('piezas/pentagrama.webp')} x="0" y="0" width={IMG_W} height={IMG_H} aria-hidden="true" />
      {signature.accidental &&
        signature.letters.flatMap((letter, index) =>
          [0, -14].map((shift) => (
            <Accidental key={`${letter}${shift}`} sign={signature.accidental!} x={sigX(index)} y={y(steps[letter] + shift)} />
          )),
        )}
      {[...ledgers].map((step) => (
        <line key={step} className="linea" x1={chordX - 13} x2={chordX + 25} y1={y(step)} y2={y(step)} />
      ))}
      {drawn.map((note, index) => {
        // Two notes one step apart cannot share a column: the upper one moves to the right.
        const shifted = index > 0 && note.step - drawn[index - 1].step === 1 && index % 2 === 1;
        const x = chordX + (shifted ? 14 : 0);
        return (
          <g key={note.midi}>
            {note.accidental && (
              <Accidental sign={note.accidental} x={chordX - 22 - (index % 2) * 17} y={y(note.step)} />
            )}
            <ellipse className="cabeza" cx={x} cy={y(note.step)} rx={6.2 * GLYPH} ry={4.4 * GLYPH} transform={`rotate(-18 ${x} ${y(note.step)})`} />
          </g>
        );
      })}
    </svg>
  );
}
