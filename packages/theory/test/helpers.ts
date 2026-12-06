import { midiOf, parseChord, parseKey, type Chord, type Key } from '../src';

/** "C4 E4 G4" -> MIDI numbers. */
export const notes = (text: string): number[] => text.trim().split(/\s+/).map(midiOf);

/** "C major" -> Key; null/undefined -> no key. */
export const k = (text?: string | null): Key | undefined => (text ? parseKey(text) : undefined);

/** "C Am F G" -> chords. */
export const chords = (text: string): Chord[] => text.trim().split(/\s+/).map(parseChord);
