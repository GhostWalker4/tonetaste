import { formatChord, keyName, midiFileName } from "@tonetaste/theory";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { live, store, useAppState } from "../app/session";
import { playNotes } from "../audio/piano";
import { getSettings } from "../app/settings";
import { Guide, type GuideNote } from "../components/Guide";
import { Stage } from "../components/Stage";
import { useI18n, type TextKey } from "../i18n";
import {
  downloadMidi,
  octaveShift,
  playCells,
  symbolOf,
  voiceCells,
  type Part,
} from "../lib/music";
import type { Cell } from "../state/types";

const GUIDE: GuideNote[] = [
  {
    x: 4,
    y: 6,
    tilt: -3,
    arrow: "M 20 14 C 26 16, 32 18, 38 19",
    title: "guide.songs.1.t",
    text: "guide.songs.1.s",
  },
  {
    x: 30,
    y: 72,
    tilt: 2,
    arrow: "M 30 72 C 24 66, 20 60, 18 54",
    title: "guide.songs.2.t",
    text: "guide.songs.2.s",
  },
  {
    x: 68,
    y: 74,
    tilt: -2,
    arrow: "M 78 73 C 79 66, 80 58, 80 50",
    title: "guide.songs.3.t",
    text: "guide.songs.3.s",
  },
];

/** Distance in pixels between two cassettes of the carousel. */
const SPACING = 225;

/** "Keep your songs": the cassette carousel on top and the sheet of the chosen song below. */
export function SongsScreen({ onOpenInChords }: { onOpenInChords(): void }) {
  const { t, theory, lang } = useI18n();
  const state = useAppState();
  const { songs, activeSong } = state;
  const song = songs[activeSong];
  const key = song.key;

  /** Carousel position while dragging (a fraction between cassettes), or null at rest. */
  const [dragPosition, setDragPosition] = useState<number | null>(null);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const [playingSection, setPlayingSection] = useState(-1);
  const stopPlayback = useRef<(() => void) | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => () => stopPlayback.current?.(), []);
  useEffect(() => {
    if (!state.loaded || state.guidesSeen.includes("songs") || !getSettings().guides) return;
    const timer = setTimeout(() => {
      setGuideOpen(true);
      store.markGuideSeen("songs");
    }, 500);
    return () => clearTimeout(timer);
  }, [state.loaded, state.guidesSeen]);

  const clamp = (value: number) =>
    Math.max(0, Math.min(songs.length - 1, value));
  const choose = (index: number) => {
    stopPlayback.current?.();
    store.selectSong(Math.round(clamp(index)));
  };

  const position = dragPosition ?? activeSong;
  const cassetteStyle = (index: number): CSSProperties => {
    const offset = index - position;
    const distance = Math.abs(offset);
    return {
      transform: `translateX(${offset * SPACING}px) scale(${1.12 - Math.min(distance, 1) * 0.26}) rotateY(${-offset * 14}deg)`,
      opacity: distance > 2.6 ? 0 : 1 - Math.min(distance, 3) * 0.22,
      zIndex: 10 - Math.round(distance),
      transition: dragPosition === null ? undefined : "none",
      ["--c" as string]: songs[index].color,
    };
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: event.clientX, from: activeSong, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    if (Math.abs(dx) > 4) drag.current.moved = true;
    if (drag.current.moved)
      setDragPosition(clamp(drag.current.from - dx / SPACING));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const started = drag.current;
    drag.current = null;
    setDragPosition(null);
    if (!started) return;
    if (started.moved)
      return choose(started.from - (event.clientX - started.x) / SPACING);
    // A plain click picks the cassette under the pointer.
    const hit = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-index]");
    if (hit) choose(Number(hit.dataset.index));
  };

  const trackName = lang === "es" ? "Acordes" : "Chords";
  const arpTrackName = lang === "es" ? "Arpegio" : "Arpeggio";
  const sectionName = (index: number) =>
    t(`section.${song.sections[index].id}` as TextKey);

  /** Songs sound in the octave chosen in the wedge of «Choose your chords», like the tape. */
  const shift = () => octaveShift(live.getSnapshot().octave);

  const toggleSection = (index: number) => {
    const wasPlaying = playingSection === index;
    stopPlayback.current?.();
    if (wasPlaying) return;
    const { cells, arpeggio } = song.sections[index];
    stopPlayback.current = playCells(
      cells,
      song.bpm,
      (step) => {
        if (step >= 0) return setPlayingSection(index);
        setPlayingSection(-1);
        stopPlayback.current = null;
      },
      undefined,
      shift(),
      arpeggio,
    );
  };

  /** The chords and, for the parts that keep one, the arpeggio in a second track. */
  const exportParts = (parts: Part[], fileName: string) =>
    downloadMidi({
      parts,
      key,
      bpm: song.bpm,
      projectName: song.title,
      trackName,
      arpTrackName,
      fileName,
      shift: shift(),
    });

  const playCell = (cell: Cell) => playNotes(voiceCells([cell], shift())[0]);
  const chip = (cell: Cell, index: number, title?: string) => (
    <button
      key={index}
      type="button"
      className="hoja-ficha"
      title={title}
      onClick={() => playCell(cell)}
    >
      {formatChord(symbolOf(cell.chord, key))}
    </button>
  );

  const meta = t(
    song.sections.length === 1 ? "songs.meta.one" : "songs.meta.many",
    {
      key: key ? keyName(key, theory) : t("bar.noKey"),
      bpm: song.bpm,
      n: song.sections.length,
    },
  );

  return (
    <div className="ws ws-canciones foto">
      {/* Drawn on the same scaled stage as «Elige tus acordes», so the wedge and the frames keep their size
          when going from one screen to the other (author, 2026-12-05). */}
      <Stage className="f-canciones">
        {/* The screwed wedge of «Elige tus acordes», with its gold shortcuts back there (sketch of 2026-12-05) */}
        <div className="ws-barra f-cuna f-cuna-canciones">
          <span className="f-etiqueta">{t("songs.label")}</span>
          <button
            type="button"
            className="f-boton1"
            onClick={() =>
              store.newSong(t("songs.defaultTitle", { n: songs.length + 1 }))
            }
          >
            {t("songs.new")}
          </button>
          <span className="ws-ayuda">{t("songs.help")}</span>
          <span className="f-cuna-centro" />
          <button
            type="button"
            className="f-icono-btn"
            title={t("nav.chords")}
            aria-label={t("nav.chords")}
            onClick={onOpenInChords}
          >
            <i className="f-icono acordes" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ws-guia-btn f-icono-btn"
            title={t("bar.guide")}
            aria-label={t("bar.guide")}
            onClick={() => setGuideOpen(true)}
          >
            <i className="f-icono guia" aria-hidden="true" />
          </button>
        </div>

        <div className="ws-carrusel f-marco f-nogal">
          <div
            className={`ws-casetes${dragPosition === null ? "" : " arrastrando"}`}
            role="listbox"
            tabIndex={0}
            aria-label={t("songs.carousel")}
            aria-activedescendant={`casete-${song.id}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={(event) =>
              choose(activeSong + Math.sign(event.deltaY + event.deltaX))
            }
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") choose(activeSong - 1);
              else if (event.key === "ArrowRight") choose(activeSong + 1);
              else if (event.key === "Home") choose(0);
              else if (event.key === "End") choose(songs.length - 1);
              else return;
              event.preventDefault();
            }}
          >
            {songs.map((item, index) => (
              <div
                key={item.id}
                id={`casete-${item.id}`}
                role="option"
                aria-selected={index === activeSong}
                data-index={index}
                className={`casete${Math.abs(index - position) < 0.5 ? " centro" : ""}`}
                style={cassetteStyle(index)}
              >
                <span className="etq">{item.title}</span>
                <span className="carretes" aria-hidden="true">
                  <i />
                  <i />
                </span>
                <span className="ventana" aria-hidden="true" />
              </div>
            ))}
          </div>
          <span className="ws-pista-arrastre" aria-hidden="true">
            {t("songs.drag")}
          </span>
        </div>

        <div className="ws-hoja">
          <div className="hoja-izq f-marco f-nogal-alto">
            <input
              key={`${song.id}-${song.title}`}
              className="hoja-titulo"
              defaultValue={song.title}
              aria-label={t("songs.titleLabel")}
              onBlur={(event) =>
                store.renameSong(activeSong, event.target.value)
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
            <p className="hoja-meta">{meta}</p>

            <div className="hoja-secciones">
              {song.sections.map((section, index) => (
                <div key={section.id} className="hoja-sec">
                  <span className="hoja-nom">{sectionName(index)}</span>
                  <span className="hoja-acordes">
                    {section.cells.map((cell, i) => chip(cell, i))}
                  </span>
                  <button
                    type="button"
                    className="ws-btn icono"
                    title={t(
                      playingSection === index ? "songs.stop" : "songs.listen",
                      { section: sectionName(index) },
                    )}
                    aria-label={t(
                      playingSection === index ? "songs.stop" : "songs.listen",
                      { section: sectionName(index) },
                    )}
                    onClick={() => toggleSection(index)}
                  >
                    {playingSection === index ? "■" : "▶"}
                  </button>
                  <button
                    type="button"
                    className="ws-btn icono"
                    title={t("songs.export", { section: sectionName(index) })}
                    aria-label={t("songs.export", {
                      section: sectionName(index),
                    })}
                    onClick={() =>
                      exportParts(
                        [section],
                        midiFileName(song.title, sectionName(index)),
                      )
                    }
                  >
                    ⬇
                  </button>
                </div>
              ))}
              {song.sections.length === 0 && (
                <p className="ws-vacio">{t("songs.empty")}</p>
              )}
            </div>

            <div className="hoja-acciones">
              <button
                type="button"
                className="ws-btn principal"
                disabled={song.sections.length === 0}
                onClick={() =>
                  exportParts(song.sections, midiFileName(song.title))
                }
              >
                {t("songs.exportAll")}
              </button>
              <button
                type="button"
                className="ws-btn"
                onClick={() => {
                  stopPlayback.current?.();
                  store.openSong(activeSong);
                  onOpenInChords();
                }}
              >
                {t("songs.open")}
              </button>
              <button
                type="button"
                className="ws-btn peligro"
                disabled={songs.length <= 1}
                onClick={() => {
                  if (
                    window.confirm(
                      t("songs.confirmDelete", { song: song.title }),
                    )
                  ) {
                    stopPlayback.current?.();
                    store.deleteSong(activeSong);
                  }
                }}
              >
                {t("songs.delete")}
              </button>
            </div>
          </div>

          <div className="hoja-der f-marco f-nogal-alto">
            <h2 className="ws-etq">{t("songs.favorites")}</h2>
            <div className="hoja-lista">
              {song.favorites.map((cell, index) => chip(cell, index))}
              {song.favorites.length === 0 && (
                <span className="ws-vacio">{t("songs.noFavorites")}</span>
              )}
            </div>
            <h2 className="ws-etq">{t("songs.history")}</h2>
            <div className="hoja-lista">
              {song.history
                .slice(0, 18)
                .map((entry, index) =>
                  chip(
                    {
                      chord: entry.chord,
                      voicing: entry.voicing,
                      origin: "played",
                      beats: 4,
                    },
                    index,
                    new Date(entry.time).toLocaleTimeString(lang),
                  ),
                )}
              {song.history.length === 0 && (
                <span className="ws-vacio">{t("songs.noHistory")}</span>
              )}
            </div>
          </div>
        </div>
      </Stage>

      {guideOpen && <Guide notes={GUIDE} onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
