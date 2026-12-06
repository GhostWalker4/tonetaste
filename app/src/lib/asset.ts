declare global {
  interface Window {
    /** The portable build (one HTML file) carries its pictures and sounds here, by path. */
    __TONETASTE_ASSETS__?: Record<string, string>;
  }
}

/** The URL of a file of `public/` (e.g. `piezas/rueda.webp`): served by the site, or packed in the portable file. */
export function asset(path: string): string {
  return (typeof window !== 'undefined' && window.__TONETASTE_ASSETS__?.[path]) || `${import.meta.env.BASE_URL}${path}`;
}
