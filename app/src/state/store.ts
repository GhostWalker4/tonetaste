import { sameChord, triadOnDegree, type Chord, type Key } from '@tonetaste/theory';
import {
  type Arpeggio,
  type SavedArpeggio,
  CASSETTE_COLORS,
  DEFAULT_BPM,
  MAX_HISTORY,
  MAX_TAPE,
  type Cell,
  type Current,
  type HistoryEntry,
  type Origin,
  SECTION_IDS,
  type Persisted,
  type Section,
  type SectionId,
  type Song,
} from './types';

export interface AppState extends Persisted {
  current: Current | null;
  /** False until the saved state has been read from the browser. */
  loaded: boolean;
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function createSong(title: string, index: number, key: Key | null = null): Song {
  return {
    id: newId(),
    title,
    key,
    bpm: DEFAULT_BPM,
    color: CASSETTE_COLORS[index % CASSETTE_COLORS.length],
    sections: [],
    favorites: [],
    history: [],
  };
}

export function initialState(firstSongTitle: string): Persisted {
  return {
    version: 1,
    key: null,
    bpm: DEFAULT_BPM,
    tape: [],
    songs: [createSong(firstSongTitle, 0)],
    activeSong: 0,
    pedalEnabled: false,
    guidesSeen: [],
    section: 'intro',
  };
}

const PERSISTED_KEYS: (keyof Persisted)[] = [
  'version', 'key', 'bpm', 'tape', 'songs', 'activeSong', 'pedalEnabled', 'guidesSeen', 'section', 'arpeggios',
];

/** Two keys are the same when both are missing or they share tonic and mode. */
export const sameKey = (a: Key | null, b: Key | null): boolean =>
  a === b || (!!a && !!b && a.tonic === b.tonic && a.mode === b.mode);

/** Two arpeggios are the same when they play the same steps in the same octave. */
export const sameArpeggio = (a: Arpeggio, b: Arpeggio): boolean =>
  a.octave === b.octave &&
  a.pattern.length === b.pattern.length &&
  a.pattern.every((step, i) => step === b.pattern[i]) &&
  a.muted.every((muted, i) => muted === b.muted[i]);

/** «My arpeggios» saved in a key, oldest first. */
export const arpeggiosIn = (saved: SavedArpeggio[] | undefined, key: Key | null): SavedArpeggio[] =>
  (saved ?? []).filter((item) => sameKey(item.key, key));

const copyCell = (cell: Cell): Cell => ({ ...cell, chord: { ...cell.chord }, voicing: cell.voicing && [...cell.voicing] });

/** App state with its actions. Framework-free; React reads it through `useAppState`. */
export class AppStore {
  private state: AppState;
  private listeners = new Set<() => void>();

  /** `onChange` receives the part of the state worth saving, every time it changes. */
  constructor(
    initial: Persisted,
    private onChange: (persisted: Persisted) => void = () => {},
  ) {
    this.state = { ...initial, current: null, loaded: false };
  }

  getState = (): AppState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<AppState>) {
    const before = this.state;
    this.state = { ...before, ...patch };
    if (this.state.loaded && PERSISTED_KEYS.some((key) => before[key] !== this.state[key])) {
      this.onChange(this.persisted());
    }
    for (const listener of this.listeners) listener();
  }

  persisted(): Persisted {
    const { current: _current, loaded: _loaded, ...persisted } = this.state;
    return persisted;
  }

  /** Called once with what was saved on an earlier visit (or null on the first one). */
  hydrate(saved: Persisted | null) {
    const valid = saved && saved.version === 1 && Array.isArray(saved.songs) && saved.songs.length > 0;
    const key = valid ? saved.key : this.state.key;
    const current = this.state.current ?? (key ? { chord: triadOnDegree(key, 0), origin: 'wheel' as Origin } : null);
    this.set({ ...(valid ? saved : {}), current, loaded: true });
  }

  private get song(): Song {
    return this.state.songs[this.state.activeSong];
  }

  private updateSong(index: number, patch: Partial<Song>) {
    this.set({ songs: this.state.songs.map((song, i) => (i === index ? { ...song, ...patch } : song)) });
  }

  // --- Key, tempo, pedal ---------------------------------------------------------------

  setKey(key: Key | null) {
    // With a key and nothing sounding, start from home: the tonic chord.
    const current = key && (!this.state.current || this.state.current.origin !== 'played')
      ? { chord: triadOnDegree(key, 0), origin: 'wheel' as Origin }
      : this.state.current;
    this.set({ key, current });
  }

  setBpm(bpm: number) {
    this.set({ bpm: Math.max(40, Math.min(220, Math.round(bpm) || DEFAULT_BPM)) });
  }

  setPedalEnabled(pedalEnabled: boolean) {
    this.set({ pedalEnabled });
  }

  markGuideSeen(id: string) {
    if (!this.state.guidesSeen.includes(id)) this.set({ guidesSeen: [...this.state.guidesSeen, id] });
  }

  // --- Current chord -------------------------------------------------------------------

  setCurrent(current: Current | null) {
    this.set({ current });
  }

  // --- Tape ----------------------------------------------------------------------------

  /** Adds a chord to the tape. Returns false when the tape is full. */
  addToTape(chord: Chord, origin: Origin, voicing?: number[]): boolean {
    if (this.state.tape.length >= MAX_TAPE) return false;
    const cell: Cell = { chord: { ...chord }, origin, beats: 4, ...(voicing ? { voicing: [...voicing] } : {}) };
    this.set({ tape: [...this.state.tape, cell] });
    return true;
  }

  /** Puts a chord on the tape at `index` (a chord dragged onto a cell goes before it). */
  insertInTape(index: number, chord: Chord, origin: Origin, voicing?: number[]): boolean {
    if (this.state.tape.length >= MAX_TAPE) return false;
    const cell: Cell = { chord: { ...chord }, origin, beats: 4, ...(voicing ? { voicing: [...voicing] } : {}) };
    const tape = [...this.state.tape];
    tape.splice(Math.max(0, Math.min(index, tape.length)), 0, cell);
    this.set({ tape });
    return true;
  }

  removeFromTape(index: number) {
    this.set({ tape: this.state.tape.filter((_, i) => i !== index) });
  }

  clearTape() {
    this.set({ tape: [] });
  }

  /** Two cells of the tape trade places (dragging one onto the other). */
  swapInTape(a: number, b: number) {
    const tape = [...this.state.tape];
    if (a === b || !tape[a] || !tape[b]) return;
    [tape[a], tape[b]] = [tape[b], tape[a]];
    this.set({ tape });
  }

  /** Puts a saved section of a song back on the tape, to keep working on it. */
  loadSection(songIndex: number, sectionId: SectionId): boolean {
    const section = this.state.songs[songIndex]?.sections.find((item) => item.id === sectionId);
    if (!section || section.cells.length === 0) return false;
    this.set({ tape: section.cells.map(copyCell), activeSong: songIndex });
    return true;
  }

  /**
   * Moves to another part of the song: the tape shows what was saved there (empty if nothing yet).
   * What the tape held is kept in the part being left first, so no chord is ever lost by switching
   * parts (author's report of 2026-11-23: an unsaved intro vanished on the way to the verse).
   */
  openSection(songIndex: number, sectionId: SectionId) {
    this.keepTape();
    const section = this.state.songs[songIndex]?.sections.find((item) => item.id === sectionId);
    this.set({ tape: (section?.cells ?? []).map(copyCell), activeSong: songIndex, section: sectionId });
  }

  /** Writes the tape into its part of the active song when it differs from what is saved there. */
  private keepTape() {
    if (!this.hasUnsavedTape()) return;
    this.saveTape(this.state.activeSong, this.state.section ?? 'intro');
  }

  /** True when the tape holds something that is not saved in its part of the song. */
  hasUnsavedTape(): boolean {
    const { tape, section = 'intro' } = this.state;
    const saved = this.song.sections.find((item) => item.id === section)?.cells ?? [];
    const same = (a: Cell, b: Cell) =>
      sameChord(a.chord, b.chord) && a.chord.bass === b.chord.bass && a.beats === b.beats && (a.arp !== false) === (b.arp !== false);
    return tape.length > 0 && (tape.length !== saved.length || tape.some((cell, i) => !same(cell, saved[i])));
  }

  /** Saves the tape as a section of a song, replacing the section if it already exists. */
  saveTape(songIndex: number, sectionId: SectionId): boolean {
    const song = this.state.songs[songIndex];
    if (!song || this.state.tape.length === 0) return false;
    const cells = this.state.tape.map(copyCell);
    const exists = song.sections.some((section) => section.id === sectionId);
    const sections = exists
      ? song.sections.map((section) => (section.id === sectionId ? { ...section, cells } : section))
      : [...song.sections, { id: sectionId, cells }].sort((a, b) => SECTION_IDS.indexOf(a.id) - SECTION_IDS.indexOf(b.id));
    // The song takes the key and tempo it was written in.
    this.updateSong(songIndex, { sections, key: this.state.key, bpm: this.state.bpm });
    this.set({ activeSong: songIndex, section: sectionId });
    return true;
  }

  // --- Saved arpeggio -----------------------------------------------------------------

  private get openPart() {
    const id = this.state.section ?? 'intro';
    return this.song.sections.find((section) => section.id === id);
  }

  private updatePart(patch: (section: Section) => Section) {
    const id = this.state.section ?? 'intro';
    const sections = this.song.sections.map((section) => (section.id === id ? patch(section) : section));
    this.updateSong(this.state.activeSong, { sections });
  }

  /**
   * Keeps an arpeggio in the part being written, saving the tape there too. The first time, every lamp
   * of the tape starts on; saving a new pattern later keeps the lamps as they are. False when the tape
   * is empty: an arpeggio needs chords to walk over.
   */
  saveArpeggio(arpeggio: Arpeggio): boolean {
    if (this.state.tape.length === 0) return false;
    if (!this.openPart?.arpeggio) this.set({ tape: this.state.tape.map(({ arp: _arp, ...cell }) => copyCell(cell)) });
    this.saveTape(this.state.activeSong, this.state.section ?? 'intro');
    const copy = { pattern: [...arpeggio.pattern], muted: [...arpeggio.muted], octave: arpeggio.octave };
    this.updatePart((section) => ({ ...section, arpeggio: copy }));
    this.keepArpeggio(copy);
    return true;
  }

  /** Adds an arpeggio to «My arpeggios» of the key on screen, unless the same one is already there. */
  keepArpeggio(arpeggio: Arpeggio) {
    const key = this.state.key;
    const saved = this.state.arpeggios ?? [];
    if (arpeggiosIn(saved, key).some((item) => sameArpeggio(item, arpeggio))) return;
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const item: SavedArpeggio = { id, key: key && { ...key }, pattern: [...arpeggio.pattern], muted: [...arpeggio.muted], octave: arpeggio.octave };
    this.set({ arpeggios: [...saved, item] });
  }

  /** Takes an arpeggio out of «My arpeggios». The parts that use it keep their own copy. */
  forgetArpeggio(id: string) {
    const saved = this.state.arpeggios ?? [];
    if (!saved.some((item) => item.id === id)) return;
    this.set({ arpeggios: saved.filter((item) => item.id !== id) });
  }

  /** Takes the arpeggio away from the part being written; its chords stay. */
  clearArpeggio() {
    if (!this.openPart?.arpeggio) return;
    this.updatePart(({ arpeggio: _arpeggio, ...section }) => section);
  }

  /** Switches the lamp of a tape cell: whether the part's arpeggio sounds over that chord. */
  toggleCellArp(index: number) {
    const cell = this.state.tape[index];
    if (!cell) return;
    const tape = [...this.state.tape];
    tape[index] = { ...cell, arp: cell.arp === false };
    this.set({ tape });
  }

  // --- Favourites and history ----------------------------------------------------------

  addFavorite(chord: Chord, origin: Origin, voicing?: number[]): boolean {
    if (this.song.favorites.some((fav) => sameChord(fav.chord, chord) && fav.chord.bass === chord.bass)) return false;
    const cell: Cell = { chord: { ...chord }, origin, beats: 4, ...(voicing ? { voicing: [...voicing] } : {}) };
    this.updateSong(this.state.activeSong, { favorites: [...this.song.favorites, cell] });
    return true;
  }

  /** The star: a chord already among the favourites is taken out. Returns whether it is in now. */
  toggleFavorite(chord: Chord, origin: Origin, voicing?: number[]): boolean {
    const index = this.song.favorites.findIndex((fav) => sameChord(fav.chord, chord) && fav.chord.bass === chord.bass);
    if (index < 0) return this.addFavorite(chord, origin, voicing);
    this.removeFavorite(index);
    return false;
  }

  removeFavorite(index: number) {
    this.updateSong(this.state.activeSong, { favorites: this.song.favorites.filter((_, i) => i !== index) });
  }

  /** Adds a stable chord to the history (spec §3.6): skipped when it repeats the last one. */
  pushHistory(entry: HistoryEntry): boolean {
    const last = this.song.history[0];
    if (last && sameChord(last.chord, entry.chord) && last.chord.bass === entry.chord.bass) return false;
    this.updateSong(this.state.activeSong, { history: [entry, ...this.song.history].slice(0, MAX_HISTORY) });
    return true;
  }

  // --- Songs ---------------------------------------------------------------------------

  /** Moves to another cassette: what the tape held stays in the song it belonged to, and the tape shows the new one. */
  selectSong(index: number) {
    if (index < 0 || index >= this.state.songs.length || index === this.state.activeSong) return;
    this.keepTape();
    this.showSong(index);
  }

  /** A new cassette starts empty: no chords on the tape and every part blank (author, 2026-12-05). */
  newSong(title: string) {
    this.keepTape();
    const songs = [...this.state.songs, createSong(title, this.state.songs.length, this.state.key)];
    this.set({ songs });
    this.showSong(songs.length - 1);
  }

  renameSong(index: number, title: string) {
    const clean = title.trim();
    if (clean) this.updateSong(index, { title: clean });
  }

  /**
   * Deletes a cassette, and its chords leave the tape with it: they stayed there and went into the next
   * song (author, 2026-12-05). The last cassette cannot be deleted.
   */
  deleteSong(index: number): boolean {
    if (this.state.songs.length <= 1) return false;
    if (index !== this.state.activeSong) this.keepTape();
    const songs = this.state.songs.filter((_, i) => i !== index);
    this.set({ songs });
    this.showSong(Math.min(Math.max(0, index - 1), songs.length - 1));
    return true;
  }

  /** Puts a song back on the workbench: its key, its tempo and its first section on the tape. */
  openSong(index: number) {
    if (!this.state.songs[index]) return;
    this.keepTape();
    this.showSong(index);
  }

  /** Makes a song the active one, with its key, its tempo and its first part on the tape. */
  private showSong(index: number) {
    const song = this.state.songs[index];
    if (!song) return;
    const tape = (song.sections[0]?.cells ?? []).map(copyCell);
    this.set({
      activeSong: index,
      key: song.key,
      bpm: song.bpm,
      tape,
      section: song.sections[0]?.id ?? 'intro',
      current: tape[0] ? { chord: tape[0].chord, voicing: tape[0].voicing, origin: tape[0].origin } : null,
    });
  }
}
