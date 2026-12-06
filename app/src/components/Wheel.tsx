import {
  analyze,
  formatChord,
  formatNote,
  isInKey,
  parentTonic,
  qualityOf,
  sameChord,
  tonicName,
  triadOnDegree,
  type Chord,
  type Key,
  type Suggestion,
} from '@tonetaste/theory';
import type { KeyboardEvent } from 'react';
import { useI18n } from '../i18n';
import { symbolOf } from '../lib/music';
import { asset } from '../lib/asset';

/** Majors clockwise in fifths; after F comes C again (spec §9). */
const FIFTHS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
const TIER = { 1: 'seguro', 2: 'sabor', 3: 'arriesgado' } as const;

type Ring = 'maj' | 'min';

/** The rings of the wheel image (scripts/diseno/piezas.py), with the majors' outer edge at radius 100. */
const WHEEL = 114.9;
const MINOR_OUT = 68.6;
const MEDALLION = 38.4;

/** Which sector a chord lives in: by root, on the major or the minor ring. Diminished chords have none. */
function sectorOf(chord: Chord): string | null {
  const quality = qualityOf(chord);
  if (quality === 'diminished') return null;
  return `${chord.root}-${quality === 'minor' ? 'min' : 'maj'}`;
}

const point = (radius: number, angle: number) =>
  `${(radius * Math.sin(angle)).toFixed(2)} ${(-radius * Math.cos(angle)).toFixed(2)}`;
const arc = (r0: number, r1: number, a0: number, a1: number) =>
  `M${point(r1, a0)} A${r1} ${r1} 0 0 1 ${point(r1, a1)} L${point(r0, a1)} A${r0} ${r0} 0 0 0 ${point(r0, a0)} Z`;

interface WheelProps {
  musicalKey: Key | null;
  current: Chord | null;
  /** The suggestions on screen; they colour their sectors by level. */
  suggestions: Suggestion[];
  /** Chord to outline (the suggestion under the pointer). */
  focus: Chord | null;
  onPick(chord: Chord, suggestion: Suggestion | undefined): void;
  onHover(text: string | null): void;
}

/** Circle of fifths: majors outside, relative minors inside, the key area lit (spec §9). */
export function Wheel({ musicalKey: key, current, suggestions, focus, onPick, onHover }: WheelProps) {
  const { t, theory } = useI18n();
  const parentIndex = key ? FIFTHS.indexOf(parentTonic(key)) : -1;
  const tonicTriad = key ? triadOnDegree(key, 0) : null;
  const currentSector = current && sectorOf(current);
  const focusSector = focus && sectorOf(focus);

  const bySector = new Map<string, Suggestion>();
  // The sector of the chord that is sounding keeps that chord: a suggestion on the same root (D → D7, a
  // colour variant) would otherwise take its place, and pressing D again would play D7 (author, 2026-12-05).
  // Those variants stay in the list of suggestions.
  for (const suggestion of suggestions) {
    const sector = sectorOf(suggestion.chord);
    if (sector && sector !== currentSector && !bySector.has(sector)) bySector.set(sector, suggestion);
  }

  const describe = (chord: Chord, suggestion: Suggestion | undefined): string => {
    const name = formatChord(symbolOf(chord, key));
    if (suggestion) return `${formatChord(suggestion.symbol)} · ${suggestion.roman} · ${theory.labels[`level.${suggestion.level}`]}`;
    if (!key) return name;
    return t(isInKey(chord, key) ? 'wheel.inKey' : 'wheel.outOfKey', { chord: name });
  };

  const sectors = FIFTHS.flatMap((majorRoot, i) => {
    const a0 = ((i - 0.5) * Math.PI) / 6;
    const a1 = ((i + 0.5) * Math.PI) / 6;
    const mid = (i * Math.PI) / 6;
    const inKey = parentIndex >= 0 && Math.min((i - parentIndex + 12) % 12, (parentIndex - i + 12) % 12) <= 1;

    return (['maj', 'min'] as Ring[]).map((ring) => {
      const chord: Chord = { root: ring === 'maj' ? majorRoot : (majorRoot + 9) % 12, type: ring };
      const id = `${chord.root}-${ring}`;
      const suggestion = bySector.get(id);
      const picked = suggestion?.chord ?? chord;
      const classes = ['sector', ring];
      if (inKey) classes.push('tono');
      if (tonicTriad && sameChord(tonicTriad, chord)) classes.push('tonica');
      if (suggestion) classes.push(TIER[suggestion.level]);
      if (id === currentSector) classes.push('actual');
      if (id === focusSector) classes.push('foco');
      const radius = ring === 'maj' ? 84.3 : 53.5;
      const label = describe(chord, suggestion);
      const activate = () => onPick(picked, suggestion);
      return (
        <g
          key={id}
          className={classes.join(' ')}
          role="button"
          tabIndex={0}
          aria-label={label}
          aria-pressed={id === currentSector}
          onClick={activate}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            activate();
          }}
          onMouseEnter={() => onHover(label)}
          onMouseLeave={() => onHover(null)}
          onFocus={() => onHover(label)}
          onBlur={() => onHover(null)}
        >
          <path d={ring === 'maj' ? arc(MINOR_OUT, 100, a0, a1) : arc(MEDALLION, MINOR_OUT, a0, a1)} />
          <text x={(radius * Math.sin(mid)).toFixed(1)} y={(-radius * Math.cos(mid) + 2.5).toFixed(1)}>
            {formatChord(symbolOf(chord, key))}
          </text>
        </g>
      );
    });
  });

  return (
    <svg className="ws-rueda" viewBox="-116 -116 232 232" role="group" aria-label={t('wheel.label')}>
      {/* The author's empty brass wheel: the sectors paint their names and colours over it. */}
      <image href={asset('piezas/rueda.webp')} x={-WHEEL} y={-WHEEL} width={2 * WHEEL} height={2 * WHEEL} aria-hidden="true" />
      {sectors}
      <g className="centro" aria-hidden="true">
        <circle r="36" />
        {key ? (
          <>
            <text y="-4">{formatNote(tonicName(key), theory)}</text>
            <text y="12" className="peq">
              {theory.keyModes[key.mode]}
            </text>
          </>
        ) : (
          <text y="5">?</text>
        )}
      </g>
    </svg>
  );
}

/** The diminished chord of the key has no sector of its own; it is shown apart (spec §9). */
export function diminishedOfKey(key: Key): { chord: Chord; roman: string } | null {
  for (let degree = 0; degree < 7; degree++) {
    const chord = triadOnDegree(key, degree);
    if (chord.type === 'dim') return { chord, roman: analyze(chord, key).roman };
  }
  return null;
}
