import type { TextKey } from '../i18n';

export type StationId = 'inicio' | 'acordes' | 'canciones' | 'estructura' | 'animo' | 'ritmos';
/** A station index on the stair, or the settings radio. */
export type Pickable = number | 'ajustes';

export interface Station {
  id: StationId;
  /** Step of the spiral stair its object stands on (0 = lowest). The overview has none. */
  k?: number;
  /** Not built yet: you can visit the corner, but there is no tool. */
  soon?: boolean;
  /** Work screen it opens. */
  workspace?: 'chords' | 'songs';
}

/** Order = order of the scroll, from the overview down the stair (docs/concepto-sotano.md). */
export const STATIONS: Station[] = [
  { id: 'inicio' },
  { id: 'acordes', k: 14, workspace: 'chords' },
  { id: 'canciones', k: 12, workspace: 'songs' },
  { id: 'estructura', k: 4, soon: true },
  { id: 'animo', k: 2, soon: true },
  { id: 'ritmos', k: 0, soon: true },
];

export const LAST = STATIONS.length - 1;

/** Free neighbouring step where Don Tempo stands, so he never overlaps the station's object. */
export const TEMPO_STEP: Record<number, number> = { 1: 15, 2: 11, 3: 5, 4: 3, 5: 1 };

export type StationText = 'title' | 'object' | 'phrase' | 'version' | 'tempo';
export const stationKey = (index: number, part: StationText): TextKey =>
  `st.${STATIONS[index].id}.${part}` as TextKey;

export const pad2 = (n: number): string => String(n).padStart(2, '0');
