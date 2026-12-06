import { locales, parseChord, parseKey } from '@tonetaste/theory';
import { describe, expect, it } from 'vitest';
import en from '../i18n/en.json';
import es from '../i18n/es.json';
import { commentOn, donText } from './donTempo';

const chords = (text: string) => text.split(' ').map(parseChord);
const comment = (text: string, key: string | null) => commentOn(chords(text), key ? parseKey(key) : null, locales.es)?.text;

describe('what Don Tempo comments on', () => {
  it('greets the first chord, and C major in its own way', () => {
    expect(comment('G', 'G major')).toBe('don.first');
    expect(comment('C', 'C major')).toBe('don.firstC');
    expect(comment('Am', null)).toBe('don.first');
  });

  it('recognises I–V–vi–IV before anything else', () => {
    expect(comment('C G Am F', 'C major')).toBe('don.loop4');
    expect(comment('G D Em C', 'G major')).toBe('don.loop4');
  });

  it('names the cadences', () => {
    expect(comment('F G C', 'C major')).toBe('don.cadence.authentic');
    expect(comment('C G Am', 'C major')).toBe('don.cadence.deceptive');
    expect(comment('C F C', 'C major')).toBe('don.cadence.plagal');
  });

  it('explains chords from outside the key', () => {
    expect(commentOn(chords('C Fm'), parseKey('C major'), locales.es)).toEqual({ text: 'don.borrowed', vars: { chord: 'Fm', key: 'Do mayor' } });
    expect(commentOn(chords('C E7'), parseKey('C major'), locales.es)).toMatchObject({ text: 'don.secondary', vars: { chord: 'E7', target: 'Am' } });
  });

  it('stays quiet when there is nothing to say', () => {
    expect(comment('C Am', 'C major')).toBeUndefined();
    expect(comment('C Am', null)).toBeUndefined();
  });
});

describe('his lines', () => {
  const t = (key: keyof typeof es) => es[key];

  it('says the useful sentence first and the comment after it', () => {
    expect(donText(t, 'don.midi')).toBe(`${es['don.midi']} ${es['don.midi.joke']}`);
  });

  it('every comment hangs from a useful line, in both languages, within two lines of text', () => {
    for (const texts of [es, en] as Record<string, string>[]) {
      for (const key of Object.keys(texts).filter((item) => item.endsWith('.joke'))) {
        const useful = texts[key.slice(0, -5)];
        expect(useful, key).toBeTruthy();
        expect((useful + texts[key]).length, key).toBeLessThanOrEqual(200);
      }
    }
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
  });
});
