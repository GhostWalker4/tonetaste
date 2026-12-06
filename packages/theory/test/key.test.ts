import { describe, expect, it } from 'vitest';
import {
  MODES,
  analyze,
  analyzeProgression,
  createKey,
  diatonicChords,
  keyboardHints,
  parseChord,
  scaleOf,
  spellChord,
  suggestKey,
  triadOnDegree,
  type Mode,
} from '../src';
import { chords, k } from './helpers';

const history = (text: string) => chords(text).map((chord) => ({ chord }));

describe('§1.3 key spelling', () => {
  it('spells each scale note with a different letter', () => {
    expect(scaleOf(k('F major')!).names).toEqual(['F', 'G', 'A', 'Bb', 'C', 'D', 'E']);
    expect(scaleOf(k('E major')!).names).toEqual(['E', 'F#', 'G#', 'A', 'B', 'C#', 'D#']);
    expect(scaleOf(k('D dorian')!).names).toEqual(['D', 'E', 'F', 'G', 'A', 'B', 'C']);
  });

  it('defaults the three tied keys to F# major, G# minor and Eb minor', () => {
    expect(scaleOf(createKey(6, 'ionian')).names[0]).toBe('F#');
    expect(scaleOf(createKey(8, 'aeolian')).names[0]).toBe('G#');
    expect(scaleOf(createKey(3, 'aeolian')).names[0]).toBe('Eb');
    expect(scaleOf(createKey(6, 'ionian', true)).names[0]).toBe('Gb');
    expect(scaleOf(createKey(8, 'aeolian', true)).names[0]).toBe('Ab');
    expect(scaleOf(createKey(3, 'aeolian', true)).names[0]).toBe('D#');
    expect(scaleOf(k('Gb major')!).names).toEqual(['Gb', 'Ab', 'Bb', 'Cb', 'Db', 'Eb', 'F']);
  });

  it('§1.2: out-of-key chords are spelled from their origin', () => {
    const key = k('C major')!;
    expect(spellChord(parseChord('Ab'), key).symbol).toBe('Ab');
    expect(spellChord(parseChord('E7'), key).tones.map((t) => t.name)).toEqual(['E', 'G#', 'B', 'D']);
    expect(spellChord(parseChord('Cdim7')).tones.map((t) => t.name)).toEqual(['C', 'Eb', 'Gb', 'Bbb']);
  });
});

// Spec §4.2, tonic C.
const TRIADS: Record<Mode, string> = {
  ionian: 'I:C ii:Dm iii:Em IV:F V:G vi:Am vii°:Bdim',
  dorian: 'i:Cm ii:Dm ♭III:Eb IV:F v:Gm vi°:Adim ♭VII:Bb',
  phrygian: 'i:Cm ♭II:Db ♭III:Eb iv:Fm v°:Gdim ♭VI:Ab ♭vii:Bbm',
  lydian: 'I:C II:D iii:Em ♯iv°:F#dim V:G vi:Am vii:Bm',
  mixolydian: 'I:C ii:Dm iii°:Edim IV:F v:Gm vi:Am ♭VII:Bb',
  aeolian: 'i:Cm ii°:Ddim ♭III:Eb iv:Fm v:Gm ♭VI:Ab ♭VII:Bb',
  locrian: 'i°:Cdim ♭II:Db ♭iii:Ebm iv:Fm ♭V:Gb ♭VI:Ab ♭vii:Bbm',
};
const SEVENTHS: Record<Mode, string> = {
  ionian: 'Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7',
  dorian: 'i7 ii7 ♭IIImaj7 IV7 v7 viø7 ♭VIImaj7',
  phrygian: 'i7 ♭IImaj7 ♭III7 iv7 vø7 ♭VImaj7 ♭vii7',
  lydian: 'Imaj7 II7 iii7 ♯ivø7 Vmaj7 vi7 vii7',
  mixolydian: 'I7 ii7 iiiø7 IVmaj7 v7 vi7 ♭VIImaj7',
  aeolian: 'i7 iiø7 ♭IIImaj7 iv7 v7 ♭VImaj7 ♭VII7',
  locrian: 'iø7 ♭IImaj7 ♭iii7 iv7 ♭Vmaj7 ♭VI7 ♭vii7',
};

describe('§4.2 diatonic chords of every mode', () => {
  it.each(MODES.map((m) => [m]))('%s triads', (mode) => {
    const key = createKey('C', mode);
    const got = [0, 1, 2, 3, 4, 5, 6].map((d) => {
      const chord = triadOnDegree(key, d);
      return `${analyze(chord, key).roman}:${spellChord(chord, key).symbol}`;
    });
    expect(got.join(' ')).toBe(TRIADS[mode]);
  });

  it.each(MODES.map((m) => [m]))('%s sevenths', (mode) => {
    const key = createKey('C', mode);
    const sevenths = diatonicChords(key, ['maj7', '7', 'm7', 'm7b5']);
    expect(sevenths.map((c) => analyze(c, key).roman).join(' ')).toBe(SEVENTHS[mode]);
  });

  it('§4.3: diatonic ninths of C major fall out of the general rule', () => {
    const key = k('C major')!;
    const ninths = diatonicChords(key, ['maj9', '9', 'm9']).map((c) => spellChord(c, key).symbol);
    expect(ninths).toEqual(['Cmaj9', 'Dm9', 'Fmaj9', 'G9', 'Am9']);
  });
});

describe('§14.2 key suggestion', () => {
  it('T1: C – Am – F – G – C is C major', () => {
    expect(suggestKey(history('C Am F G C'))?.key).toMatchObject({ tonic: 0, mode: 'ionian' });
  });
  it('T2: Am – F – C – G – Am is A minor', () => {
    expect(suggestKey(history('Am F C G Am'))?.key).toMatchObject({ tonic: 9, mode: 'aeolian' });
  });
  it('T3: Am – Dm – E – Am is A minor, and E is not out of key', () => {
    const result = suggestKey(history('Am Dm E Am'));
    expect(result?.key).toMatchObject({ tonic: 9, mode: 'aeolian' });
    expect(result?.motherScores[0]).toBe(7);
    expect(analyze(parseChord('E'), result!.key).technique).toBe('harmonicMinor');
  });
  it('T4: D – C – G – D is D mixolydian', () => {
    expect(suggestKey(history('D C G D'))?.key).toMatchObject({ tonic: 2, mode: 'mixolydian' });
  });
  it('T5: Am7 – D7 vamp is A dorian (9 points against 6 for D)', () => {
    const result = suggestKey(history('Am7 D7 Am7 D7 Am7'));
    expect(result?.key).toMatchObject({ tonic: 9, mode: 'dorian' });
    expect(result?.centerScores[9]).toBe(9);
    expect(result?.centerScores[2]).toBe(6);
  });
  it('T6: Creep is G major (4 points against 0 for C major)', () => {
    const result = suggestKey(history('G B C Cm G'));
    expect(result?.key).toMatchObject({ tonic: 7, mode: 'ionian' });
    expect(result?.motherScores[7]).toBe(4);
    expect(result?.motherScores[0]).toBe(0);
  });
  it('T7: two chords are not enough', () => {
    expect(suggestKey(history('C G'))).toBeNull();
  });
});

describe('§14.3 degrees and techniques', () => {
  it('G1: Creep in G major', () => {
    const key = k('G major')!;
    const [g, b, c, cm] = chords('G B C Cm').map((ch) => analyze(ch, key));
    expect(g.roman).toBe('I');
    expect(b).toMatchObject({ roman: 'V/vi', technique: 'secondaryDominant' });
    expect(c.roman).toBe('IV');
    expect(cm).toMatchObject({ roman: 'iv', technique: 'modalInterchange' });
  });
  it('G2: borrowed ♭VI and ♭VII, mixolydian cadence', () => {
    const key = k('C major')!;
    const result = analyzeProgression(chords('C Ab Bb C'), key);
    expect(result.chords[1]).toMatchObject({ roman: '♭VI', technique: 'modalInterchange' });
    expect(result.chords[2]).toMatchObject({ roman: '♭VII', technique: 'modalInterchange' });
    expect(result.cadences).toContainEqual({ id: 'mixolydian', from: 2, to: 3 });
  });
  it('G3: E7 is V7/vi in C major', () => {
    expect(analyze(parseChord('E7'), k('C major')!).roman).toBe('V7/vi');
  });
  it('G4: Am – G – F – E is the Andalusian cadence', () => {
    const result = analyzeProgression(chords('Am G F E'), k('A minor')!);
    expect(result.chords.map((c) => c.roman)).toEqual(['i', '♭VII', '♭VI', 'V']);
    expect(result.cadences).toContainEqual({ id: 'andalusian', from: 0, to: 3 });
  });
  it('§7.5: secondary dominants of A minor', () => {
    const key = k('A minor')!;
    const romans = chords('A7 C7 D7 B7 G7').map((ch) => analyze(ch, key).roman);
    expect(romans).toEqual(['V7/iv', 'V7/♭VI', 'V7/♭VII', 'V7/V', '♭VII7']);
  });
  it('§6.1: harmonic functions', () => {
    expect(analyze(parseChord('E7'), k('A minor')!).function).toBe('dominant');
    expect(analyze(parseChord('Dm'), k('C major')!).function).toBe('predominant');
    expect(analyze(parseChord('Am'), k('C major')!).function).toBe('tonic');
  });
});

describe('§10 keyboard hints', () => {
  it('F is an avoid note over Cmaj7 in C major', () => {
    const hints = keyboardHints(parseChord('Cmaj7'), k('C major')!);
    expect(hints.chord).toEqual([0, 4, 7, 11]);
    expect(hints.avoid).toEqual([5]);
    expect(hints.tensions).toEqual([2, 9]);
  });
});
