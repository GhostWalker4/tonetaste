import type { Chord, Key } from '@tonetaste/theory';

/** Where a chord came from (spec §12). A played chord keeps the exact voicing of the hands. */
export type Origin = 'played' | 'suggested' | 'wheel';

/** A chord on the tape or in a song section, with its length. */
export interface Cell {
  chord: Chord;
  /** MIDI notes, only when the chord was played. Otherwise the engine voices it. */
  voicing?: number[];
  origin: Origin;
  /** Length in beats; one 4/4 bar by default. */
  beats: number;
  /** The cell's lamp: false keeps the part's arpeggio quiet over this chord. Missing means on. */
  arp?: boolean;
}

/**
 * The arpeggio saved in a part of the song: eight eighth-note steps as positions in the chord (so it
 * follows any chord), the muted steps and its octave (author's decision of 2026-11-23).
 */
export interface Arpeggio {
  pattern: number[];
  muted: boolean[];
  octave: number;
}

/** An arpeggio kept in «My arpeggios», for the key it was saved in (author's decision, 2026-12-05). */
export interface SavedArpeggio extends Arpeggio {
  id: string;
  /** The key on screen when it was saved; null when no key was chosen. */
  key: Key | null;
}

/** The parts a song can have, in the order they usually come (the arrangement is made in the songs room). */
export const SECTION_IDS = ['intro', 'verse', 'prechorus', 'chorus', 'bridge', 'outro'] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export interface Section {
  id: SectionId;
  cells: Cell[];
  /** Missing in saves from before 2026-11-23 and in parts without an arpeggio. */
  arpeggio?: Arpeggio;
}

export interface HistoryEntry {
  chord: Chord;
  voicing?: number[];
  /** Epoch milliseconds. */
  time: number;
  key: Key | null;
}

/** A song is a cassette. */
export interface Song {
  id: string;
  title: string;
  key: Key | null;
  bpm: number;
  color: string;
  sections: Section[];
  favorites: Cell[];
  history: HistoryEntry[];
}

/** Everything that survives closing the browser. */
export interface Persisted {
  version: 1;
  key: Key | null;
  bpm: number;
  tape: Cell[];
  songs: Song[];
  activeSong: number;
  pedalEnabled: boolean;
  /** Screens whose hand-drawn guide was already shown. */
  guidesSeen: string[];
  /** The part of the song the tape is being written for (missing in saves from before 2026-11-19). */
  section?: SectionId;
  /** «My arpeggios», in the order they were saved (missing in saves from before 2026-12-05). */
  arpeggios?: SavedArpeggio[];
}

/** The chord shown under "You are playing". */
export interface Current {
  chord: Chord;
  voicing?: number[];
  /** Second reading of the same notes, as a symbol. */
  alternative?: string;
  origin: Origin;
}

export const MAX_TAPE = 16;
export const MAX_HISTORY = 500;
export const DEFAULT_BPM = 120;
export const CASSETTE_COLORS = ['#c8643a', '#3a7a5a', '#7a5aa8', '#b8902a', '#4a6aa0'];
