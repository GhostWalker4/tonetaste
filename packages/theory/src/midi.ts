/** Standard MIDI File export (spec §13): type 1, 480 PPQ, 4/4. No dependencies. */

export const PPQ = 480;
const VELOCITY = 90;
const CHANNEL = 0; // "channel 1" for humans

export interface MidiCell {
  /** MIDI notes of the voicing. */
  notes: number[];
  /** Length in beats (quarter notes). One 4/4 bar = 4. */
  beats: number;
  /** Chord name written as a marker at the start of the cell: "Am". */
  label?: string;
}

export interface MidiExport {
  /** Project name, stored as the name of the metadata track. */
  name?: string;
  /** Defaults to 120 (§15.10). */
  bpm?: number;
  /** "Chords" / "Acordes". */
  trackName?: string;
  cells: MidiCell[];
  /** A second track with single notes over the chords (the saved arpeggio). Left out when it has none. */
  arpeggio?: { trackName: string; notes: MidiNote[] };
}

/** One note of a melodic track, placed in beats from the start of the file. */
export interface MidiNote {
  start: number;
  beats: number;
  note: number;
}

/** The arpeggio goes on "channel 2", so a DAW can give it its own instrument at once. */
const ARP_CHANNEL = 1;

interface Event {
  tick: number;
  /** Sorts events on the same tick: note-offs before everything else. */
  order: number;
  bytes: number[];
}

const text = (value: string) => [...new TextEncoder().encode(value)];
const uint = (value: number, bytes: number) =>
  Array.from({ length: bytes }, (_, i) => (value >>> (8 * (bytes - 1 - i))) & 0xff);

function variableLength(value: number): number[] {
  const bytes = [value & 0x7f];
  while ((value >>>= 7) > 0) bytes.unshift((value & 0x7f) | 0x80);
  return bytes;
}

const meta = (type: number, data: number[]) => [0xff, type, ...variableLength(data.length), ...data];

function track(events: Event[], length: number): number[] {
  const sorted = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const body: number[] = [];
  let now = 0;
  for (const event of sorted) {
    body.push(...variableLength(event.tick - now), ...event.bytes);
    now = event.tick;
  }
  body.push(...variableLength(length - now), ...meta(0x2f, []));
  return [...text('MTrk'), ...uint(body.length, 4), ...body];
}

export function exportMidi({ name, bpm = 120, trackName = 'Chords', cells, arpeggio }: MidiExport): Uint8Array {
  const conductor: Event[] = [
    { tick: 0, order: 1, bytes: meta(0x58, [4, 2, 24, 8]) },
    { tick: 0, order: 1, bytes: meta(0x51, uint(Math.round(60_000_000 / bpm), 3)) },
  ];
  if (name) conductor.unshift({ tick: 0, order: 1, bytes: meta(0x03, text(name)) });
  const chords: Event[] = [{ tick: 0, order: 1, bytes: meta(0x03, text(trackName)) }];

  let tick = 0;
  for (const cell of cells) {
    const length = Math.round(cell.beats * PPQ);
    if (cell.label) conductor.push({ tick, order: 2, bytes: meta(0x06, text(cell.label)) });
    for (const note of cell.notes) {
      chords.push({ tick, order: 2, bytes: [0x90 | CHANNEL, note, VELOCITY] });
      // One tick short, so consecutive cells never overlap in the DAW.
      chords.push({ tick: tick + length - 1, order: 0, bytes: [0x80 | CHANNEL, note, 0] });
    }
    tick += length;
  }

  const tracks = [track(conductor, tick), track(chords, tick)];
  if (arpeggio && arpeggio.notes.length > 0) {
    const events: Event[] = [{ tick: 0, order: 1, bytes: meta(0x03, text(arpeggio.trackName)) }];
    for (const { start, beats, note } of arpeggio.notes) {
      const on = Math.round(start * PPQ);
      events.push({ tick: on, order: 2, bytes: [0x90 | ARP_CHANNEL, note, VELOCITY] });
      events.push({ tick: on + Math.round(beats * PPQ) - 1, order: 0, bytes: [0x80 | ARP_CHANNEL, note, 0] });
    }
    tracks.push(track(events, tick));
  }

  const header = [...text('MThd'), ...uint(6, 4), ...uint(1, 2), ...uint(tracks.length, 2), ...uint(PPQ, 2)];
  return new Uint8Array([...header, ...tracks.flat()]);
}

const slug = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** `{project}-{section}.mid`, without accents or spaces: "mi-cancion-coro.mid". */
export function midiFileName(project: string, section?: string): string {
  return `${[project, section ?? ''].map(slug).filter(Boolean).join('-') || 'tonetaste'}.mid`;
}
