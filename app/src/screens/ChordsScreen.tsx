import {
  MODES,
  createKey,
  explainChord,
  formatChord,
  formatNote,
  guitarShapes,
  isInKey,
  keyName,
  keySignature,
  shapeLabel,
  spellChord,
  keyboardHints,
  longChordName,
  midiFileName,
  noteNameInKey,
  parseChord,
  predictChordCompletions,
  qualityOf,
  renderExplanation,
  romanNumeral,
  sameChord,
  scaleOf,
  suggestKey,
  suggestNext,
  topSuggestions,
  triadOnDegree,
  voiceChord,
  type Chord,
  type Explanation,
  type Key,
  type Mode,
  type ColorVariant,
  type Suggestion,
} from '@tonetaste/theory';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent as PointerMove } from 'react';
import { COMMENT_EVERY_MS, IDLE_MS, commentOn, donText } from '../app/donTempo';
import { live, store, useAppState, useLive } from '../app/session';
import { playNotes } from '../audio/piano';
import { getSettings, reducedMotion, showInstrument, shownInstrument } from '../app/settings';
import { ArpLibrary } from '../components/ArpLibrary';
import { Fretboard } from '../components/Fretboard';
import { Guide, type GuideNote } from '../components/Guide';
import { Help } from '../components/Help';
import { Piano } from '../components/Piano';
import { Stage } from '../components/Stage';
import { Staff } from '../components/Staff';
import { Wheel } from '../components/Wheel';
import { hasText, useI18n, type TextKey } from '../i18n';
import { MAX_OCTAVE, MIN_OCTAVE } from '../input/pcKeyboard';
import { ARP_STEPS, arpPool, cellHasArp, noteAt } from '../lib/arpeggio';
import { downloadMidi, octaveShift, playCells, symbolOf, voiceCells } from '../lib/music';
import { arpeggiosIn, sameArpeggio } from '../state/store';
import { SECTION_IDS, type Cell, type Origin, type SectionId } from '../state/types';

/** A die, drawn (no emoji): the «random» button. */
const Die = () => (
  <svg className="f-dado" viewBox="0 0 16 16" aria-hidden="true">
    <rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
    {[[5, 5], [11, 5], [8, 8], [5, 11], [11, 11]].map(([cx, cy]) => (
      <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="1.3" fill="currentColor" />
    ))}
  </svg>
);

/** A chord being dragged towards the tape, from the suggestions or the last chords. */
type Dragged = { chord: Chord; origin: Origin } | null;

const GUIDE: GuideNote[] = [
  { x: 33, y: 11, tilt: -3, arrow: 'M 33 13 C 31 12, 29 10, 28 8', title: 'guide.chords.1.t', text: 'guide.chords.1.s' },
  { x: 2, y: 47, tilt: -2, arrow: 'M 8 46 C 9 40, 9 34, 8 28', title: 'guide.chords.2.t', text: 'guide.chords.2.s' },
  { x: 44, y: 53, tilt: 2, arrow: 'M 44 56 C 41 56, 39 55, 36 53', title: 'guide.chords.3.t', text: 'guide.chords.3.s' },
  { x: 20, y: 60, tilt: -2, arrow: 'M 21 67 C 16 70, 10 72, 7 76', title: 'guide.chords.7.t', text: 'guide.chords.7.s' },
  { x: 76, y: 60, tilt: 3, arrow: 'M 85 59 C 86 52, 86 45, 85 38', title: 'guide.chords.4.t', text: 'guide.chords.4.s' },
  { x: 30, y: 70, tilt: -1, arrow: 'M 36 77 C 36 79, 35 81, 34 84', title: 'guide.chords.5.t', text: 'guide.chords.5.s' },
  { x: 58, y: 71, tilt: 2, arrow: 'M 62 79 C 63 82, 64 85, 65 88', title: 'guide.chords.6.t', text: 'guide.chords.6.s' },
];

const LEVELS = [
  { level: 1, tier: 'seguro' },
  { level: 2, tier: 'sabor' },
  { level: 3, tier: 'arriesgado' },
] as const;
const PER_LEVEL = 3;
/** The dot arrow opens a level up to this many chords. */
/** The last chords played or chosen, under the finder (mock-up E: two rows of five). */
const RECENT = 10;

/** What Don Tempo's box says: an interface text, or the explanation of a suggestion. */
type Tip = { text: TextKey; vars?: Record<string, string | number>; badge?: boolean } | { why: Explanation };

/** The arpeggio's own octave, chosen in the wedge apart from the chords' (author's request, 2026-11-23). */
const ARP_OCTAVES = [2, 6] as const;
/**
 * How a chord name sits on a tape cell. A slash chord's bass goes on its own line; a long name keeps its
 * root (and m) on the first line and puts the rest underneath, smaller: «Am» over «(add9)» (sketch of
 * 2026-12-05, approved). A 5-letter name only gets smaller type.
 */
const cellName = (name: string): { head: string; rest?: string; bass?: string; size: string } => {
  const [chord, ...bass] = name.split('/');
  const slash = bass.length > 0 ? bass.join('/') : undefined;
  const split = chord.length > 5 ? /^([A-G][#b♯♭]?(?:m(?!aj))?)(.+)$/.exec(chord) : null;
  if (split) return { head: split[1], rest: split[2], bass: slash, size: ' partido' };
  return { head: chord, bass: slash, size: chord.length > 5 ? ' larga' : chord.length === 5 ? ' media' : '' };
};

const sameKey = (a: Key | null, b: Key | null) => a?.tonic === b?.tonic && a?.mode === b?.mode;

/**
 * "Choose your chords", drawn with the author's images as in mock-up E (docs/diseno/notas-boceto-b.md):
 * what you are playing, the degrees and the circle of fifths, the chord finder, what can follow, the
 * instrument and the tape. `onOpenSongs` is the shortcut to the next station.
 */
export function ChordsScreen({ onOpenSongs }: { onOpenSongs?: () => void } = {}) {
  const { t, theory } = useI18n();
  const state = useAppState();
  const snapshot = useLive();
  const { key, current, tape, songs, activeSong } = state;
  const sectionId: SectionId = state.section ?? 'intro';
  const song = songs[activeSong];

  const [tip, setTip] = useState<Tip>({ text: key ? 'tip.start' : 'tip.noKey' });
  const [tipCount, setTipCount] = useState(0);
  /** A tip about what can be done here: a red badge until the player looks at it. */
  const [tipBadge, setTipBadge] = useState(false);
  const say = useCallback((next: Tip) => {
    setTip(next);
    setTipCount((count) => count + 1);
    setTipBadge('text' in next && next.badge === true);
  }, []);
  /** Don Tempo's pendulum swings for a moment each time he speaks. */
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    if (tipCount === 0) return;
    setTalking(true);
    const timer = setTimeout(() => setTalking(false), 2400);
    return () => clearTimeout(timer);
  }, [tipCount]);
  const tipsGiven = useRef(new Set<string>());
  const sayOnce = (text: TextKey) => {
    if (tipsGiven.current.has(text)) return;
    tipsGiven.current.add(text);
    say({ text, badge: true });
  };

  const [mode, setMode] = useState<Mode>(key?.mode ?? 'ionian');
  const [auditioned, setAuditioned] = useState<number[] | null>(null);
  const [hovered, setHovered] = useState<{ text: string; chord: Chord | null } | null>(null);
  const [playingIndex, setPlayingIndex] = useState(-1);
  const [guideOpen, setGuideOpen] = useState(false);
  const [dismissedKey, setDismissedKey] = useState<Key | null>(null);
  const stopPlayback = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (key) setMode(key.mode);
  }, [key]);
  useEffect(() => () => stopPlayback.current?.(), []);

  // The hand-drawn guide opens by itself the first time.
  useEffect(() => {
    if (!state.loaded || state.guidesSeen.includes('chords') || !getSettings().guides) return;
    const timer = setTimeout(() => {
      setGuideOpen(true);
      store.markGuideSeen('chords');
    }, 500);
    return () => clearTimeout(timer);
  }, [state.loaded, state.guidesSeen]);

  // --- The octave: where the app's chords sound (the computer keyboard moves with it) --------
  const shift = octaveShift(snapshot.octave);
  const shiftRef = useRef(shift);
  // A new octave is heard at once: what was auditioned in the old one gives way to the new register.
  useEffect(() => {
    if (shiftRef.current === shift) return;
    shiftRef.current = shift;
    setAuditioned(null);
  }, [shift]);
  const homeVoicing = (chord: Chord): number[] => voiceChord(chord).notes.map((n) => n + shift);

  // --- What is lit on the piano ---------------------------------------------------------
  const lit = useMemo(() => {
    if (!current) return [];
    if (current.origin === 'played' && current.voicing) return current.voicing;
    return auditioned ?? homeVoicing(current.chord);
  }, [current, auditioned, shift]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * A chord picked on its own (a suggestion, the wheel, a cell) always sounds in the home register, the
   * engine's voicing with no chord before it: leading from whatever sounded last made the register creep
   * up an octave and stay there (spec §11, author's decision of 2026-11-19). Voice leading stays for
   * the tape playing and for hearing a move.
   */
  const voiceFrom = (chord: Chord, voicing?: number[]): number[] => voicing ?? homeVoicing(chord);

  const select = (chord: Chord, origin: Origin, voicing?: number[]) => {
    const notes = voiceFrom(chord, voicing);
    playNotes(notes);
    setAuditioned(notes);
    store.setCurrent({ chord, origin, ...(voicing ? { voicing } : {}) });
  };

  // --- Don Tempo comments on what is played: rarely, and never on top of an explanation ------
  const trail = useRef<Chord[]>([]);
  const lastComment = useRef(0);
  const explained = useRef(false);
  const opened = useRef(false);
  const openedWith = useRef(current !== null);
  useEffect(() => {
    if (!current) return;
    const chords = trail.current;
    if (chords.length && sameChord(chords[chords.length - 1], current.chord)) return;
    chords.push(current.chord);
    if (chords.length > 32) chords.shift();
    // The chord that was already there when the screen opened is not news.
    if (!opened.current) {
      opened.current = true;
      if (current.origin !== 'played' && chords.length === 1 && openedWith.current) return;
    }
    if (explained.current || following.current) {
      explained.current = false;
      return;
    }
    const now = Date.now();
    if (lastComment.current && now - lastComment.current < COMMENT_EVERY_MS) return;
    const comment = commentOn(chords, key, theory);
    if (!comment) return;
    lastComment.current = now;
    say(comment);
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stuck for a while with a key chosen: he offers one concrete thing to try (rule 5).
  useEffect(() => {
    if (!key || !current) return;
    const timer = setTimeout(() => say({ text: 'don.idle' }), IDLE_MS);
    return () => clearTimeout(timer);
  }, [key, current, snapshot.notes.length, tape.length, say]);

  // --- The same chord on a guitar ---------------------------------------------------------
  const shapes = useMemo(() => (current ? guitarShapes(current.chord) : []), [current]);
  const [shapeIndex, setShapeIndex] = useState(0);
  useEffect(() => setShapeIndex(0), [shapes]);
  const shape = shapes[shapeIndex] ?? null;
  const strumTimers = useRef<number[]>([]);
  useEffect(() => () => strumTimers.current.forEach(clearTimeout), []);
  /** Strums the shape string by string, low to high. */
  const playShape = () => {
    if (!shape) return;
    strumTimers.current.forEach(clearTimeout);
    strumTimers.current = shape.notes.map((midi, index) => window.setTimeout(() => playNotes([midi], 1.8, 0.7), index * 38));
  };
  const signature = keySignature(key);

  // --- Arpeggio: eight eighth-note steps over the chord's notes. The pattern is kept as positions in
  // the chord, so it follows any chord; each step can be muted (docs/diseno/layout-acordes.md). ---
  const [arpPattern, setArpPattern] = useState<number[] | null>(null);
  const [arpOctave, setArpOctave] = useState(4);
  const [arpMuted, setArpMuted] = useState<boolean[]>(() => Array(ARP_STEPS).fill(false));
  const [arpStep, setArpStep] = useState(-1);
  const [arpNote, setArpNote] = useState<number | null>(null);
  /** off; waiting for the next bar of the tape; on, following the tape. */
  const [arpLive, setArpLive] = useState<'off' | 'waiting' | 'on'>('off');
  const arpTimers = useRef<number[]>([]);
  const arpRef = useRef({ pattern: arpPattern, muted: arpMuted, octave: arpOctave });
  arpRef.current = { pattern: arpPattern, muted: arpMuted, octave: arpOctave };
  useEffect(() => () => arpTimers.current.forEach(clearTimeout), []);

  // --- The arpeggio saved in this part (author's decision of 2026-11-23): opening the part brings back
  // its pattern, muted steps and octave; the lamps of the tape say over which chords it sounds. ---
  const savedArp = song.sections.find((section) => section.id === sectionId)?.arpeggio;
  useEffect(() => {
    if (!savedArp) return;
    setArpPattern([...savedArp.pattern]);
    setArpMuted([...savedArp.muted]);
    setArpOctave(savedArp.octave);
  }, [savedArp]);
  const arpIsSaved =
    !!savedArp &&
    !!arpPattern &&
    savedArp.octave === arpOctave &&
    savedArp.pattern.every((step, i) => step === arpPattern[i]) &&
    savedArp.muted.every((muted, i) => muted === arpMuted[i]);
  /** The tape and its saved arpeggio as they are now, for timers started on an earlier render. */
  const tapeNow = useRef({ tape, savedArp });
  tapeNow.current = { tape, savedArp };

  const randomPattern = (): number[] => {
    const pool = arpPool(lit.length ? lit : (tapeClock.current?.notes ?? []), arpOctave);
    const pattern = [0];
    while (pattern.length < ARP_STEPS) {
      const next = Math.floor(Math.random() * pool.length);
      // Never the same note name twice in a row, so the line always moves.
      if (pool.length < 3 || pool[next] % 12 !== pool[pattern[pattern.length - 1]] % 12) pattern.push(next);
    }
    return pattern;
  };
  const newPattern = (): number[] => {
    const pattern = randomPattern();
    setArpPattern(pattern);
    sayOnce('tip.arpMute');
    return pattern;
  };
  const stopArpeggio = () => {
    arpTimers.current.forEach(clearTimeout);
    arpTimers.current = [];
    setArpStep(-1);
    setArpNote(null);
    setArpLive('off');
  };
  /** One step: the note at that position of `voicing`, unless the step is muted. */
  const sound = (step: number, voicing: number[], eighth: number) => {
    const { pattern, muted, octave } = arpRef.current;
    if (!pattern || voicing.length === 0) return;
    setArpStep(step);
    if (muted[step]) return setArpNote(null);
    const midi = noteAt(pattern, step, voicing, octave);
    setArpNote(midi);
    playNotes([midi], (eighth / 1000) * 1.6, 0.72);
  };
  /** Once over the chord on screen, at the song's tempo. */
  const playArpeggioOnce = (pattern: number[]) => {
    stopArpeggio();
    arpRef.current = { ...arpRef.current, pattern };
    const eighth = 30000 / state.bpm;
    const voicing = [...lit];
    arpTimers.current = [
      ...Array.from({ length: ARP_STEPS }, (_, step) => window.setTimeout(() => sound(step, voicing, eighth), step * eighth)),
      window.setTimeout(() => {
        setArpStep(-1);
        setArpNote(null);
      }, ARP_STEPS * eighth),
    ];
  };

  // --- Chord finder: type a chord you like, and see the keys where your chords fit ----------
  const [query, setQuery] = useState('');
  const found = useMemo(() => {
    try {
      return query.trim() ? parseChord(query.trim()) : null;
    } catch {
      return null;
    }
  }, [query]);
  const predictions = useMemo(() => {
    if (found || !query.trim() || query.trim().length < 2) return [];
    return predictChordCompletions(query.trim());
  }, [query, found]);
  const fitChords = useMemo(() => {
    const all = [...tape.map((cell) => cell.chord), ...(current ? [current.chord] : [])];
    return all.filter((chord, index) => all.findIndex((other) => sameChord(other, chord)) === index);
  }, [tape, current]);
  const fitKeys = useMemo(() => {
    const first = fitChords[0];
    const keys = (['ionian', 'aeolian'] as const).flatMap((id) => Array.from({ length: 12 }, (_, pc) => createKey(pc, id)));
    return keys
      .filter((item) => fitChords.every((chord) => isInKey(chord, item)))
      .sort((a, b) => Number(b.tonic === first?.root) - Number(a.tonic === first?.root))
      .slice(0, 8);
  }, [fitChords]);

  // --- Tape: drag a cell onto another to swap them, and reopen a saved section ---------------
  const dragFrom = useRef(-1);
  const [dragOver, setDragOver] = useState(-1);
  const tapeRef = useRef<HTMLDivElement>(null);
  const swapCells = (from: number, to: number, focus = false) => {
    if (to < 0 || to >= tape.length || from === to) return;
    store.swapInTape(from, to);
    if (focus) requestAnimationFrame(() => tapeRef.current?.querySelectorAll<HTMLElement>('.ws-celda-acorde')[to]?.focus());
  };
  const dragged = useRef<Dragged>(null);
  const dragChord = (chord: Chord, origin: Origin, name: string) => (event: DragEvent) => {
    dragged.current = { chord, origin };
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData('text/plain', name);
  };
  const dragEnd = () => {
    dragged.current = null;
    setDragOver(-1);
  };
  /** A chord dropped on the tape: before the cell it fell on, or at the end. */
  const dropChord = (index: number) => {
    const item = dragged.current;
    dragged.current = null;
    setDragOver(-1);
    if (!item) return false;
    if (!store.insertInTape(index, item.chord, item.origin)) say({ text: 'don.tapeFull' });
    else say({ text: 'tip.dropped', vars: { chord: formatChord(symbolOf(item.chord, key)) } });
    return true;
  };
  // The mouse wheel moves the tape sideways (it only scrolled by dragging its bar).
  useEffect(() => {
    const element = tapeRef.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      element.scrollLeft += event.deltaY;
    };
    // The reels turn with the tape as it moves: one turn per reel circumference (≈ 250 px), set
    // straight on the window so scrolling never re-renders the screen.
    const turn = () => element.parentElement?.style.setProperty('--giro', `${(element.scrollLeft / 250) * -360}deg`);
    element.addEventListener('wheel', wheel, { passive: false });
    element.addEventListener('scroll', turn, { passive: true });
    return () => {
      element.removeEventListener('wheel', wheel);
      element.removeEventListener('scroll', turn);
    };
  }, []);

  // --- Suggestions ----------------------------------------------------------------------
  const suggestions = useMemo(() => (key && current ? suggestNext(current.chord, key) : []), [key, current]);
  const shown = useMemo(() => topSuggestions(suggestions, PER_LEVEL), [suggestions]);

  // --- The instrument under the screen: piano by default, guitar with the switch --------------
  // The sound follows the lever only when the settings say so; by default the piano keeps sounding
  // while the guitar neck is on screen (author, 2026-12-05).
  const [instrument, setInstrument] = useState(shownInstrument);
  const switchInstrument = () => {
    const next = instrument === 'piano' ? 'guitar' : 'piano';
    showInstrument(next);
    setInstrument(next);
  };

  /** A suggestion or one of its colours becomes the chord, and Don Tempo explains it. */
  const pickSuggestion = (suggestion: Suggestion | ColorVariant) => {
    select(suggestion.chord, 'suggested');
    explained.current = true; // the explanation is the lesson: no comment on top of it
    say({ why: suggestion.explanation });
  };

  const pickFromWheel = (chord: Chord, suggestion: Suggestion | undefined) => {
    if (suggestion) return pickSuggestion(suggestion);
    select(chord, 'wheel');
    const name = formatChord(symbolOf(chord, key));
    if (key) say({ text: isInKey(chord, key) ? 'tip.inKey' : 'tip.outOfKey', vars: { chord: name } });
  };

  // --- Hear a move: the current chord, then a candidate, without choosing it ---------------
  const [transition, setTransition] = useState<string | null>(null);

  /**
   * Plays the current chord, lifts the hands, then the candidate. The piano shows each in turn
   * and goes back to the current chord at the end, so nothing of the candidate stays behind.
   */
  const auditionTransition = (toChord: Chord, onDone?: () => void) => {
    if (!current) return select(toChord, 'suggested');
    strumTimers.current.forEach(clearTimeout);
    const notesA = voiceFrom(current.chord, current.voicing);
    const notesB = voiceChord(toChord, notesA.slice(1).map((n) => n - shift)).notes.map((n) => n + shift);
    setTransition(`${formatChord(symbolOf(current.chord, key))} → ${formatChord(symbolOf(toChord, key))}`);
    playNotes(notesA, 0.6, 0.75);
    setAuditioned(notesA);
    strumTimers.current = [
      window.setTimeout(() => {
        playNotes(notesB, 1.2, 0.8);
        setAuditioned(notesB);
      }, 700),
      window.setTimeout(() => {
        setAuditioned(notesA);
        setTransition(null);
        onDone?.();
      }, 2000),
    ];
  };

  // A new chord cancels a move that was still sounding, so it cannot bring the old chord back.
  useEffect(
    () => () => {
      strumTimers.current.forEach(clearTimeout);
      setTransition(null);
    },
    [current],
  );

  // --- Key ------------------------------------------------------------------------------
  const changeKey = (next: Key | null) => {
    store.setKey(next);
    setAuditioned(null);
    trail.current = [];
    say(next ? { text: `don.mode.${next.mode}`, vars: { key: keyName(next, theory) } } : { text: 'tip.noKey' });
  };

  const keySuggestion = useMemo(() => {
    const recent = song.history.slice(0, 16).reverse();
    const result = suggestKey(recent.map((entry) => ({ chord: entry.chord, time: entry.time })));
    if (!result || sameKey(result.key, key) || sameKey(result.key, dismissedKey)) return null;
    return result;
  }, [song.history, key, dismissedKey]);

  // --- Tape -----------------------------------------------------------------------------
  const addToTape = (chord: Chord, origin: Origin, voicing?: number[]) => {
    if (!store.addToTape(chord, origin, voicing)) say({ text: 'don.tapeFull' });
  };

  const [loop, setLoop] = useState(false);
  /** True while the chord on screen comes from the tape playing (no comments, no «last chords»). */
  const following = useRef(false);
  // The tape follows what sounds: from the third chord on, it slides so the chord playing stays in view.
  useEffect(() => {
    const element = tapeRef.current;
    if (!element) return;
    if (playingIndex < 0) {
      following.current = false;
      return;
    }
    const cells = element.querySelectorAll<HTMLElement>('.ws-celda');
    const cell = cells[playingIndex];
    if (!cell || !cells[0]) return;
    const step = cells[1] ? cells[1].offsetLeft - cells[0].offsetLeft : cell.offsetWidth;
    const left = playingIndex < 2 ? 0 : cell.offsetLeft - cells[0].offsetLeft - 2 * step;
    element.scrollTo({ left, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [playingIndex]);
  const loopRef = useRef(loop);
  loopRef.current = loop;
  /**
   * When the tape (or this lap of the loop) started, and what it plays when: the arpeggio asks for the
   * chord at the exact time of each step, so a step on a bar line never catches the chord before.
   */
  const tapeClock = useRef<{ start: number; notes: number[]; plan: { from: number; notes: number[] }[]; length: number } | null>(null);
  const tapeIndexAt = (time: number): number => {
    const clock = tapeClock.current;
    if (!clock) return -1;
    const t = (time - clock.start + 1) % clock.length;
    for (let i = clock.plan.length - 1; i >= 0; i--) if (clock.plan[i].from <= t) return i;
    return -1;
  };
  const tapeNotesAt = (time: number): number[] => tapeClock.current?.plan[tapeIndexAt(time)]?.notes ?? tapeClock.current?.notes ?? [];
  /** With a saved arpeggio, a cell whose lamp is off keeps it quiet. */
  const arpQuietAt = (time: number): boolean => {
    const { tape: cells, savedArp: saved } = tapeNow.current;
    return !!saved && !cellHasArp(cells[tapeIndexAt(time)]);
  };

  const toggleTape = () => {
    if (stopPlayback.current) {
      stopPlayback.current();
      return;
    }
    if (tape.length === 0) return say({ text: 'tip.tapeEmpty' });
    const beat = 60000 / state.bpm;
    const voicings = voiceCells(tape, shift);
    let from = 0;
    const plan = tape.map((cell, index) => {
      const part = { from, notes: voicings[index] };
      from += cell.beats * beat;
      return part;
    });
    stopPlayback.current = playCells(
      tape,
      state.bpm,
      (index, notes) => {
        setPlayingIndex(index);
        if (index < 0) {
          stopPlayback.current = null;
          tapeClock.current = null;
          stopArpeggio();
          return;
        }
        if (index === 0) tapeClock.current = { start: performance.now(), notes, plan, length: from };
        else if (tapeClock.current) tapeClock.current.notes = notes;
        // What sounds is what the screen shows: «you are playing», the degrees, the piano and the guitar
        // follow the tape chord by chord.
        const cell = tape[index];
        if (cell) {
          following.current = true;
          store.setCurrent({ chord: cell.chord, origin: cell.origin, ...(cell.voicing ? { voicing: cell.voicing } : {}) });
        }
        setAuditioned(notes);
      },
      () => loopRef.current,
      shift,
    );
    // A part with a saved arpeggio plays it from the first bar; the Arpegio button silences it.
    if (savedArp && arpPattern && tapeClock.current) {
      stopArpeggio();
      setArpLive('waiting');
      runBar(tapeClock.current.start);
    } else sayOnce('tip.arpTape');
  };

  /** Bars of 4/4 from the start of the tape: the arpeggio comes in at the next one, like a clip. */
  const nextBar = (now: number): number => {
    const clock = tapeClock.current;
    if (!clock) return now;
    const bar = 240000 / state.bpm;
    return clock.start + Math.max(0, Math.ceil((now - clock.start - 15) / bar)) * bar;
  };
  const runBar = (at: number) => {
    const eighth = 30000 / state.bpm;
    const wait = (time: number) => Math.max(0, time - performance.now());
    arpTimers.current = [
      ...Array.from({ length: ARP_STEPS }, (_, step) =>
        window.setTimeout(() => {
          setArpLive('on');
          if (!tapeClock.current) return;
          if (arpQuietAt(at + step * eighth)) {
            setArpStep(step);
            return setArpNote(null);
          }
          sound(step, tapeNotesAt(at + step * eighth), eighth);
        }, wait(at + step * eighth)),
      ),
      window.setTimeout(() => {
        if (tapeClock.current) runBar(nextBar(performance.now()));
      }, wait(at + ARP_STEPS * eighth - 10)),
    ];
  };
  const arpeggioButton = () => {
    setTipBadge(false);
    const pattern = arpPattern ?? newPattern();
    if (!stopPlayback.current) return playArpeggioOnce(pattern);
    if (arpLive !== 'off') return stopArpeggio();
    stopArpeggio();
    setArpLive('waiting');
    runBar(nextBar(performance.now()));
  };

  /** The arpeggio and random buttons: on the right of the neck with the guitar, in the header with the piano. */
  const arpButton = (
    <button
      type="button"
      className={`ws-btn f-cuero dos${arpLive === 'waiting' ? ' esperando' : ''}${arpLive === 'on' ? ' activo' : ''}`}
      disabled={!current && playingIndex < 0}
      aria-pressed={arpLive !== 'off'}
      title={t(arpLive === 'waiting' ? 'arp.waiting' : 'arp.hint')}
      onClick={arpeggioButton}
    >
      {t('fret.arpeggio')}
    </button>
  );
  const randomButton = (
    <button
      type="button"
      className="ws-btn f-cuero tres"
      disabled={!current && playingIndex < 0}
      title={t('arp.randomHint')}
      onClick={() => {
        const pattern = newPattern();
        if (arpLive === 'off') playArpeggioOnce(pattern);
      }}
    >
      <Die />
      {t('arp.random')}
    </button>
  );

  const sectionName = t(`section.${sectionId}` as TextKey);

  /** Keeps the arpeggio on screen in this part, or takes away the one saved there when it is unchanged. */
  const saveArpeggio = () => {
    setTipBadge(false);
    if (arpIsSaved) {
      store.clearArpeggio();
      return say({ text: 'don.arpCleared', vars: { section: sectionName } });
    }
    if (!arpPattern) return;
    if (!store.saveArpeggio({ pattern: arpPattern, muted: arpMuted, octave: arpOctave })) return say({ text: 'tip.arpNeedsTape' });
    say({ text: 'don.arpSaved', vars: { section: sectionName } });
  };
  const saveArpButton = (extra = '') => (
    <button
      type="button"
      className={`ws-btn f-cuero uno f-guardar-arp${extra}`}
      disabled={!arpPattern}
      title={t(arpIsSaved ? 'arp.clearHint' : 'arp.saveHint', { section: sectionName })}
      onClick={saveArpeggio}
    >
      {t(arpIsSaved ? 'arp.clear' : 'arp.save')}
    </button>
  );

  const exportTape = () => {
    if (tape.length === 0) return say({ text: 'tip.tapeEmpty' });
    downloadMidi({
      parts: [{ cells: tape, arpeggio: savedArp }],
      key,
      bpm: state.bpm,
      projectName: song.title,
      trackName: theory.lang === 'es' ? 'Acordes' : 'Chords',
      arpTrackName: theory.lang === 'es' ? 'Arpegio' : 'Arpeggio',
      fileName: midiFileName(song.title, sectionName),
      shift,
    });
    say({ text: 'don.midi' });
  };

  const saveTape = () => {
    if (!store.saveTape(activeSong, sectionId)) return say({ text: 'tip.tapeEmpty' });
    say({ text: 'don.saved', vars: { song: song.title, section: sectionName } });
  };

  /** Another part of the song: its saved chords come to the tape; the part left keeps what the tape held. */
  const openPart = (id: SectionId) => {
    if (id === sectionId) return;
    const next = t(`section.${id}` as TextKey);
    stopPlayback.current?.();
    store.openSection(activeSong, id);
    const saved = song.sections.some((section) => section.id === id && section.cells.length > 0);
    say(saved ? { text: 'tip.sectionOpened', vars: { section: next, song: song.title } } : { text: 'tip.sectionEmpty', vars: { section: next } });
  };

  const playCell = (cell: Cell) => select(cell.chord, cell.origin, cell.voicing);

  // --- "You are playing" ----------------------------------------------------------------
  const { detection } = snapshot;
  const note = (name: string) => formatNote(name, theory);
  let headline: string;
  let headlineClass = 'ws-acorde';
  let detail: string | null = null;
  let also: string | null = null;

  if (snapshot.notes.length > 0 && detection.kind === 'note') {
    headline = note(detection.name);
  } else if (snapshot.notes.length > 0 && detection.kind === 'interval') {
    headline = detection.notes.map(note).join('–');
    detail = theory.intervals[detection.interval];
  } else if (snapshot.notes.length > 0 && (detection.kind === 'unrecognized' || detection.kind === 'tooMany')) {
    headline = theory.labels[detection.kind === 'tooMany' ? 'tooManyNotes' : 'unrecognized'];
    headlineClass += ' mensaje';
    const names = [...new Set(snapshot.notes.map((n) => note(noteNameInKey(n, key ?? undefined))))];
    detail = t('playing.notes', { notes: names.join(' · ') });
  } else if (current) {
    const symbol = symbolOf(current.chord, key);
    headline = formatChord(symbol);
    if (symbol.length > 6) headlineClass += ' largo';
    detail = key ? renderExplanation(explainChord(current.chord, key), theory) : longChordName(current.chord, theory);
    also = current.alternative ? t('playing.also', { chord: formatChord(current.alternative) }) : null;
  } else {
    headline = '—';
  }

  /** The last different chords, played or chosen, newest first; it starts from the song's history. */
  const [recent, setRecent] = useState<Chord[]>(() => {
    const chords: Chord[] = [];
    for (const entry of song.history) if (chords.length < RECENT && !chords.some((c) => sameChord(c, entry.chord))) chords.push(entry.chord);
    return chords;
  });
  useEffect(() => {
    if (!current || following.current) return;
    setRecent((old) => [current.chord, ...old.filter((chord) => !sameChord(chord, current.chord))].slice(0, RECENT));
  }, [current]);

  const hints = useMemo(() => (key && current ? keyboardHints(current.chord, key) : null), [key, current]);

  /** The tones of the current chord, each with its interval from the root. */
  const chordTonesList = current
    ? spellChord(current.chord, key ?? undefined).tones.map((tone) => {
        const label = `interval.${tone.interval}`;
        return { name: note(tone.name), intervalLabel: hasText(label) ? t(label) : tone.interval };
      })
    : [];

  /** The seven triads of the key, from the engine, so every mode gets its own. */
  const diatonicDegrees = key
    ? Array.from({ length: 7 }, (_, degree) => {
        const chord = triadOnDegree(key, degree);
        return { roman: romanNumeral(chord, key), chord, symbol: symbolOf(chord, key) };
      })
    : [];
  const tonicNames = Array.from({ length: 12 }, (_, pc) => scaleOf(createKey(pc, mode)).names[0]);
  // A new chord re-draws the suggestions: what the pointer was over is gone, and Don Tempo answers the pick.
  // (The list is re-drawn under a pointer that did not move: that is not hovering a new suggestion,
  // so explanations wait until the pointer moves again.)
  const quietHover = useRef(false);
  useEffect(() => {
    setHovered(null);
    quietHover.current = true;
  }, [current]);
  const hover = (value: { text: string; chord: Chord | null }) => {
    if (!quietHover.current) setHovered(value);
  };
  const hoverMove = (event: PointerMove, value: { text: string; chord: Chord | null }) => {
    if (!quietHover.current || (!event.movementX && !event.movementY)) return;
    quietHover.current = false;
    setHovered(value);
  };
  const isFavorite =
    !!current && song.favorites.some((fav) => sameChord(fav.chord, current.chord) && fav.chord.bass === current.chord.bass);
  const tipText = 'why' in tip ? renderExplanation(tip.why, theory) : donText(t, tip.text, tip.vars);
  const tempoLine = hovered?.text ?? (transition ? `${t('sug.hearing')} ${transition}` : tipText);
  const tempoText = useRef<HTMLSpanElement>(null);
  // A long line shrinks its letters until it fits the paper, never under 11 px (sketch
  // docs/diseno/bocetos-don-tempo, 2026-12-05): before, its end was lost under the folded corner.
  useLayoutEffect(() => {
    const span = tempoText.current;
    if (!span) return;
    span.style.fontSize = '';
    let size = parseFloat(getComputedStyle(span).fontSize);
    while (span.scrollHeight > span.clientHeight + 1 && size > 11) {
      size -= 0.5;
      span.style.fontSize = `${size}px`;
    }
  }, [tempoLine]);
  const { midi } = snapshot;
  /** The letters of the computer keyboard only matter while no MIDI keyboard is connected. */
  const pcOctave = midi.status === 'ready' && midi.devices.length > 0 ? null : snapshot.octave;

  /** A number in a visor like the tempo's, with ‹ › to move it an octave. */
  const visor = (id: 'octave' | 'arpOctave', value: number, [min, max]: readonly [number, number], move: (delta: number) => void) => (
    <div className="f-oct" role="group" aria-label={t(`bar.${id}Label` as TextKey, { octave: value })}>
      <button type="button" className="f-cuadro" disabled={value <= min} aria-label={t(`bar.${id}Down` as TextKey)} title={t(`bar.${id}Down` as TextKey)} onClick={() => move(-1)}>
        ‹
      </button>
      <span className="f-oct-visor">
        <span className="f-visor-etq">{t(`bar.${id}` as TextKey)}</span>
        <b role="status">{value}</b>
      </span>
      <button type="button" className="f-cuadro" disabled={value >= max} aria-label={t(`bar.${id}Up` as TextKey)} title={t(`bar.${id}Up` as TextKey)} onClick={() => move(1)}>
        ›
      </button>
    </div>
  );

  return (
    <div className="ws ws-acordes foto">
      <Stage>
        {/* 1 · The screwed wedge: key, mode, tempo, pedal · shortcut to the songs, guide, VU meter */}
        <div className="ws-barra f-cuna">
          <label className="ws-campo f-campo-tono">
            <span className="f-etiqueta">{t('bar.key')}</span>
            <span className="f-desplegable">
              <select
                value={key ? key.tonic : ''}
                onChange={(event) => changeKey(event.target.value === '' ? null : createKey(Number(event.target.value), mode))}
              >
                <option value="">{t('bar.noKey')}</option>
                {tonicNames.map((name, pc) => (
                  <option key={pc} value={pc}>
                    {formatChord(name)}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="ws-campo">
            <span className="solo-lectores">{t('bar.mode')}</span>
            <span className="f-desplegable f-laton">
              <select
                value={mode}
                onChange={(event) => {
                  const next = event.target.value as Mode;
                  setMode(next);
                  if (key) changeKey(createKey(key.tonic, next));
                }}
              >
                {MODES.map((id) => (
                  <option key={id} value={id}>
                    {theory.keyModes[id]}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="ws-campo f-tempo-visor">
            <span className="f-visor-etq">{t('bar.tempo')}</span>
            <input
              key={state.bpm}
              type="number"
              min={40}
              max={220}
              defaultValue={state.bpm}
              onBlur={(event) => store.setBpm(Number(event.target.value))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
            />
            <span className="solo-lectores">{t('bar.bpm')}</span>
          </label>
          {/* Tempo, octave and the arpeggio's octave side by side; the «Pedal» switch is gone: it only changed
              chord naming with a physical pedal plugged in (author's decision, 2026-11-23) */}
          {visor('octave', snapshot.octave, [MIN_OCTAVE, MAX_OCTAVE], (delta) => live.shiftOctave(delta))}
          {visor('arpOctave', arpOctave, ARP_OCTAVES, (delta) =>
            setArpOctave((old) => Math.min(ARP_OCTAVES[1], Math.max(ARP_OCTAVES[0], old + delta))),
          )}
          <ArpLibrary
            items={arpeggiosIn(state.arpeggios, key)}
            keyLabel={key ? keyName(key, theory) : null}
            onScreen={arpPattern ? { pattern: arpPattern, muted: arpMuted, octave: arpOctave } : null}
            usedIn={(item) =>
              song.sections.filter((section) => section.arpeggio && sameArpeggio(section.arpeggio, item)).map((section) => t(`section.${section.id}` as TextKey))
            }
            onPick={(item) => {
              setArpPattern([...item.pattern]);
              setArpMuted([...item.muted]);
              setArpOctave(item.octave);
            }}
            onForget={(item) => store.forgetArpeggio(item.id)}
          />

          <div className="f-cuna-centro">
            {keySuggestion ? (
              <div className="ws-sugerir-tono" role="status">
                <span>
                  {keySuggestion.alternatives.length > 0
                    ? t('keySuggest.two', {
                        key: keyName(keySuggestion.key, theory),
                        other: keyName(keySuggestion.alternatives[0], theory),
                      })
                    : t('keySuggest.one', { key: keyName(keySuggestion.key, theory) })}
                </span>
                <button type="button" className="ws-btn mini principal f-boton3" onClick={() => changeKey(keySuggestion.key)}>
                  {t('keySuggest.yes')}
                </button>
                <button type="button" className="ws-btn mini f-boton3" onClick={() => setDismissedKey(keySuggestion.key)}>
                  {t('keySuggest.no')}
                </button>
              </div>
            ) : null}
          </div>

          {onOpenSongs && (
            <button type="button" className="f-icono-btn" title={t('bar.songs')} aria-label={t('bar.songs')} onClick={onOpenSongs}>
              <i className="f-icono canciones" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="ws-guia-btn f-icono-btn"
            title={t('bar.guide')}
            aria-label={t('bar.guide')}
            onClick={() => setGuideOpen(true)}
          >
            <i className="f-icono guia" aria-hidden="true" />
          </button>
        </div>

        {/* 2 · left (wood): what you play, its notes, the actions, the key signature and Don Tempo */}
        <aside className="ws-col ws-actual f-marco f-nogal-alto">
          <div className="f-actual-cab">
            <h2 className="ws-etq">{t('playing.label')}</h2>
            <button
              type="button"
              className={`f-estrella${isFavorite ? ' on' : ''}`}
              aria-pressed={isFavorite}
              disabled={!current}
              title={t('actions.favorite')}
              aria-label={t('actions.favorite')}
              onClick={() => {
                if (!current) return;
                const added = store.toggleFavorite(current.chord, current.origin, current.voicing);
                say({
                  text: added ? 'don.favorite' : 'tip.favoriteOff',
                  vars: { chord: formatChord(symbolOf(current.chord, key)), song: song.title },
                });
              }}
            />
          </div>
          <div aria-live="polite" className="f-actual-texto">
            <p key={headline} className={`${headlineClass} pop`} data-testid="chord">
              {headline}
            </p>
            <p className="ws-grado">{detail}</p>
            <p className="ws-tambien">{also}</p>
          </div>
          <div className="ws-formula-notas" aria-label={t('playing.tones')}>
            {chordTonesList.map((tone, idx) => (
              <span key={idx} className="ws-tono-pill">
                <b>{tone.name}</b>
                <small>{tone.intervalLabel}</small>
              </span>
            ))}
          </div>
          <div className="ws-acciones">
            <button
              type="button"
              className="ws-btn principal f-boton1"
              disabled={!current}
              onClick={() => current && addToTape(current.chord, current.origin, current.voicing)}
            >
              {t('actions.add')}
            </button>
            <button
              type="button"
              className="ws-btn f-boton2"
              disabled={!current}
              onClick={() => current && select(current.chord, current.origin, current.voicing)}
            >
              {t('actions.listen')}
            </button>
          </div>
          <i className="f-varilla" aria-hidden="true" />
          <div className="ws-armadura">
            <h2 className="solo-lectores">{t('staff.title')}</h2>
            <Staff musicalKey={key} chord={current?.chord ?? null} notes={lit} />
            <p className="ws-panel-texto">
              {!key
                ? t('staff.noKey')
                : signature.accidental
                  ? t(signature.accidental === '#' ? 'staff.sharps' : 'staff.flats', {
                      key: keyName(key, theory),
                      count: signature.letters.length,
                      notes: signature.letters.map((letter) => formatNote(letter + signature.accidental, theory)).join(' '),
                    })
                  : t('staff.none', { key: keyName(key, theory) })}
            </p>
          </div>
          <div className="f-tempo-zona">
          <div
            key={tipCount}
            className={`ws-tempo${tipCount > 0 ? ' nuevo' : ''}${talking ? ' habla' : ''}`}
            role="status"
            tabIndex={tipBadge ? 0 : undefined}
            onMouseEnter={() => setTipBadge(false)}
            onFocus={() => setTipBadge(false)}
            onClick={() => setTipBadge(false)}
          >
            <i className="f-pendulo" aria-hidden="true" />
            <b className="f-tempo-nombre">
              {t('tempo.says')}
              {tipBadge && <span className="ws-badge" aria-label={t('tempo.badge')} />}
            </b>
            <span ref={tempoText}>{tempoLine}</span>
          </div>
          </div>
        </aside>

        {/* 2 · centre (screwed metal): degrees and wheel · the chord finder and the last chords */}
        <section className="ws-centro f-marco f-metal">
          <div className="f-centro-izq">
            <div className="ws-grados-barra f-marco f-grados" aria-label={t('degrees.label')}>
              <span className="ws-grados-etq">{t('degrees.title')}</span>
              <div className="ws-grados-lista">
                {diatonicDegrees.map((item) => (
                  <button
                    key={item.roman}
                    type="button"
                    className={`ws-grado-btn${current && current.chord.root === item.chord.root && qualityOf(current.chord) === qualityOf(item.chord) ? ' actual' : ''}`}
                    onClick={() => select(item.chord, 'wheel')}
                    title={`${item.roman} · ${formatChord(item.symbol)}`}
                  >
                    <b>{item.roman}</b>
                    <small>{formatChord(item.symbol)}</small>
                  </button>
                ))}
                {!key && <span className="ws-vacio">{t('tip.noKey')}</span>}
              </div>
            </div>
            <div className="ws-rueda-zona">
              <Wheel
                musicalKey={key}
                current={current?.chord ?? null}
                suggestions={shown}
                focus={hovered?.chord ?? null}
                onPick={pickFromWheel}
                onHover={(text) => setHovered(text ? { text, chord: null } : null)}
              />
            </div>
          </div>
          <i className="f-varilla-v" aria-hidden="true" />
          <div className="f-centro-der">
            <form
              className="ws-buscador f-marco f-buscador"
              onSubmit={(event) => {
                event.preventDefault();
                if (!found) return;
                select(found, 'wheel');
                say({ text: 'don.found', vars: { chord: formatChord(symbolOf(found, key)) } });
              }}
            >
              <h2 className="f-placa-titulo">{t('find.title')}</h2>
              <div className="f-buscar-fila">
                <input
                  className="ws-buscar"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t('find.placeholder')}
                  aria-label={t('find.label')}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoComplete="off"
                />
                <button type="submit" className="ws-btn mini principal f-usar" disabled={!found}>
                  {t('find.go')}
                </button>
              </div>
              <div className="ws-buscador-pop">
                <p className="ws-panel-nota" role="status">
                  {found
                    ? t('find.found', {
                        chord: formatChord(symbolOf(found, key)),
                        notes: spellChord(found, key ?? undefined)
                          .tones.map((tone) => note(tone.name))
                          .join(' · '),
                      })
                    : query.trim()
                      ? t(predictions.length > 0 ? 'find.partial' : 'find.unknown')
                      : t('find.hint')}
                </p>
                <i className="f-linea" aria-hidden="true" />
                {predictions.length > 0 && !found && (
                  <div className="ws-predicciones">
                    <span className="ws-pred-etq">{t('find.didYouMean')}</span>
                    {predictions.map((p) => (
                      <button
                        key={p}
                        type="button"
                        className="ws-pred-pill"
                        onClick={() => {
                          setQuery(p);
                          try {
                            const parsed = parseChord(p);
                            select(parsed, 'wheel');
                            say({ text: 'don.found', vars: { chord: formatChord(symbolOf(parsed, key)) } });
                          } catch {}
                        }}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                )}
                {fitChords.length > 0 && (
                  <div className="ws-tonos">
                    <span>{fitKeys.length ? t('find.fits') : t('find.noFit')}</span>
                    {fitKeys.map((item) => (
                      <button
                        key={`${item.tonic}${item.mode}`}
                        type="button"
                        className={`ws-btn mini${sameKey(item, key) ? ' actual' : ''}`}
                        onClick={() => changeKey(item)}
                      >
                        {keyName(item, theory)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </form>
            <div className="f-recientes f-marco f-nogal" role="group" aria-label={t('recent.label')}>
              {Array.from({ length: RECENT }, (_, index) => {
                const chord = recent[index];
                if (!chord) return <span key={index} className="f-reciente vacia" aria-hidden="true" />;
                const name = formatChord(symbolOf(chord, key));
                return (
                  <button
                    key={index}
                    type="button"
                    className={`f-reciente${name.length > 5 ? ' largo' : name.length > 3 ? ' medio' : ''}`}
                    title={t('recent.play', { chord: name })}
                    draggable
                    onDragStart={dragChord(chord, 'wheel', name)}
                    onDragEnd={dragEnd}
                    onClick={() => select(chord, 'wheel')}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2 · right (wood): what can follow, three levels, each with its brass «?» and its dot arrow */}
        <aside className="ws-col ws-sugerencias f-marco f-nogal-alto">
          <div className="ws-sugerencias-cab">
            <h2 className="ws-etq">{t('sug.label')}</h2>
          </div>
          <div className="f-niveles">
            {!key || !current ? (
              <p className="ws-vacio">{t('tip.noKey')}</p>
            ) : (
              LEVELS.map(({ level, tier }) => {
                const visible = suggestions.filter((s) => s.level === level).slice(0, PER_LEVEL);
                const label = theory.labels[`level.${level}`];
                return (
                  <div key={level} className={`ws-grupo ${tier}`}>
                    <h3>
                      <i className="f-led" aria-hidden="true" />
                      {label}
                      <Help label={t('level.infoLabel', { level: label })}>{t(`level.info.${level}` as TextKey)}</Help>
                    </h3>
                    {visible.map((suggestion) => {
                      const leave = () => setHovered(null);
                      const name = formatChord(suggestion.symbol);
                      /** One chord of the strip: click to hear the move, «Choose» to take it, drag to the tape. */
                      const item = (option: Suggestion | ColorVariant, symbol: string, roman: string | null) => {
                        const why = renderExplanation(option.explanation, theory);
                        const label = formatChord(symbol);
                        const value = { text: why, chord: option.chord };
                        return (
                          <span
                            key={symbol}
                            className="f-sug"
                            onMouseEnter={() => hover(value)}
                            onMouseMove={(event) => {
                              event.stopPropagation();
                              hoverMove(event, value);
                            }}
                            onMouseLeave={leave}
                          >
                            <button
                              type="button"
                              className={`${roman ? 'ws-chip-acorde' : 'ws-color'}${current && sameChord(current.chord, option.chord) ? ' actual' : ''}`}
                              title={t('sug.listen', { from: headline, to: label })}
                              draggable
                              onDragStart={dragChord(option.chord, 'suggested', label)}
                              onDragEnd={dragEnd}
                              onFocus={() => setHovered(value)}
                              onBlur={leave}
                              onClick={() => auditionTransition(option.chord)}
                            >
                              <b>{label}</b>
                              {roman && <small>{roman}</small>}
                            </button>
                            <button
                              type="button"
                              className="f-elegir"
                              aria-label={t('sug.chooseLabel', { chord: label })}
                              onFocus={() => setHovered(value)}
                              onBlur={leave}
                              onClick={() => pickSuggestion(option)}
                            >
                              {t('sug.choose')}
                            </button>
                          </span>
                        );
                      };
                      return (
                        <div key={suggestion.symbol} className="ws-sug">
                          <div className="ws-chip">
                            {item(suggestion, suggestion.symbol, suggestion.roman)}
                            {suggestion.colors.length > 0 && (
                              <>
                                <i className="f-corte" aria-hidden="true" />
                                <div className="ws-colores" role="group" aria-label={t('sug.colors', { chord: name })}>
                                  {suggestion.colors.map((color) => item(color, color.symbol, null))}
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {visible.length === 0 && <p className="ws-vacio">{t('sug.empty')}</p>}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* 3 · bottom left: the instrument in its own frame (mock-up F3). The header: the guitar and piano
            plaques with the lever between them, then the shape, the arpeggio lamps and the positions
            (guitar) or the octave, the lamps, arpeggio and random (piano); help last. */}
        <div className={`ws-pie ws-panel-guitarra f-marco f-instrumento-marco f-${instrument}`}>
          <div className="ws-panel-cab">
            {instrument === 'guitar' && (
              // The neck already shows the shape: its tab numbers stay for screen readers only.
              <span className="solo-lectores" data-testid="shape">
                {shape ? shapeLabel(shape) : '—'}
              </span>
            )}
            <div className="ws-arp f-ranura" role="group" aria-label={t('arp.title')}>
              {Array.from({ length: ARP_STEPS }, (_, index) => {
                const voicing = tapeClock.current && arpLive !== 'off' ? tapeClock.current.notes : lit;
                const stepMidi = arpPattern && voicing.length ? noteAt(arpPattern, index, voicing, arpOctave) : null;
                const name = stepMidi === null ? '·' : note(noteNameInKey(stepMidi, key ?? undefined));
                return (
                  <button
                    key={index}
                    type="button"
                    className={`f-perilla${index === arpStep ? ' on' : ''}${arpMuted[index] ? ' mudo' : ''}`}
                    disabled={!arpPattern}
                    aria-pressed={!arpMuted[index]}
                    aria-label={t('arp.step', { n: index + 1, note: name })}
                    onClick={() => {
                      setTipBadge(false);
                      setArpMuted((old) => old.map((muted, i) => (i === index ? !muted : muted)));
                    }}
                  >
                    {/* An accidental makes the name wider than the knob: it gets a smaller size. */}
                    <span className={/[♭♯#b]/.test(name.slice(1)) ? 'alterada' : undefined}>{name}</span>
                  </button>
                );
              })}
            </div>
            {instrument === 'guitar' ? (
              <div className="f-posicion" role="group" aria-label={t('fret.positions')}>
                <button
                  type="button"
                  className="f-cuadro"
                  disabled={shapes.length < 2}
                  title={t('fret.prev')}
                  aria-label={t('fret.prev')}
                  onClick={() => setShapeIndex((shapeIndex + shapes.length - 1) % shapes.length)}
                >
                  ‹
                </button>
                <span className="ws-panel-nota" role="status">
                  {shapes.length ? t('fret.position', { n: shapeIndex + 1, total: shapes.length }) : '—'}
                </span>
                <button
                  type="button"
                  className="f-cuadro"
                  disabled={shapes.length < 2}
                  title={t('fret.next')}
                  aria-label={t('fret.next')}
                  onClick={() => setShapeIndex((shapeIndex + 1) % shapes.length)}
                >
                  ›
                </button>
              </div>
            ) : (
              <div className="f-acciones-cab">
                {arpButton}
                {randomButton}
                {saveArpButton()}
              </div>
            )}
            <span className="ws-panel-hueco" />
            {/* The lever and the help in the same place with either instrument (2026-11-23 sketch) */}
            <div className="f-cab-derecha">
              <button
                type="button"
                className="f-cambio"
                aria-pressed={instrument === 'guitar'}
                aria-label={t('instrument.switch')}
                title={t('instrument.switch')}
                onClick={switchInstrument}
              >
                <i className={`f-placa guitarra${instrument === 'guitar' ? ' on' : ''}`} aria-hidden="true" />
                <i className={`f-palanca${instrument === 'piano' ? ' der' : ''}`} aria-hidden="true" />
                <i className={`f-placa piano${instrument === 'piano' ? ' on' : ''}`} aria-hidden="true" />
              </button>
              <Help label={t('instrument.legend')} side="end" className="f-ayuda-instrumento">
                {instrument === 'guitar' ? (
                  t('fret.hint')
                ) : (
                  <span className="f-leyenda">
                    <span>
                      <i className="tension" />
                      {t('piano.tensions')}
                    </span>
                    <span>
                      <i className="cuidado" />
                      {t('piano.avoid')}
                    </span>
                    {pcOctave !== null && <small>{t('piano.octaveHint')}</small>}
                  </span>
                )}
              </Help>
            </div>
          </div>
          <div className="f-instrumento" hidden={instrument !== 'piano'}>
            <Piano
              lit={lit}
              pressed={arpNote !== null ? [...snapshot.notes, arpNote] : snapshot.notes}
              hints={hints}
              musicalKey={key}
              pcOctave={pcOctave}
              onOctave={(delta) => live.shiftOctave(delta)}
              onNoteOn={(n) => live.noteOn(n)}
              onNoteOff={(n) => live.noteOff(n)}
            />
          </div>
          <div className="f-instrumento f-guitarra" hidden={instrument !== 'guitar'}>
            <div className="f-mastil-zona">
              <Fretboard chord={current?.chord ?? null} musicalKey={key} shape={shape} onPlay={(n) => playNotes([n], 1.2)} />
              {(!current || !shape) && <p className="ws-panel-pie">{!current ? t('fret.empty') : t('fret.none')}</p>}
            </div>
            <div className="f-botones-col">
              <button type="button" className="ws-btn f-cuero uno" disabled={!shape} onClick={playShape}>
                {t('fret.strum')}
              </button>
              {arpButton}
              {randomButton}
            </div>
            {saveArpButton(' f-grande')}
          </div>
        </div>

        {/* 3 · bottom right (screwed metal): the tape, its sections and its buttons */}
        <div className="ws-cinta-barra f-marco f-cinta-marco">
          <div className="f-secciones" role="tablist" aria-label={t('tape.parts')}>
            {SECTION_IDS.map((id) => {
              const part = song.sections.find((section) => section.id === id);
              const saved = part?.cells.length ?? 0;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={sectionId === id}
                  className={`f-seccion${saved > 0 ? ' con' : ''}`}
                  title={id === 'bridge' ? t('section.bridgeHint') : undefined}
                  onClick={() => openPart(id)}
                >
                  <i className="f-seccion-led" aria-hidden="true" />
                  {t(`section.${id}` as TextKey)}
                  {part?.arpeggio && (
                    <span className="f-seccion-arp" title={t('tape.hasArp')}>
                      <span aria-hidden="true">♪</span>
                      <span className="solo-lectores">{t('tape.hasArp')}</span>
                    </span>
                  )}
                </button>
              );
            })}
            <label className="f-cancion">
              <span className="solo-lectores">{t('tape.saveIn')}</span>
              <span className="f-desplegable f-laton">
                <select value={activeSong} onChange={(event) => store.selectSong(Number(event.target.value))}>
                  {songs.map((item, index) => (
                    <option key={item.id} value={index}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </span>
            </label>
            {/* The loop switch with its sign right beside it, lit while the tape loops (sketch of 2026-12-05) */}
            <button
              type="button"
              className={`ws-interruptor f-interruptor solo f-bucle${loop ? ' on' : ''}`}
              aria-pressed={loop}
              aria-label={t('tape.loop')}
              title={t('tape.loopHint')}
              onClick={() => setLoop(!loop)}
            >
              <svg className="f-bucle-icono" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
                <defs>
                  <linearGradient id="bucle-oro" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ffe7a3" />
                    <stop offset=".5" stopColor="#c8963e" />
                    <stop offset="1" stopColor="#7a5418" />
                  </linearGradient>
                </defs>
                <g fill="none" stroke="url(#bucle-oro)" strokeWidth="3.2" strokeLinecap="round">
                  <path d="M7 15a9 9 0 0 1 15.5-6.2" />
                  <path d="M25 17a9 9 0 0 1-15.5 6.2" />
                </g>
                <g fill="url(#bucle-oro)">
                  <path d="M24.8 3.5 25.4 11.4 17.6 10.4Z" />
                  <path d="M7.2 28.5 6.6 20.6 14.4 21.6Z" />
                </g>
              </svg>
              <span className="f-interruptor-pieza" aria-hidden="true" />
            </button>
          </div>
          <div className="f-cinta-fila">
            <div className={`f-ventana${playingIndex >= 0 ? ' gira' : ''}`}>
              <i className="f-carrete izq" aria-hidden="true" />
              <div
                className="ws-cinta"
                ref={tapeRef}
                onDragOver={(event) => {
                  if (dragged.current) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  dropChord(tape.length);
                }}
              >
                {tape.map((cell, index) => {
                  const name = formatChord(symbolOf(cell.chord, key));
                  return (
                    <div
                      key={index}
                      className={`ws-celda${index === playingIndex ? ' sonando' : ''}${index === dragOver ? ' destino' : ''}${savedArp ? ' con-arp' : ''}`}
                      draggable
                      title={t('tape.drag')}
                      onDragStart={(event) => {
                        dragFrom.current = index;
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', name);
                      }}
                      onDragOver={(event) => {
                        event.preventDefault();
                        if (dragOver !== index) setDragOver(index);
                      }}
                      onDragLeave={() => setDragOver(-1)}
                      onDragEnd={() => {
                        dragFrom.current = -1;
                        setDragOver(-1);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        if (dropChord(index)) return;
                        swapCells(dragFrom.current, index);
                        dragFrom.current = -1;
                        setDragOver(-1);
                      }}
                    >
                      <span className="ws-celda-num">{String(index + 1).padStart(2, '0')}</span>
                      <button
                        type="button"
                        className={`ws-celda-acorde${cellName(name).size}`}
                        aria-label={name}
                        onClick={() => playCell(cell)}
                        onKeyDown={(event) => {
                          if (!event.altKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
                          event.preventDefault();
                          swapCells(index, index + (event.key === 'ArrowLeft' ? -1 : 1), true);
                        }}
                      >
                        <span>{cellName(name).head}</span>
                        {cellName(name).rest && <span className="resto">{cellName(name).rest}</span>}
                        {cellName(name).bass && <span className="bajo">/{cellName(name).bass}</span>}
                      </button>
                      <button
                        type="button"
                        className="x"
                        title={t('tape.remove', { chord: name })}
                        aria-label={t('tape.remove', { chord: name })}
                        onClick={() => store.removeFromTape(index)}
                      >
                        ×
                      </button>
                      {savedArp && (
                        <button
                          type="button"
                          className={`ws-celda-arp${cellHasArp(cell) ? ' on' : ''}`}
                          aria-pressed={cellHasArp(cell)}
                          title={t('tape.arpLamp', { chord: name })}
                          aria-label={t('tape.arpLamp', { chord: name })}
                          onClick={() => store.toggleCellArp(index)}
                        />
                      )}
                    </div>
                  );
                })}
                {Array.from({ length: Math.max(0, 16 - tape.length) }, (_, i) => {
                  const slotIdx = tape.length + i + 1;
                  return (
                    <div key={`ranura-${slotIdx}`} className="ws-celda-ranura" title={t('tape.bar', { n: slotIdx })} onDragOver={(event) => {
                        if (dragged.current) event.preventDefault();
                      }}>
                      <span className="ws-ranura-num">{String(slotIdx).padStart(2, '0')}</span>
                    </div>
                  );
                })}
              </div>
              <i className="f-carrete der" aria-hidden="true" />
            </div>
            <div className="f-cinta-botones">
              <button type="button" className="ws-btn f-play" onClick={toggleTape}>
                {t(playingIndex >= 0 ? 'tape.stop' : 'tape.play')}
              </button>
              <button type="button" className="ws-btn f-mid" onClick={exportTape}>
                {t('tape.mid')}
              </button>
              <button type="button" className="ws-btn principal f-guardar" onClick={saveTape}>
                {t('tape.save')}
              </button>
            </div>
          </div>
          {tape.length === 0 && <span className="ws-vacio solo-lectores">{t('tape.empty')}</span>}
        </div>

        {guideOpen && <Guide notes={GUIDE} onClose={() => setGuideOpen(false)} />}
      </Stage>
    </div>
  );
}
