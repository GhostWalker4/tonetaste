import { describe, expect, it } from 'vitest';
import { chordType, exportMidi, midiFileName, parseChord, voiceChord } from '../src';
import { chords, notes } from './helpers';

describe('§14.5 voicings', () => {
  it('V1: C4 E4 G4 → F keeps the common tone', () => {
    const v = voiceChord(parseChord('F'), notes('C4 E4 G4'));
    expect(v.upper).toEqual(notes('C4 F4 A4'));
    expect(v.bass).toBe(notes('F3')[0]);
  });
  it('V2: C4 E4 G4 → G', () => {
    const v = voiceChord(parseChord('G'), notes('C4 E4 G4'));
    expect(v.upper).toEqual(notes('B3 D4 G4'));
    expect(v.bass).toBe(notes('G3')[0]);
    expect(v.notes).toEqual(notes('G3 B3 D4 G4'));
  });
  it('without a previous chord the lowest voice sits closest to C4', () => {
    expect(voiceChord(parseChord('F')).upper).toEqual(notes('C4 F4 A4'));
  });
  it('slash chords put the slash note in the bass, below the upper voices', () => {
    const v = voiceChord(parseChord('C/E'), notes('C4 E4 G4'));
    expect(v.bass % 12).toBe(4);
    expect(v.bass).toBeLessThan(Math.min(...v.upper));
    expect(v.bass).toBeLessThanOrEqual(59);
  });
  it('every voicing starts at E3 or above, and only tensions go above E5 (up to A5)', () => {
    for (const symbol of ['Cmaj9', 'G13', 'Dm11', 'Bbm13', 'F#maj7(#11)', 'Abdim7', 'C', 'Am7']) {
      const v = voiceChord(parseChord(symbol), notes('C4 E4 G4'));
      expect(Math.min(...v.upper)).toBeGreaterThanOrEqual(52);
      expect(Math.max(...v.upper)).toBeLessThanOrEqual(81);
    }
    for (const symbol of ['C', 'Am7', 'Abdim7', 'Fsus4']) {
      expect(Math.max(...voiceChord(parseChord(symbol), notes('C4 E4 G4')).upper)).toBeLessThanOrEqual(76);
    }
  });

  // §11.1b (2026-11-17): chords with tensions are stacked like the textbook, never as a cluster.
  it('V3: C4 E4 G4 → Am9 is A3 · C4 E4 G4 B4, not a cluster with the ninth at the bottom', () => {
    expect(voiceChord(parseChord('Am9'), notes('C4 E4 G4')).notes).toEqual(notes('A3 C4 E4 G4 B4'));
  });
  it('V4: textbook stacks for ninth and extended chords', () => {
    expect(voiceChord(parseChord('Cmaj9')).notes).toEqual(notes('C3 E4 G4 B4 D5'));
    expect(voiceChord(parseChord('G13'), notes('C4 E4 G4')).upper).toEqual(notes('B3 F4 A4 E5'));
    expect(voiceChord(parseChord('Gadd9'), notes('C4 E4 G4')).upper).toEqual(notes('B3 D4 A4'));
  });
  // §11.1c–d (2026-11-17): four-note chords leave the root to the bass, like the right hand of the textbook.
  it('V5: seventh chords do not repeat the root above the bass', () => {
    expect(voiceChord(parseChord('Cmaj7'), notes('B3 D4 G4')).notes).toEqual(notes('C3 B3 E4 G4'));
    expect(voiceChord(parseChord('Dm7'), notes('B3 D4 G4')).notes).toEqual(notes('D3 C4 F4 A4'));
    expect(voiceChord(parseChord('Fmaj7'), notes('C4 E4 G4')).notes).toEqual(notes('F3 C4 E4 A4'));
    expect(voiceChord(parseChord('G7'), notes('C4 E4 G4')).notes).toEqual(notes('G3 B3 D4 F4'));
    expect(voiceChord(parseChord('Cmaj7/E'), notes('C4 E4 G4')).notes).toEqual(notes('E3 C4 G4 B4'));
  });
  it('four-note chords: root only in the bass, no semitone between upper voices, every required note', () => {
    const types = ['maj7', '7', 'm7', 'm7b5', 'dim7', 'mMaj7', '6', 'm6', '7sus4'];
    for (const root of ['C', 'F#', 'Bb', 'E', 'Ab']) {
      for (const suffix of types) {
        const chord = parseChord(root + suffix);
        for (const previous of [undefined, notes('C4 E4 G4'), notes('B3 D4 F#4'), notes('E4 G#4 B4 D5')]) {
          const v = voiceChord(chord, previous);
          const where = `${root + suffix}: ${v.notes}`;
          expect(v.upper.map((n) => n % 12), where).not.toContain(chord.root);
          v.upper.slice(1).forEach((note, i) => expect(note - v.upper[i], where).toBeGreaterThan(1));
          const pcs = new Set(v.notes.map((n) => n % 12));
          for (const tone of chordType(chord.type).tones.filter((t) => t.required)) {
            expect(pcs.has((chord.root + tone.semitones) % 12), `${where} lacks ${tone.interval}`).toBe(true);
          }
        }
      }
    }
  });
  it('tension chords keep every required note and never put two voices a semitone or a tone apart', () => {
    const types = ['add9', 'm(add9)', 'maj9', '9', 'm9', '6/9', '11', 'm11', 'maj7(#11)', '13', 'm13', 'maj13'];
    for (const root of ['C', 'F#', 'Bb', 'E', 'Ab']) {
      for (const suffix of types) {
        const chord = parseChord(root + suffix);
        for (const previous of [undefined, notes('C4 E4 G4'), notes('B3 D4 F#4'), notes('E4 G#4 B4 D5')]) {
          const v = voiceChord(chord, previous);
          const pcs = new Set(v.notes.map((n) => n % 12));
          for (const tone of chordType(chord.type).tones.filter((t) => t.required)) {
            expect(pcs.has((chord.root + tone.semitones) % 12), `${root + suffix} lacks ${tone.interval}`).toBe(true);
          }
          v.upper.slice(1).forEach((note, i) => expect(note - v.upper[i], `${root + suffix}: ${v.upper}`).toBeGreaterThan(2));
          expect(v.bass % 12).toBe(chord.root);
          expect(v.bass).toBeLessThan(v.upper[0]);
        }
      }
    }
  });
});

interface ParsedTrack {
  length: number;
  markers: { tick: number; text: string }[];
  names: string[];
  tempo?: number;
  timeSignature?: number[];
  noteOns: { tick: number; note: number; velocity: number; channel: number }[];
  noteOffs: { tick: number; note: number }[];
}

function parseMidi(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (from: number, len: number) => new TextDecoder().decode(bytes.subarray(from, from + len));
  expect(text(0, 4)).toBe('MThd');
  const format = view.getUint16(8);
  const trackCount = view.getUint16(10);
  const division = view.getUint16(12);
  const tracks: ParsedTrack[] = [];
  let pos = 14;
  for (let t = 0; t < trackCount; t++) {
    expect(text(pos, 4)).toBe('MTrk');
    const end = pos + 8 + view.getUint32(pos + 4);
    pos += 8;
    const track: ParsedTrack = { length: 0, markers: [], names: [], noteOns: [], noteOffs: [] };
    let tick = 0;
    while (pos < end) {
      let delta = 0;
      let byte: number;
      do {
        byte = bytes[pos++];
        delta = (delta << 7) | (byte & 0x7f);
      } while (byte & 0x80);
      tick += delta;
      const status = bytes[pos++];
      if (status === 0xff) {
        const type = bytes[pos++];
        const len = bytes[pos++];
        if (type === 0x06) track.markers.push({ tick, text: text(pos, len) });
        if (type === 0x03) track.names.push(text(pos, len));
        if (type === 0x51) track.tempo = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
        if (type === 0x58) track.timeSignature = [...bytes.subarray(pos, pos + len)];
        if (type === 0x2f) track.length = tick;
        pos += len;
      } else {
        const note = bytes[pos++];
        const velocity = bytes[pos++];
        if ((status & 0xf0) === 0x90) track.noteOns.push({ tick, note, velocity, channel: status & 0x0f });
        else track.noteOffs.push({ tick, note });
      }
    }
    tracks.push(track);
  }
  return { format, division, tracks };
}

describe('§14.5 MIDI export', () => {
  const cells = () => {
    let previous: number[] | undefined;
    return chords('C G Am F').map((chord, i) => {
      const v = voiceChord(chord, previous);
      previous = v.upper;
      return { notes: v.notes, beats: 4, label: ['C', 'G', 'Am', 'F'][i] };
    });
  };

  it('M1: C – G – Am – F at 120 BPM', () => {
    const file = parseMidi(exportMidi({ name: 'Mi Canción', cells: cells() }));
    expect(file.format).toBe(1);
    expect(file.division).toBe(480);
    expect(file.tracks).toHaveLength(2);

    const [meta, chordTrack] = file.tracks;
    expect(meta.tempo).toBe(500000); // 120 BPM
    expect(meta.timeSignature?.slice(0, 2)).toEqual([4, 2]); // 4/4
    expect(meta.names).toEqual(['Mi Canción']);
    expect(meta.markers).toEqual([
      { tick: 0, text: 'C' },
      { tick: 1920, text: 'G' },
      { tick: 3840, text: 'Am' },
      { tick: 5760, text: 'F' },
    ]);
    expect(chordTrack.length).toBe(7680);
    expect((chordTrack.length / file.division) * (meta.tempo! / 1e6)).toBe(8);

    expect(chordTrack.names).toEqual(['Chords']);
    expect(chordTrack.noteOns.every((n) => n.velocity === 90 && n.channel === 0)).toBe(true);
    expect([...new Set(chordTrack.noteOns.map((n) => n.tick))]).toEqual([0, 1920, 3840, 5760]);
    // Each cell ends one tick before the next one starts.
    expect([...new Set(chordTrack.noteOffs.map((n) => n.tick))]).toEqual([1919, 3839, 5759, 7679]);
    expect(chordTrack.noteOns).toHaveLength(chordTrack.noteOffs.length);
  });

  it('honours tempo, track name and cell length', () => {
    const file = parseMidi(
      exportMidi({ bpm: 90, trackName: 'Acordes', cells: [{ notes: [60, 64, 67], beats: 2, label: 'C' }] }),
    );
    expect(file.tracks[0].tempo).toBe(666667);
    expect(file.tracks[1].names).toEqual(['Acordes']);
    expect(file.tracks[1].length).toBe(960);
  });

  it('M3: a saved arpeggio goes in a second track of its own, on channel 2', () => {
    const file = parseMidi(
      exportMidi({
        cells: cells(),
        arpeggio: {
          trackName: 'Arpegio',
          notes: [
            { start: 0, beats: 0.5, note: 72 },
            { start: 0.5, beats: 0.5, note: 76 },
            { start: 12, beats: 0.5, note: 69 },
          ],
        },
      }),
    );
    expect(file.tracks).toHaveLength(3);
    const arp = file.tracks[2];
    expect(arp.names).toEqual(['Arpegio']);
    expect(arp.noteOns.map((n) => [n.tick, n.note, n.channel])).toEqual([
      [0, 72, 1],
      [240, 76, 1],
      [5760, 69, 1],
    ]);
    expect(arp.noteOffs.map((n) => n.tick)).toEqual([239, 479, 5999]);
    expect(arp.length).toBe(7680);
  });

  it('without an arpeggio (or with an empty one) the file keeps its two tracks', () => {
    expect(parseMidi(exportMidi({ cells: cells(), arpeggio: { trackName: 'Arp', notes: [] } })).tracks).toHaveLength(2);
  });

  it('M2: file name without accents or spaces', () => {
    expect(midiFileName('Mi Canción', 'Coro')).toBe('mi-cancion-coro.mid');
    expect(midiFileName('  ¡Año  Nuevo! ', 'Pre-coro 2')).toBe('ano-nuevo-pre-coro-2.mid');
  });
});
