import { parseChord, parseKey } from '@tonetaste/theory';
import { describe, expect, it } from 'vitest';
import { AppStore, arpeggiosIn, initialState } from './store';
import { MAX_HISTORY, MAX_TAPE, type Persisted } from './types';

function setup() {
  const saved: Persisted[] = [];
  const store = new AppStore(initialState('Canción 1'), (state) => saved.push(state));
  store.hydrate(null);
  return { store, saved };
}

describe('app store', () => {
  it('a new cassette starts with an empty tape, and the old one keeps its chords (author, 2026-12-05)', () => {
    const { store } = setup();
    store.addToTape(parseChord('C'), 'wheel');
    store.addToTape(parseChord('G'), 'wheel');
    store.newSong('Canción 2');
    expect(store.getState().tape).toEqual([]);
    expect(store.getState().songs[0].sections[0].cells).toHaveLength(2);
    expect(store.getState().songs[1].sections).toEqual([]);
  });

  it('deleting a cassette takes its chords off the tape', () => {
    const { store } = setup();
    store.newSong('Canción 2');
    store.addToTape(parseChord('Am'), 'wheel');
    expect(store.deleteSong(1)).toBe(true);
    expect(store.getState().tape).toEqual([]);
    expect(store.getState().songs.flatMap((song) => song.sections)).toEqual([]);
  });

  it('starts without a key, with one empty cassette', () => {
    const { store } = setup();
    const state = store.getState();
    expect(state.key).toBeNull();
    expect(state.bpm).toBe(120);
    expect(state.songs.map((s) => s.title)).toEqual(['Canción 1']);
  });

  it('choosing a key starts from the tonic chord', () => {
    const { store } = setup();
    store.setKey(parseKey('A minor'));
    expect(store.getState().current?.chord).toEqual(parseChord('Am'));
  });

  it('the tape holds 16 bars at most', () => {
    const { store } = setup();
    for (let i = 0; i < MAX_TAPE; i++) expect(store.addToTape(parseChord('C'), 'wheel')).toBe(true);
    expect(store.addToTape(parseChord('G'), 'wheel')).toBe(false);
    store.removeFromTape(0);
    expect(store.getState().tape).toHaveLength(MAX_TAPE - 1);
  });

  it('a played chord keeps its exact voicing on the tape (spec §11.4)', () => {
    const { store } = setup();
    store.addToTape(parseChord('C/E'), 'played', [52, 60, 67]);
    expect(store.getState().tape[0]).toMatchObject({ voicing: [52, 60, 67], origin: 'played', beats: 4 });
  });

  it('two cells of the tape trade places', () => {
    const { store } = setup();
    for (const symbol of ['Esus4', 'Esus2', 'A']) store.addToTape(parseChord(symbol), 'wheel');
    store.swapInTape(0, 2);
    expect(store.getState().tape.map((cell) => cell.chord.type)).toEqual(['maj', 'sus2', 'sus4']);
    store.swapInTape(0, 7); // nothing there: no change
    expect(store.getState().tape).toHaveLength(3);
  });

  it('a saved section goes back on the tape to keep working on it', () => {
    const { store } = setup();
    expect(store.loadSection(0, 'prechorus')).toBe(false); // nothing saved yet
    store.addToTape(parseChord('G'), 'wheel');
    store.addToTape(parseChord('D'), 'wheel');
    store.saveTape(0, 'prechorus');
    store.clearTape();
    expect(store.loadSection(0, 'prechorus')).toBe(true);
    expect(store.getState().tape.map((cell) => cell.chord.root)).toEqual([7, 2]);
    // The tape is a copy: changing it does not touch the saved section until it is saved again.
    store.removeFromTape(0);
    expect(store.getState().songs[0].sections[0].cells).toHaveLength(2);
  });

  it('saves the tape as a section, replacing it when saved again', () => {
    const { store } = setup();
    expect(store.saveTape(0, 'chorus')).toBe(false); // empty tape
    store.setKey(parseKey('G major'));
    store.setBpm(96);
    store.addToTape(parseChord('G'), 'wheel');
    store.addToTape(parseChord('D'), 'suggested');
    expect(store.saveTape(0, 'chorus')).toBe(true);
    store.addToTape(parseChord('Em'), 'suggested');
    store.saveTape(0, 'chorus');
    store.saveTape(0, 'verse');
    const song = store.getState().songs[0];
    // Parts are kept in song order, whatever order they were saved in.
    expect(song.sections.map((s) => [s.id, s.cells.length])).toEqual([['verse', 3], ['chorus', 3]]);
    expect(song.key).toEqual(parseKey('G major'));
    expect(song.bpm).toBe(96);
    // The saved section is a copy: changing the tape later does not touch it.
    store.removeFromTape(0);
    expect(store.getState().songs[0].sections[1].cells).toHaveLength(3);
  });

  it('moves between the parts of a song: each one brings its own tape', () => {
    const { store } = setup();
    store.addToTape(parseChord('G'), 'wheel');
    expect(store.hasUnsavedTape()).toBe(true);
    store.saveTape(0, 'verse');
    expect(store.hasUnsavedTape()).toBe(false);
    store.openSection(0, 'chorus');
    expect(store.getState().tape).toEqual([]); // nothing saved there yet
    expect(store.getState().section).toBe('chorus');
    store.openSection(0, 'verse');
    expect(store.getState().tape.map((cell) => cell.chord.root)).toEqual([7]);
  });

  it('never loses the tape when moving to another part, saved or not', () => {
    const { store } = setup();
    store.openSection(0, 'intro');
    store.addToTape(parseChord('C'), 'wheel');
    store.addToTape(parseChord('G'), 'wheel');
    store.openSection(0, 'verse'); // no «Save» pressed
    store.addToTape(parseChord('F'), 'wheel');
    store.openSection(0, 'intro');
    expect(store.getState().tape.map((cell) => cell.chord.root)).toEqual([0, 7]);
    store.addToTape(parseChord('Am'), 'wheel'); // an edit after it was kept
    store.openSection(0, 'verse');
    expect(store.getState().tape.map((cell) => cell.chord.root)).toEqual([5]);
    store.openSection(0, 'intro');
    expect(store.getState().tape.map((cell) => cell.chord.root)).toEqual([0, 7, 9]);
  });

  it('puts a dragged chord at the place it was dropped', () => {
    const { store } = setup();
    store.addToTape(parseChord('C'), 'wheel');
    store.addToTape(parseChord('G'), 'wheel');
    store.insertInTape(1, parseChord('Am'), 'suggested');
    expect(store.getState().tape.map((cell) => cell.chord.root)).toEqual([0, 9, 7]);
  });

  it('the star takes a favourite out again', () => {
    const { store } = setup();
    expect(store.toggleFavorite(parseChord('Fmaj7'), 'suggested')).toBe(true);
    expect(store.toggleFavorite(parseChord('Fmaj7'), 'suggested')).toBe(false);
    expect(store.getState().songs[0].favorites).toEqual([]);
  });

  it('history skips repeats and keeps the newest 500 (spec §12)', () => {
    const { store } = setup();
    const entry = (symbol: string, time: number) => ({ chord: parseChord(symbol), time, key: null });
    expect(store.pushHistory(entry('C', 1))).toBe(true);
    expect(store.pushHistory(entry('C', 2))).toBe(false);
    for (let i = 0; i < MAX_HISTORY + 20; i++) store.pushHistory(entry(i % 2 ? 'F' : 'G', 10 + i));
    const { history } = store.getState().songs[0];
    expect(history).toHaveLength(MAX_HISTORY);
    expect(history[0].time).toBe(10 + MAX_HISTORY + 19);
  });

  it('favourites are per song and never duplicated', () => {
    const { store } = setup();
    expect(store.addFavorite(parseChord('Fmaj7'), 'suggested')).toBe(true);
    expect(store.addFavorite(parseChord('Fmaj7'), 'wheel')).toBe(false);
    store.newSong('Canción 2');
    expect(store.getState().songs[1].favorites).toEqual([]);
    expect(store.getState().activeSong).toBe(1);
  });

  it('songs can be renamed, opened and deleted, but never the last one', () => {
    const { store } = setup();
    store.setKey(parseKey('C major'));
    store.addToTape(parseChord('C'), 'wheel');
    store.addToTape(parseChord('F'), 'wheel');
    store.saveTape(0, 'verse');
    store.newSong('Otra');
    store.renameSong(1, '  La del bajo ');
    store.renameSong(1, '   ');
    expect(store.getState().songs[1].title).toBe('La del bajo');

    store.clearTape();
    store.setKey(null);
    store.openSong(0);
    expect(store.getState().tape.map((c) => c.chord)).toEqual([parseChord('C'), parseChord('F')]);
    expect(store.getState().key).toEqual(parseKey('C major'));

    expect(store.deleteSong(1)).toBe(true);
    expect(store.deleteSong(0)).toBe(false);
    expect(store.getState().songs).toHaveLength(1);
  });

  it('everything worth keeping is handed to the saver, and comes back on the next visit', () => {
    const { store, saved } = setup();
    store.setKey(parseKey('D dorian'));
    store.addToTape(parseChord('Dm'), 'wheel');
    store.setCurrent({ chord: parseChord('G'), origin: 'wheel' }); // not persisted: no save
    const count = saved.length;
    expect(count).toBe(2);

    const next = new AppStore(initialState('x'));
    next.hydrate(JSON.parse(JSON.stringify(saved[count - 1])));
    expect(next.getState().key).toEqual(parseKey('D dorian'));
    expect(next.getState().tape).toHaveLength(1);
    expect(next.getState().loaded).toBe(true);
  });

  it('ignores saved data it does not understand', () => {
    const store = new AppStore(initialState('Canción 1'));
    store.hydrate({ version: 99 } as unknown as Persisted);
    expect(store.getState().songs).toHaveLength(1);
  });

  describe('saved arpeggios (author decision of 2026-11-23)', () => {
    const arp = { pattern: [0, 2, 1, 3, 0, 2, 1, 3], muted: [false, false, false, true, false, false, false, true], octave: 5 };
    const withChorus = () => {
      const { store, saved } = setup();
      store.openSection(0, 'chorus');
      for (const symbol of ['C', 'Am', 'F', 'G']) store.addToTape(parseChord(symbol), 'wheel');
      return { store, saved };
    };
    const chorus = (store: AppStore) => store.getState().songs[0].sections.find((s) => s.id === 'chorus');

    it('goes into «My arpeggios» of the key on screen, once, and only that key lists it', () => {
      const { store } = withChorus();
      store.setKey(parseKey('C'));
      store.saveArpeggio(arp);
      store.saveArpeggio(arp);
      const other = { ...arp, muted: arp.muted.map((_, i) => i === 0) };
      store.saveArpeggio(other);
      expect(arpeggiosIn(store.getState().arpeggios, parseKey('C')).map((item) => item.muted[0])).toEqual([false, true]);
      expect(arpeggiosIn(store.getState().arpeggios, parseKey('Bm'))).toEqual([]);
      const [first] = arpeggiosIn(store.getState().arpeggios, parseKey('C'));
      store.forgetArpeggio(first.id);
      expect(arpeggiosIn(store.getState().arpeggios, parseKey('C'))).toHaveLength(1);
      // The part keeps its own copy.
      expect(chorus(store)?.arpeggio).toEqual(other);
    });

    it('needs chords on the tape', () => {
      const { store } = setup();
      expect(store.saveArpeggio(arp)).toBe(false);
    });

    it('is kept in the part being written, with the tape, and every lamp on', () => {
      const { store } = withChorus();
      expect(store.saveArpeggio(arp)).toBe(true);
      expect(chorus(store)?.arpeggio).toEqual(arp);
      expect(chorus(store)?.cells).toHaveLength(4);
      expect(store.getState().tape.every((cell) => cell.arp !== false)).toBe(true);
      // A copy: changing the one on screen later does not touch the saved one.
      arp.muted[0] = true;
      expect(chorus(store)?.arpeggio?.muted[0]).toBe(false);
      arp.muted[0] = false;
    });

    it('each lamp says whether the arpeggio sounds over that chord, and is kept on switching parts', () => {
      const { store } = withChorus();
      store.saveArpeggio(arp);
      store.toggleCellArp(0);
      store.toggleCellArp(1);
      expect(store.getState().tape.map((cell) => cell.arp !== false)).toEqual([false, false, true, true]);
      expect(store.hasUnsavedTape()).toBe(true);
      store.openSection(0, 'verse');
      store.openSection(0, 'chorus');
      expect(store.getState().tape.map((cell) => cell.arp !== false)).toEqual([false, false, true, true]);
      expect(chorus(store)?.arpeggio).toEqual(arp);
      // A new pattern saved later keeps the lamps.
      store.saveArpeggio({ ...arp, octave: 3 });
      expect(store.getState().tape.map((cell) => cell.arp !== false)).toEqual([false, false, true, true]);
      expect(chorus(store)?.arpeggio?.octave).toBe(3);
    });

    it('saving the tape again keeps the arpeggio; it can be taken away', () => {
      const { store } = withChorus();
      store.saveArpeggio(arp);
      store.addToTape(parseChord('E'), 'wheel');
      store.saveTape(0, 'chorus');
      expect(chorus(store)?.arpeggio).toEqual(arp);
      store.clearArpeggio();
      expect(chorus(store)?.arpeggio).toBeUndefined();
      expect(chorus(store)?.cells).toHaveLength(5);
    });

    it('older saves without arpeggios still load, and the new ones come back on the next visit', () => {
      const { store, saved } = withChorus();
      store.saveArpeggio(arp);
      store.toggleCellArp(2);
      const next = new AppStore(initialState('x'));
      next.hydrate(JSON.parse(JSON.stringify(saved[saved.length - 1])));
      expect(chorus(next)?.arpeggio).toEqual(arp);
      expect(next.getState().tape[2].arp).toBe(false);
      const old = new AppStore(initialState('x'));
      old.hydrate({ ...initialState('y'), tape: [{ chord: parseChord('C'), origin: 'wheel', beats: 4 }] });
      expect(old.getState().tape[0].arp).toBeUndefined();
    });
  });
});
