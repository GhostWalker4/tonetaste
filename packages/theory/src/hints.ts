import { chordPcs, type Chord } from './chord';
import { scaleOf, type Key } from './key';
import { mod12, type PitchClass } from './pitch';

export interface KeyboardHints {
  /** Notes of the chord. */
  chord: PitchClass[];
  /** Scale notes that sit well on top of the chord. */
  tensions: PitchClass[];
  /** "Handle with care": scale notes a semitone above a chord note. Dimmed, never forbidden. */
  avoid: PitchClass[];
}

/** What to light up on the on-screen keyboard over the current chord (spec §10). */
export function keyboardHints(chord: Chord, key: Key): KeyboardHints {
  const tones = chordPcs(chord);
  const others = scaleOf(key).pcs.filter((pc) => !tones.includes(pc));
  const clashes = (pc: PitchClass) => tones.includes(mod12(pc - 1));
  const sorted = (pcs: PitchClass[]) => [...pcs].sort((a, b) => a - b);
  return {
    chord: sorted(tones),
    tensions: sorted(others.filter((pc) => !clashes(pc))),
    avoid: sorted(others.filter(clashes)),
  };
}
