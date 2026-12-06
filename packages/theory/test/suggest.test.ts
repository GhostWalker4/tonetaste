import { describe, expect, it } from 'vitest';
import {
  MODES,
  createKey,
  isInKey,
  locales,
  parseChord,
  renderExplanation,
  chordPcs,
  parallelKey,
  sameChord,
  scaleOf,
  suggestNext,
  topSuggestions,
  triadOnDegree,
  type Suggestion,
} from '../src';
import { k } from './helpers';

const level = (list: Suggestion[], n: number) => list.filter((s) => s.level === n);
const symbols = (list: Suggestion[]) => list.map((s) => s.symbol);
const find = (list: Suggestion[], symbol: string) => {
  const hit = list.find((s) => s.symbol === symbol);
  if (!hit) throw new Error(`${symbol} was not suggested`);
  return hit;
};

describe('§14.4 suggestions', () => {
  it('S1: G major, current G', () => {
    const all = suggestNext(parseChord('G'), k('G major')!);
    expect(symbols(level(all, 1))).toEqual(['D', 'C', 'Em']);

    const flavorful = level(all, 2);
    expect(symbols(flavorful.slice(0, 2))).toEqual(['Am', 'Bm']);
    // §7.2b: colour variants are chips of their base chord, never loose suggestions.
    expect(all.every((s) => ['maj', 'min', 'dim', '7', 'm7b5'].includes(s.chord.type)), symbols(all).join(' ')).toBe(true);

    const bold = level(all, 3).slice(0, 3);
    expect(symbols(bold)).toEqual(['Cm', 'F', 'G7']);
    expect(bold.map((s) => s.weight)).toEqual([5, 5, 4]);
    expect(bold.map((s) => s.roman)).toEqual(['iv', '♭VII', 'V7/IV']);
    expect(bold[2].commonNotes).toHaveLength(3);
    expect(bold.every((s) => s.outOfKey)).toBe(true);
  });

  it('S2: C major, current G7', () => {
    const all = suggestNext(parseChord('G7'), k('C major')!);
    expect(all[0].symbol).toBe('C');
    expect(all[0].templates[0].id).toBe(1);
    const am = find(all, 'Am');
    expect(am.level).toBe(1);
    expect(am.templates[0].id).toBe(2);
  });

  it('S3: A minor, current E7', () => {
    const safe = level(suggestNext(parseChord('E7'), k('A minor')!), 1);
    expect(symbols(safe)).toEqual(['Am', 'F']);
    expect(safe.map((s) => s.templates[0].id)).toEqual([1, 2]);
  });

  it('S4: C major, current F', () => {
    const all = suggestNext(parseChord('F'), k('C major')!);
    const safe = level(all, 1);
    expect(symbols(safe)).toEqual(['C', 'G']);
    expect(safe[0].templates[0].id).toBe(3);
    const fm = find(all, 'Fm');
    expect(fm).toMatchObject({ level: 3, weight: 5, roman: 'iv', technique: 'modalInterchange' });
  });

  it('S5: D dorian, current Dm', () => {
    const g = find(suggestNext(parseChord('Dm'), k('D dorian')!), 'G');
    expect(g.level).toBe(1);
    expect(g.roman).toBe('IV');
    expect(g.templates[0].id).toBe(6);
    expect(g.templates.map((t) => t.id)).toContain(13);
  });

  it('S6: level 3 is never in key and level 1 always is (84 tonic/mode pairs)', () => {
    for (const mode of MODES) {
      for (let tonic = 0; tonic < 12; tonic++) {
        const key = createKey(tonic, mode);
        const all = suggestNext(triadOnDegree(key, 0), key);
        expect(all.length).toBeGreaterThan(0);
        for (const s of all) {
          if (s.level === 3) expect(isInKey(s.chord, key), `${s.symbol} in ${tonic} ${mode}`).toBe(false);
          if (s.level === 1) expect(isInKey(s.chord, key), `${s.symbol} in ${tonic} ${mode}`).toBe(true);
        }
      }
    }
  });

  // §7.2b (2026-11-17): every suggestion carries up to three colour versions of itself.
  const colors = (list: Suggestion[], symbol: string) => find(list, symbol).colors.map((c) => c.symbol);

  it('S7: G major, current G — the colours of each suggestion', () => {
    const all = suggestNext(parseChord('G'), k('G major')!);
    expect(colors(all, 'D')).toEqual(['D7', 'D9', 'Dadd9']);
    expect(colors(all, 'C')).toEqual(['Cmaj7', 'Cmaj9', 'Cadd9']);
    expect(colors(all, 'Em')).toEqual(['Em7', 'Em9', 'Em(add9)']);
    expect(colors(all, 'Bm')).toEqual(['Bm7', 'Bsus4']);
    // Borrowed chords take their colours from the parallel key (G minor).
    expect(colors(all, 'Cm')).toEqual(['Cm7', 'Cm9', 'Cm(add9)']);
    expect(colors(all, 'F')).toEqual(['F7', 'F9', 'Fadd9']);
    expect(colors(all, 'G7')).toEqual(['G9', 'G13']);
  });

  it('S8: G major, current Am — the diminished chord and the explanations', () => {
    const all = suggestNext(parseChord('Am'), k('G major')!);
    expect(colors(all, 'F#dim')).toEqual(['F#m7b5']);
    const cmaj7 = find(all, 'C').colors[0];
    expect(cmaj7.added).toBe('maj7');
    expect(renderExplanation(cmaj7.explanation, locales.es)).toBe('Es C con la séptima mayor. Misma función, más color.');
    expect(renderExplanation(cmaj7.explanation, locales.en)).toBe("It's C with a major seventh. Same function, more color.");
  });

  it('S8: colours over the 84 tonic/mode pairs', () => {
    for (const mode of MODES) {
      for (let tonic = 0; tonic < 12; tonic++) {
        const key = createKey(tonic, mode);
        for (let degree = 0; degree < 7; degree++) {
          const current = triadOnDegree(key, degree);
          for (const s of suggestNext(current, key)) {
            const where = `${s.symbol} in ${tonic} ${mode}`;
            expect(s.colors.length, where).toBeLessThanOrEqual(3);
            const reference = s.technique === 'modalInterchange' ? parallelKey(key)! : key;
            const scale = scaleOf(reference).pcs;
            const base = chordPcs(s.chord);
            for (const c of s.colors) {
              expect(c.chord.root, where).toBe(s.chord.root);
              expect(sameChord(c.chord, current), where).toBe(false);
              for (const pc of chordPcs(c.chord).filter((pc) => !base.includes(pc))) {
                expect(scale.includes(pc), `${c.symbol} (${where}) adds ${pc}`).toBe(true);
              }
              expect(renderExplanation(c.explanation, locales.es)).not.toMatch(/[{}]/);
            }
            if (s.technique === 'diatonic' && s.colors.length) {
              expect(['maj7', '7', 'm7', 'm7b5', 'dim7'], where).toContain(s.colors[0].chord.type);
            }
          }
        }
      }
    }
  });

  it('§15.15–16: no diminished chord is "safe"; I → V explains the rising fifth', () => {
    for (const mode of MODES) {
      const key = createKey('D', mode);
      for (let d = 0; d < 7; d++) {
        const safe = level(suggestNext(triadOnDegree(key, d), key), 1);
        expect(safe.some((s) => s.chord.type === 'dim'), `${mode} from degree ${d}`).toBe(false);
      }
    }
    const d = find(suggestNext(parseChord('G'), k('G major')!), 'D');
    expect(d.explanation.key).toBe('t8_up');
  });

  it('§7.2: at most three per level by default', () => {
    const top = topSuggestions(suggestNext(parseChord('C'), k('C major')!));
    for (const n of [1, 2, 3]) expect(level(top, n).length).toBeLessThanOrEqual(3);
    expect(top.length).toBeLessThanOrEqual(9);
  });

  it('§7.5: modal interchange in minor', () => {
    const key = k('A minor')!;
    const fromV = suggestNext(parseChord('E'), key);
    expect(find(fromV, 'A')).toMatchObject({ level: 3, weight: 2, technique: 'modalInterchange' });
    expect(find(fromV, 'D')).toMatchObject({ level: 3, weight: 3, roman: 'IV' });
    const fromI = suggestNext(parseChord('Am'), key);
    expect(fromI.some((s) => s.symbol === 'A')).toBe(false);
    // iv and ♭VI tie on weight 5; F shares two notes with Am, Dm only one (§7.4).
    expect(symbols(level(fromI, 1))).toEqual(['F', 'Dm', 'C', 'E', 'G']);
  });

  it('never suggests the current chord or anything with weight 0', () => {
    const all = suggestNext(parseChord('Em'), k('C major')!);
    expect(all.some((s) => s.symbol === 'Em')).toBe(false);
    expect(all.some((s) => s.symbol === 'Bdim')).toBe(false);
    expect(all.every((s) => s.weight > 0)).toBe(true);
  });
});

describe('§8 explanations', () => {
  it('renders the authentic cadence in both languages', () => {
    const c = suggestNext(parseChord('G7'), k('C major')!)[0];
    expect(renderExplanation(c.explanation, locales.es)).toBe(
      'G7 → C es la cadencia más fuerte: la tensión de la dominante se resuelve en casa.',
    );
    expect(renderExplanation(c.explanation, locales.en)).toBe(
      "G7 → C is the strongest cadence: the dominant's tension resolves home.",
    );
  });

  it('names the concrete notes of a secondary dominant', () => {
    const e7 = find(suggestNext(parseChord('C'), k('C major')!), 'E7');
    expect(e7.roman).toBe('V7/vi');
    expect(renderExplanation(e7.explanation, locales.es)).toBe(
      'E7 es la dominante de Am: su Sol♯ empuja hacia Am. Te saca un momento de Do para llegar con más fuerza.',
    );
  });

  it('explains a borrowed chord with its colour note', () => {
    const fm = find(suggestNext(parseChord('F'), k('C major')!), 'Fm');
    expect(renderExplanation(fm.explanation, locales.es)).toBe(
      'Fm viene de Do menor. Su La♭ cambia el color: más melancolía sin salir de casa.',
    );
    expect(renderExplanation(fm.explanation, locales.en)).toBe(
      'Fm is borrowed from C minor. Its A♭ shifts the color: more melancholy without leaving home.',
    );
  });

  it('every suggestion renders without leftover placeholders', () => {
    for (const mode of MODES) {
      const key = createKey('Eb', mode);
      for (let d = 0; d < 7; d++) {
        for (const s of suggestNext(triadOnDegree(key, d), key)) {
          for (const t of s.templates) {
            for (const locale of [locales.es, locales.en]) {
              const text = renderExplanation(t, locale);
              expect(text, `${s.symbol} t${t.id}`).not.toMatch(/[{}]|undefined/);
            }
          }
        }
      }
    }
  });
});
