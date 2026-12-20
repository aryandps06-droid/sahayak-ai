export interface Palette {
  id: string;
  name: string;
  bg: string;
  flower: string;
  stem: string;
  flowerLine: string;
  type: string;
  core: string;
}

export const PALETTES: Palette[] = [
  {
    id: 'ember',
    name: 'Ember',
    bg: '#1C1C1B',
    flower: '#D9603A',
    stem: '#A8A08A',
    flowerLine: '#FFD0B8',
    type: '#F4EFE6',
    core: '#0E0B0A',
  },
  {
    id: 'night',
    name: 'Night',
    bg: '#0A1520',
    flower: '#F2502E',
    stem: '#6F8E9E',
    flowerLine: '#FFC2AE',
    type: '#FFFFFF',
    core: '#05080C',
  },
  {
    id: 'soft',
    name: 'Soft',
    bg: '#181F2C',
    flower: '#EB6F70',
    stem: '#8AA6A3',
    flowerLine: '#FFD6D2',
    type: '#FFFFFF',
    core: '#0B0E15',
  },
  {
    id: 'field',
    name: 'Field',
    bg: '#22301F',
    flower: '#E8643C',
    stem: '#B9C79A',
    flowerLine: '#FFD8C2',
    type: '#F6F1E6',
    core: '#0F160E',
  },
  {
    id: 'dusk',
    name: 'Dusk',
    bg: '#2A1E2E',
    flower: '#F07A5A',
    stem: '#B49AB8',
    flowerLine: '#FFD9CC',
    type: '#FFF4EE',
    core: '#140D16',
  },
  {
    id: 'clay',
    name: 'Clay',
    bg: '#3A2A22',
    flower: '#F28C5B',
    stem: '#C9B79C',
    flowerLine: '#FFE0CC',
    type: '#FFF6EC',
    core: '#1C130E',
  },
  {
    id: 'linen',
    name: 'Linen',
    bg: '#F1EBE0',
    flower: '#D9472B',
    stem: '#5E6B4E',
    flowerLine: '#FFD3C2',
    type: '#1E1B18',
    core: '#1E1B18',
  },
  {
    id: 'butter',
    name: 'Butter',
    bg: '#F6E7B8',
    flower: '#D8432C',
    stem: '#4F6B3A',
    flowerLine: '#FFCDB8',
    type: '#241D14',
    core: '#241D14',
  },
  {
    id: 'blush',
    name: 'Blush',
    bg: '#F4D6D0',
    flower: '#C83A30',
    stem: '#6E7F5C',
    flowerLine: '#FFE1DA',
    type: '#2A1A18',
    core: '#2A1A18',
  },
  {
    id: 'mono',
    name: 'Mono',
    bg: '#0B0B0C',
    flower: '#E9E4DA',
    stem: '#6B6B6B',
    flowerLine: '#0B0B0C',
    type: '#FFFFFF',
    core: '#0B0B0C',
  },
];

export function isLightBackground(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  return Number.isFinite(r) && r > 140;
}

export function getBarLineColor(palette: Palette): string {
  return isLightBackground(palette.bg)
    ? 'rgba(0, 0, 0, .22)'
    : 'rgba(255, 255, 255, .22)';
}

/** Seeded mulberry32 PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic float in [-1, 1] hashed from element id and boil frame index. */
export function hashFloat(id: number, frameIdx: number, salt: number): number {
  let h = (id * 374761393 + frameIdx * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  const inv = 1 - x;
  return 1 - inv * inv * inv;
}

export function leafSpring(tSec: number): number {
  if (tSec <= 0) return 0;
  return clamp(1 - Math.exp(-7 * tSec) * Math.cos(15 * tSec), 0, 1.35);
}

export function petalSpring(tSec: number): number {
  if (tSec <= 0) return 0;
  return clamp(1 - Math.exp(-8 * tSec) * Math.cos(14 * tSec), 0, 1.35);
}
