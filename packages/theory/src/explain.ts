import { analyze } from './analyze';
import { spellChord, type Chord } from './chord';
import { tonicName, type Key, type Mode } from './key';
import { toDisplay } from './pitch';
import en from '../locales/en.json';
import es from '../locales/es.json';

/** A value to drop into a text template. The locale decides how each kind is written. */
export type TemplateValue =
  | number
  | { chord: string }
  | { note: string }
  | { notes: string[] }
  | { mode: Mode }
  | { keyMode: Mode }
  | { term: string }
  | { text: string };

export interface Explanation {
  /** Key into `locale.templates`. */
  key: string;
  vars: Record<string, TemplateValue>;
}

export interface Locale {
  lang: string;
  /** Names of the seven natural notes. */
  notes: Record<string, string>;
  modes: Record<string, string>;
  keyModes: Record<string, string>;
  terms: Record<string, string>;
  templates: Record<string, string>;
  chordTypes: Record<string, string>;
  intervals: Record<string, string>;
  labels: Record<string, string>;
}

/** The theory texts of spec §8, in both languages. Interface texts live in the app. */
export const locales: { es: Locale; en: Locale } = { es, en };

/** "G#" -> "Sol♯" (es) / "G♯" (en). Loose notes may use Latin names inside Spanish text (§1.4). */
export function formatNote(name: string, locale: Locale): string {
  return (locale.notes[name[0]] ?? name[0]) + toDisplay(name.slice(1));
}

/** "Bbm7b5" -> "B♭m7♭5". Chords are always written in English notation (§15.1). */
export const formatChord = (symbol: string): string => toDisplay(symbol);

function formatValue(value: TemplateValue, locale: Locale): string {
  if (typeof value === 'number') return String(value);
  if ('chord' in value) return formatChord(value.chord);
  if ('note' in value) return formatNote(value.note, locale);
  if ('notes' in value) return value.notes.map((note) => formatNote(note, locale)).join(', ');
  if ('mode' in value) return locale.modes[value.mode];
  if ('keyMode' in value) return locale.keyModes[value.keyMode];
  if ('term' in value) return locale.terms[value.term];
  return value.text;
}

export function renderExplanation(explanation: Explanation, locale: Locale): string {
  const template = locale.templates[explanation.key];
  if (template === undefined) throw new Error(`Missing template "${explanation.key}" in locale "${locale.lang}"`);
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in explanation.vars ? formatValue(explanation.vars[name], locale) : whole,
  );
}

/** Long chord name: "Do menor séptima" / "C minor seventh" (§1.4). */
export function longChordName(chord: Chord, locale: Locale, key?: Key): string {
  const root = formatNote(spellChord(chord, key).root, locale);
  return locale.chordTypes[chord.type].replace('{root}', root);
}

/** "La menor" / "A minor", "Re dórico" / "D Dorian". */
export function keyName(key: Key, locale: Locale): string {
  return `${formatNote(tonicName(key), locale)} ${locale.keyModes[key.mode]}`;
}

/** Spec §8.3: one line about the chord that is sounding. */
export function explainChord(chord: Chord, key: Key): Explanation {
  const analysis = analyze(chord, key);
  const symbol = (c: Chord) => ({ chord: spellChord({ root: c.root, type: c.type }, key).symbol });
  const vars: Record<string, TemplateValue> = {
    chord: { chord: spellChord(chord, key).symbol },
    roman: { text: analysis.roman },
    tonic: { note: tonicName(key) },
    keyMode: { keyMode: key.mode },
  };
  if (analysis.technique === 'modalInterchange') {
    return { key: 'detected.borrowed', vars: { ...vars, parallel: { keyMode: key.mode === 'ionian' ? 'aeolian' : 'ionian' } } };
  }
  if (analysis.technique === 'secondaryDominant') {
    return { key: 'detected.secondary', vars: { ...vars, target: symbol(analysis.target!) } };
  }
  if (analysis.function === 'dominant' && analysis.resolvesTo) {
    return { key: 'detected.dominant', vars: { ...vars, target: symbol(analysis.resolvesTo) } };
  }
  if (analysis.function) {
    return { key: 'detected.function', vars: { ...vars, function: { term: `function.${analysis.function}` } } };
  }
  return { key: analysis.technique === 'chromatic' ? 'detected.chromatic' : 'detected.plain', vars };
}
