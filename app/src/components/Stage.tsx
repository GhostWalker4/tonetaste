import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Design size of the photographic screens: drawn at 1920 × 1080 at least (everything fits at that height). */
export const STAGE_WIDTH = 1920;
const MIN_HEIGHT = 1080;

/**
 * A stage drawn in design pixels and scaled to its box, the way iPhone apps were drawn at a fixed point
 * size: raster pieces keep their proportions and nothing leaves its frame. The scale keeps at least
 * 1920 × 1000 design pixels on screen, and the stage then grows in the other direction to fill the
 * whole box, so no wood shows around it whatever the window's shape.
 */
export function Stage({ className, children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, width: STAGE_WIDTH, height: MIN_HEIGHT });

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => {
      // The layout size, not getBoundingClientRect(): that one is scaled while the screen zooms in on
      // opening, and the stage stayed small (wood showing right and below) until the window changed.
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(width / STAGE_WIDTH, height / MIN_HEIGHT);
      setFit({ scale, width: width / scale, height: height / scale });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="f-caja">
      <div
        className={`f-escenario${className ? ` ${className}` : ''}`}
        style={{ width: fit.width, height: fit.height, transform: `scale(${fit.scale})` }}
      >
        {children}
      </div>
    </div>
  );
}
