/**
 * The only things still drawn in the browser: the invented gig posters and the neon sign (they need
 * the app's fonts) and the glow of the embers. The posters are invented: no real bands (project rule 6).
 */
import * as THREE from 'three';

let seed = 11;
/** Small deterministic generator, so the room looks the same on every visit. */
export const rand = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function canvasTexture(w: number, h: number, draw: Draw): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, count: number, alpha: number) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(${rand() > 0.5 ? '255,230,200' : '0,0,0'},${alpha * rand()})`;
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 2.5, 1 + rand() * 2.5);
  }
}

type Art = 'sun' | 'prism' | 'ridges' | 'crossing' | 'blocks' | 'moon' | 'bolt' | 'fruit';

export interface Poster {
  title: string;
  sub: string;
  bg: string;
  fg: string;
  accent: string;
  art: Art;
}

/**
 * Invented records and gigs. Some covers wink at the kind of sleeve everyone has seen (a prism, a
 * zebra crossing, a ridge of waves), but every drawing, name and word here is our own.
 */
export const POSTERS: Poster[] = [
  { title: 'LOS PÉNDULOS', sub: 'GIRA 1979 · SÓTANO NORTE', bg: '#d1a464', fg: '#2a120a', accent: '#b74311', art: 'sun' },
  { title: 'LUZ PARTIDA', sub: 'EL LADO TIBIO DEL SÓTANO', bg: '#14100e', fg: '#f0dcb8', accent: '#e0a040', art: 'prism' },
  { title: 'FUZZ', sub: 'EDICIÓN LIMITADA', bg: '#b74311', fg: '#fff0dc', accent: '#2a120a', art: 'bolt' },
  { title: 'PULSO LEJANO', sub: 'ONDAS DESDE EL GARAJE', bg: '#0f0d0c', fg: '#efe6d6', accent: '#efe6d6', art: 'ridges' },
  { title: 'CALLE DEL ESTUDIO', sub: 'CUATRO CRUZANDO EN FILA', bg: '#7fa6b8', fg: '#1a0c05', accent: '#f3ead8', art: 'crossing' },
  { title: 'CONCIERTO', sub: 'SÁBADO · ENTRADA LIBRE', bg: '#e8d7b8', fg: '#3b1a0c', accent: '#8a3a16', art: 'sun' },
  { title: 'CINTA Nº 7', sub: 'MAQUETAS DEL GARAJE', bg: '#1f2a26', fg: '#f0dcb8', accent: '#3ad07a', art: 'blocks' },
  { title: 'LADO B', sub: 'CANCIONES PARA DESPUÉS DE MEDIANOCHE', bg: '#1b1730', fg: '#f3e1c3', accent: '#f2c46b', art: 'moon' },
  { title: 'FRUTA MADURA', sub: 'PRODUCIDO EN UN SÓTANO', bg: '#f1ead9', fg: '#2a120a', accent: '#e8b21e', art: 'fruit' },
  { title: 'NOCHE DE JAM', sub: 'JUEVES · TRAE TU AMPLI', bg: '#2a1c14', fg: '#f0dcb8', accent: '#e0a040', art: 'sun' },
  { title: 'TORMENTA', sub: 'ELÉCTRICA · EN DIRECTO', bg: '#e9e1d2', fg: '#1a0c05', accent: '#c8321e', art: 'bolt' },
  { title: 'SÓTANO REC.', sub: 'GRABAMOS EN CINTA', bg: '#3a2418', fg: '#f2c46b', accent: '#e05a2a', art: 'ridges' },
  { title: 'ACORDE MENOR', sub: 'FESTIVAL DE OTOÑO', bg: '#6a2410', fg: '#f3e1c3', accent: '#d1a464', art: 'prism' },
  { title: 'LA QUINTA', sub: 'TRÍO DE SÓTANO · EN VIVO', bg: '#c39762', fg: '#1a0c05', accent: '#5a1e0b', art: 'blocks' },
];

type G = CanvasRenderingContext2D;
const ART: Record<Art, (g: G, w: number, h: number, p: Poster) => void> = {
  sun(g, w, h, p) {
    g.fillStyle = p.accent;
    g.beginPath(); g.arc(w / 2, h * 0.42, w * 0.32, 0, 7); g.fill();
    g.fillStyle = p.bg;
    g.beginPath(); g.arc(w / 2, h * 0.42, w * 0.12, 0, 7); g.fill();
    g.globalAlpha = 0.25; g.strokeStyle = p.fg;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(w / 2, h * 0.42, w * (0.16 + i * 0.035), 0, 7); g.stroke(); }
    g.globalAlpha = 1;
  },
  prism(g, w, h, p) {
    const cx = w / 2, cy = h * 0.42, r = w * 0.2;
    const warm = ['#c8321e', '#e05a2a', '#e0952f', '#f2c46b', '#d8c6ac'];
    warm.forEach((color, i) => {
      g.fillStyle = color;
      g.beginPath(); g.moveTo(cx + r * 0.35, cy - 6 + i * 3); g.lineTo(w, cy + 4 + i * 13); g.lineTo(w, cy + 17 + i * 13); g.lineTo(cx + r * 0.35, cy - 3 + i * 3); g.fill();
    });
    g.strokeStyle = p.fg; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, cy + 22); g.lineTo(cx - r * 0.4, cy); g.stroke();
    g.lineWidth = 4; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r * 0.8); g.lineTo(cx - r, cy + r * 0.8); g.closePath(); g.stroke();
  },
  ridges(g, w, h, p) {
    g.strokeStyle = p.accent; g.lineWidth = 1.6; g.fillStyle = p.bg;
    for (let row = 0; row < 22; row++) {
      const y = h * 0.16 + row * (h * 0.024);
      g.beginPath(); g.moveTo(w * 0.2, y);
      for (let x = 0; x <= 60; x++) {
        const u = x / 60, bump = Math.exp(-((u - 0.5) ** 2) / 0.02);
        g.lineTo(w * (0.2 + u * 0.6), y - bump * (6 + rand() * 30) - rand() * 2);
      }
      g.lineTo(w * 0.8, y); g.fill(); g.stroke();
    }
  },
  crossing(g, w, h, p) {
    g.fillStyle = '#4a4e52'; g.fillRect(0, h * 0.44, w, h * 0.26);
    g.fillStyle = p.accent;
    for (let i = 0; i < 6; i++) g.fillRect(w * (0.06 + i * 0.16), h * 0.47, w * 0.09, h * 0.2);
    const coats = ['#f3ead8', '#1a1614', '#3b4a6a', '#6a4a2a'];
    coats.forEach((coat, i) => {
      const x = w * (0.2 + i * 0.2), y = h * 0.4;
      g.fillStyle = coat; g.fillRect(x - 7, y, 14, 46); g.fillRect(x - 9, y + 44, 6, 34); g.fillRect(x + 3, y + 44, 6, 34);
      g.fillStyle = '#d9b08a'; g.beginPath(); g.arc(x, y - 8, 8, 0, 7); g.fill();
    });
  },
  blocks(g, w, h, p) {
    const colors = [p.accent, p.fg, '#e05a2a', '#e0a040'];
    const size = w * 0.15, x0 = w / 2 - size * 2, y0 = h * 0.14;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      if (r === 2 && c === 1) continue;
      g.fillStyle = colors[(r * 3 + c * 5) % 4]; g.globalAlpha = 0.55 + ((r + c) % 3) * 0.2;
      g.fillRect(x0 + c * size + 3, y0 + r * size + 3, size - 6, size - 6);
    }
    g.globalAlpha = 1;
  },
  moon(g, w, h, p) {
    g.fillStyle = p.fg;
    for (let i = 0; i < 60; i++) g.fillRect(rand() * w, rand() * h * 0.7, 1.5, 1.5);
    g.fillStyle = p.accent; g.beginPath(); g.arc(w / 2, h * 0.4, w * 0.27, 0, 7); g.fill();
    g.fillStyle = p.bg; g.beginPath(); g.arc(w / 2 + w * 0.11, h * 0.4 - w * 0.05, w * 0.24, 0, 7); g.fill();
  },
  bolt(g, w, h, p) {
    g.fillStyle = p.accent;
    g.beginPath(); g.moveTo(w * 0.62, h * 0.08); g.lineTo(w * 0.3, h * 0.42); g.lineTo(w * 0.48, h * 0.42); g.lineTo(w * 0.34, h * 0.72); g.lineTo(w * 0.72, h * 0.34); g.lineTo(w * 0.53, h * 0.34); g.closePath(); g.fill();
    g.strokeStyle = p.fg; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
  },
  fruit(g, w, h, p) {
    g.save(); g.translate(w / 2, h * 0.4); g.rotate(-0.5);
    g.fillStyle = p.accent; g.beginPath(); g.ellipse(0, 0, w * 0.3, w * 0.13, 0, 0, 7); g.fill();
    g.fillStyle = '#5a7a2a'; g.fillRect(w * 0.28, -5, 22, 8);
    g.fillStyle = 'rgba(90,50,10,.35)';
    for (let i = 0; i < 9; i++) g.fillRect(-w * 0.2 + rand() * w * 0.4, -10 + rand() * 20, 5, 3);
    g.restore();
  },
};

/** Needs the Fraunces and IBM Plex Mono fonts to be loaded. */
export const posterTexture = (p: Poster) =>
  canvasTexture(320, 448, (g, w, h) => {
    g.fillStyle = p.bg;
    g.fillRect(0, 0, w, h);
    ART[p.art](g, w, h, p);
    g.fillStyle = p.fg;
    g.textAlign = 'center';
    g.font = '800 40px Fraunces';
    g.fillText(p.title, w / 2, h * 0.84, w - 30);
    g.font = '500 14px "IBM Plex Mono"';
    g.fillText(p.sub, w / 2, h * 0.91, w - 30);
    speckle(g, w, h, 5000, 0.22);
  });
/** Handwritten neon sign. Needs the Caveat font. */
export const neonTexture = (text: string) =>
  canvasTexture(512, 160, (g, w, h) => {
    g.font = '700 92px Caveat';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#ff7a2a';
    g.shadowBlur = 26;
    g.fillStyle = '#fff1e0';
    g.fillText(text, w / 2, h / 2);
    g.fillText(text, w / 2, h / 2);
  });

/** Soft glowing dot for the embers. */
export const dotTexture = () =>
  canvasTexture(64, 64, (g, w) => {
    const gradient = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gradient.addColorStop(0, 'rgba(255,230,180,1)');
    gradient.addColorStop(0.35, 'rgba(255,170,80,.45)');
    gradient.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, w);
  });
