import {
  type Palette,
  clamp,
  easeOutCubic,
  hashFloat,
  leafSpring,
  mulberry32,
  petalSpring,
  smoothstep,
} from './palettes';

export interface Pt {
  x: number;
  y: number;
}

export type TipKind = 'poppy' | 'pod' | 'leaf' | 'curl' | 'none';
export type Layer = 0 | 1;

export interface WordParams {
  wordSeed: number;
  poppyChance: number;
  leafiness: number;
  lean: number;
  bloomScale: number;
  curviness: number;
  bridgeChance: number;
}

export interface HairSpec {
  id: number;
  u: number;
  angle: number;
  layer: Layer;
}

export interface LeafSpec {
  id: number;
  u: number;
  angle: number; // absolute angle in S-space
  len: number; // in S units
  bend: number;
  layer: Layer;
  atTip?: boolean;
  delayMs: number;
}

export interface PodSpec {
  id: number;
  u: number;
  angle: number;
  len: number; // in S units (0.11 - 0.16)
  layer: Layer;
  delayMs: number;
}

export interface PoppySpec {
  id: number;
  u: number;
  radius: number; // in S units (before px scale)
  rot: number;
  phase1: number;
  phase2: number;
  layer: Layer;
  delayMs: number;
  offsetX: number; // local offset in S units (used for twin)
  offsetY: number;
  // Smooth face vector updated on live canvas; optional static override in poster mode
  faceX: number;
  faceY: number;
  isCut?: boolean;
  // Computed world position each frame for butterfly targeting
  lastWorldX: number;
  lastWorldY: number;
  lastWorldR: number;
  lastOpenElapsedMs: number;
}

export interface StemSegment {
  startIdx: number;
  endIdx: number; // inclusive index into points
  layer: Layer;
}

export interface StemSpec {
  id: number;
  points: Pt[]; // normalized in S units relative to letter baseline center
  segments: StemSegment[];
  totalPts: number;
  delayMs: number;
  durationMs: number;
  widthFactor: number; // 1 for main, 0.82 for side branch
  tipKind: TipKind;
  hairs: HairSpec[];
  leaves: LeafSpec[];
  pod?: PodSpec;
  poppies: PoppySpec[];
  // Flags for special roles
  isBridge?: boolean;
  bridgeFrom?: Pt;
  bridgeToLocalInPrev?: Pt;
  bridgeBulge?: number;
  bridgeEndU?: number;
  isTendril?: boolean;
  isCutStem?: boolean;
  parentBranchId?: number;
}

export interface LetterNode {
  id: number;
  char: string;
  wordId: number;
  wordIndex: number;
  wordParams: WordParams;
  isSpace: boolean;
  createdAt: number;
  witherAt: number | null; // timestamp when backspace withered it
  cutAt: number | null; // timestamp when Space cut this letter
  cutSeed: number;
  isLastInWord: boolean;
  tendrilShownAt: number;
  tendrilRecoilAt: number | null;
  // Layout targets & smoothed coordinates
  w: number; // normalized glyph width (width at size 1)
  tx: number;
  ty: number;
  drawnX: number;
  drawnY: number;
  leanX: number;
  leanY: number;
  // Generated stems & side branches
  stems: StemSpec[];
  cutStems: StemSpec[];
}

export interface Butterfly {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  bornAt: number;
  targetLetterId: number | null;
  targetPoppyId: number | null;
  wanderX: number;
  wanderY: number;
  perched: boolean;
  perchedAt: number;
  leaving: boolean;
  seed: number;
}

export interface PlantedPoppy {
  id: number;
  x: number;
  y: number;
  bornAt: number;
  radiusNorm: number; // 0.24
  rot: number;
  phase1: number;
  phase2: number;
  faceX: number;
  faceY: number;
}

export interface LayoutResult {
  S: number;
  wrapped: boolean;
  lineCount: number;
}

export interface RenderTransformContext {
  // Returns displacement in px for a point relative to letter (h = height above baseline in S)
  deformPoint?: (
    letter: LetterNode,
    lx: number,
    ly: number,
    S: number,
    out: Pt,
  ) => void;
  // Optional extra rotation for leaves & poppies (in rad)
  extraElementRot?: (id: number) => number;
  // Override effective age (ms) for a stem/tip
  getLetterDrawTimes?: (
    letter: LetterNode,
    nowMs: number,
  ) => {
    elapsedSinceBornMs: number;
    witherScale: number;
    showTendril: boolean;
    visibleChar: boolean;
    visibleCut: boolean;
    cutElapsedMs: number;
  };
  // Static cursor/light point override in px (for Reach preset)
  overridePointer?: Pt | null;
  // Override global opacity/boil/sway flags
  disableBoil?: boolean;
  disableBirthSway?: boolean;
  boilTimeMs?: number;
  // Extra scripted butterfly list (e.g. Visitor preset)
  extraButterflies?: Array<{
    id: number;
    x: number;
    y: number;
    angle: number;
    open: number;
    size: number;
  }>;
  // Optional light dot to render (Reach preset)
  lightDisc?: { x: number; y: number; r: number; color: string } | null;
  // Override caret (used by Typed poster preset or hidden in exports)
  caretOverride?: { visible: boolean; x: number; y: number; height: number; width: number } | null;
}

export interface DrawSink {
  fillRect(x: number, y: number, w: number, h: number, color: string): void;
  fillText(
    text: string,
    x: number,
    y: number,
    sizePx: number,
    color: string,
    alpha?: number,
  ): void;
  fillSmoothClosedPath(pts: Pt[], color: string, alpha?: number): void;
  strokeSmoothOpenPath(pts: Pt[], width: number, color: string, alpha?: number): void;
  strokeQuad(
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    width: number,
    color: string,
    alpha?: number,
  ): void;
  strokeLine(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    width: number,
    color: string,
    alpha?: number,
  ): void;
  fillCircle(cx: number, cy: number, r: number, color: string, alpha?: number): void;
}

let globalIdCounter = 1;
export function nextElemId(): number {
  return globalIdCounter++;
}

export class GlyphWidthCache {
  private map = new Map<string, number>();
  private ctx: CanvasRenderingContext2D | null = null;

  private ensureCtx(): CanvasRenderingContext2D {
    if (!this.ctx) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      this.ctx = c.getContext('2d');
    }
    return this.ctx!;
  }

  clear(): void {
    this.map.clear();
  }

  measure(ch: string): number {
    const cached = this.map.get(ch);
    if (cached !== undefined) return cached;
    const ctx = this.ensureCtx();
    ctx.font = '600 100px "Playfair Display", Georgia, serif';
    let w = ctx.measureText(ch).width / 100;
    if (ch === ' ') {
      w = Math.max(0.24, w) * 1.4;
    } else if (w <= 0) {
      w = 0.55;
    }
    this.map.set(ch, w);
    return w;
  }
}

export function createWordParams(wordSeed: number): WordParams {
  const rng = mulberry32(wordSeed ^ 0x9e3779b9);
  return {
    wordSeed,
    poppyChance: 0.24 + rng() * (0.46 - 0.24),
    leafiness: 0.6 + rng() * 0.8,
    lean: -0.3 + rng() * 0.6,
    bloomScale: 0.85 + rng() * 0.45,
    curviness: 0.8 + rng() * 0.6,
    bridgeChance: Math.min(0.95, 0.45 + rng() * 0.35),
  };
}

function appendCurlSpiral(
  pts: Pt[],
  dirAngle: number,
  rng: () => number,
): Pt[] {
  const tip = pts[pts.length - 1];
  const prev = pts[pts.length - 2] ?? tip;
  const tan = Math.atan2(tip.y - prev.y, tip.x - prev.x) || dirAngle;
  const side = rng() < 0.5 ? -1 : 1;
  const r0 = 0.05 + rng() * 0.05; // 0.05 - 0.10
  const cx = tip.x + Math.cos(tan + (side * Math.PI) / 2) * r0;
  const cy = tip.y + Math.sin(tan + (side * Math.PI) / 2) * r0;
  const startAngle = tan - (side * Math.PI) / 2;
  const out = pts.slice();
  for (let k = 1; k <= 14; k++) {
    const f = k / 14;
    const a = startAngle + side * f * 1.6 * Math.PI * 2;
    const rk = r0 * (1 - 0.5 * f);
    out.push({
      x: cx + Math.cos(a) * rk,
      y: cy + Math.sin(a) * rk,
    });
  }
  return out;
}

function buildSegments(
  pts: Pt[],
  rng: () => number,
  initialLayer?: Layer,
): { segments: StemSegment[]; pointLayers: Layer[] } {
  const N = pts.length;
  const numCuts = 1 + Math.floor(rng() * 3); // 1 - 3
  const cuts: number[] = [];
  for (let i = 0; i < numCuts; i++) {
    const u = 0.15 + rng() * 0.7;
    cuts.push(Math.round(u * (N - 1)));
  }
  cuts.sort((a, b) => a - b);

  // Deduplicate close cuts
  const cleanCuts: number[] = [];
  for (const c of cuts) {
    if (c > 2 && c < N - 3 && (cleanCuts.length === 0 || c - cleanCuts[cleanCuts.length - 1] >= 3)) {
      cleanCuts.push(c);
    }
  }

  let curLayer: Layer = initialLayer !== undefined ? initialLayer : rng() < 0.5 ? 0 : 1;
  const segments: StemSegment[] = [];
  const pointLayers: Layer[] = new Array(N).fill(curLayer);

  let start = 0;
  for (const cut of cleanCuts) {
    const end = cut;
    segments.push({ startIdx: start, endIdx: end, layer: curLayer });
    for (let i = start; i <= end; i++) pointLayers[i] = curLayer;

    const hasGap = rng() < 0.3;
    const gapPts = hasGap ? Math.max(1, Math.round((0.02 + rng() * 0.03) * (N - 1))) : 0;
    curLayer = curLayer === 0 ? 1 : 0;
    start = Math.min(N - 2, cut + gapPts);
  }
  segments.push({ startIdx: start, endIdx: N - 1, layer: curLayer });
  for (let i = start; i < N; i++) pointLayers[i] = curLayer;

  return { segments, pointLayers };
}

function chooseTipKind(
  wp: WordParams,
  rng: () => number,
  forced?: TipKind,
  weights?: { poppy: number; pod: number; leaf: number; curl: number },
): TipKind {
  if (forced) return forced;
  if (weights) {
    const r = rng();
    if (r < weights.poppy) return 'poppy';
    if (r < weights.poppy + weights.pod) return 'pod';
    if (r < weights.poppy + weights.pod + weights.leaf) return 'leaf';
    return 'curl';
  }
  if (rng() < wp.poppyChance) return 'poppy';
  const r2 = rng();
  if (r2 < 0.45) return 'pod';
  if (r2 < 0.6) return 'leaf';
  return 'curl';
}

function makeVineStem(params: {
  wp: WordParams;
  rng: () => number;
  base: Pt;
  dir: number;
  length: number;
  delayMs: number;
  durationMs?: number;
  widthFactor?: number;
  isBranch?: boolean;
  forcedTip?: TipKind;
  tipWeights?: { poppy: number; pod: number; leaf: number; curl: number };
  initialLayer?: Layer;
  allowFork?: boolean;
  letterWidth: number;
}): { stem: StemSpec; branch?: StemSpec } {
  const {
    wp,
    rng,
    base,
    dir,
    length,
    delayMs,
    widthFactor = 1,
    isBranch = false,
    forcedTip,
    tipWeights,
    initialLayer,
    allowFork = true,
    letterWidth,
  } = params;

  const tipKind = chooseTipKind(wp, rng, forcedTip, tipWeights);
  const steps = 40;
  const ds = length / steps;
  const amp = (0.35 + rng() * 0.45) * wp.curviness;
  const waves = 1 + rng() * 1.6;
  const bend = -0.6 + rng() * 1.2;
  const phase = rng() * Math.PI * 2;

  let pts: Pt[] = [{ x: base.x, y: base.y }];
  let x = base.x;
  let y = base.y;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const heading = dir + bend * u + amp * Math.sin(u * Math.PI * waves + phase) * Math.min(1, 3 * u);
    x += Math.cos(heading) * ds;
    y += Math.sin(heading) * ds;
    pts.push({ x, y });
  }

  if (tipKind === 'curl') {
    pts = appendCurlSpiral(pts, dir, rng);
  }

  const { segments, pointLayers } = buildSegments(pts, rng, initialLayer);
  const drawDuration = params.durationMs ?? Math.max(320, length * 620);

  // Hairs: 0 - 2
  const hairCount = Math.floor(rng() * 3);
  const hairs: HairSpec[] = [];
  for (let i = 0; i < hairCount; i++) {
    const u = 0.18 + rng() * 0.68;
    const idx = Math.min(pts.length - 2, Math.max(1, Math.round(u * (steps - 1))));
    const tan = Math.atan2(pts[idx + 1].y - pts[idx - 1].y, pts[idx + 1].x - pts[idx - 1].x);
    const side = rng() < 0.5 ? 1 : -1;
    hairs.push({
      id: nextElemId(),
      u,
      angle: tan + side * 2.5,
      layer: pointLayers[idx],
    });
  }

  // Leaves: 0 - 3 along stem (count floor(random * 2.8 * leafiness), clamped 0..3)
  const leafCount = clamp(Math.floor(rng() * 2.8 * wp.leafiness), 0, 3);
  const leaves: LeafSpec[] = [];
  let leafSide = rng() < 0.5 ? 1 : -1;
  for (let i = 0; i < leafCount; i++) {
    const u = 0.25 + ((i + rng() * 0.65) / Math.max(1, leafCount)) * 0.6;
    const idx = Math.min(pts.length - 2, Math.max(1, Math.round(u * (steps - 1))));
    const tan = Math.atan2(pts[idx + 1].y - pts[idx - 1].y, pts[idx + 1].x - pts[idx - 1].x);
    const off = 0.55 + rng() * 0.5;
    const len = (0.14 + rng() * 0.2) * (isBranch ? 0.8 : 1);
    leaves.push({
      id: nextElemId(),
      u,
      angle: tan + leafSide * off,
      len,
      bend: (rng() - 0.5) * 0.8,
      layer: pointLayers[idx],
      delayMs: delayMs + u * drawDuration,
    });
    leafSide *= -1;
  }

  const tipIdx = pts.length - 1;
  const tipPrevIdx = Math.max(0, tipIdx - 2);
  const tipTan = Math.atan2(pts[tipIdx].y - pts[tipPrevIdx].y, pts[tipIdx].x - pts[tipPrevIdx].x);
  const tipDelay = delayMs + drawDuration * 0.8;
  const tipLayer = pointLayers[tipIdx];

  let pod: PodSpec | undefined;
  const poppies: PoppySpec[] = [];

  if (tipKind === 'leaf') {
    leaves.push({
      id: nextElemId(),
      u: 1,
      angle: tipTan,
      len: 0.16 + rng() * 0.16,
      bend: (rng() - 0.5) * 0.6,
      layer: tipLayer,
      atTip: true,
      delayMs: tipDelay,
    });
  } else if (tipKind === 'pod') {
    pod = {
      id: nextElemId(),
      u: 1,
      angle: tipTan,
      len: 0.11 + rng() * 0.05,
      layer: tipLayer,
      delayMs: tipDelay,
    };
  } else if (tipKind === 'poppy') {
    const pPt = pts[tipIdx];
    const overBody =
      pPt.y >= -0.78 &&
      pPt.y <= 0.05 &&
      Math.abs(pPt.x) <= letterWidth * 0.5;
    const poppyLayer: Layer = overBody
      ? rng() < 0.78
        ? 0
        : 1
      : rng() < 0.6
        ? 1
        : 0;
    const radius = (0.17 + rng() * 0.16) * wp.bloomScale * (isBranch ? 0.75 : 1);
    poppies.push({
      id: nextElemId(),
      u: 1,
      radius,
      rot: -0.5 + rng() * 1.0,
      phase1: rng() * Math.PI * 2,
      phase2: rng() * Math.PI * 2,
      layer: poppyLayer,
      delayMs: tipDelay,
      offsetX: 0,
      offsetY: 0,
      faceX: 0,
      faceY: 0,
      lastWorldX: 0,
      lastWorldY: 0,
      lastWorldR: 0,
      lastOpenElapsedMs: 0,
    });

    // 10% chance of smaller twin beside it, 120 ms later
    if (rng() < 0.1) {
      const twinSide = rng() < 0.5 ? -1 : 1;
      const twinScale = 0.6 + rng() * 0.3;
      const twinR = radius * twinScale;
      const dist = radius * 0.95 + twinR * 0.75;
      const twinAng = tipTan + twinSide * (1.0 + rng() * 0.5);
      poppies.push({
        id: nextElemId(),
        u: 1,
        radius: twinR,
        rot: -0.5 + rng() * 1.0,
        phase1: rng() * Math.PI * 2,
        phase2: rng() * Math.PI * 2,
        layer: poppyLayer,
        delayMs: tipDelay + 120,
        offsetX: Math.cos(twinAng) * dist,
        offsetY: Math.sin(twinAng) * dist,
        faceX: 0,
        faceY: 0,
        lastWorldX: 0,
        lastWorldY: 0,
        lastWorldR: 0,
        lastOpenElapsedMs: 0,
      });
    }
  }

  const stem: StemSpec = {
    id: nextElemId(),
    points: pts,
    segments,
    totalPts: pts.length,
    delayMs,
    durationMs: drawDuration,
    widthFactor,
    tipKind,
    hairs,
    leaves,
    pod,
    poppies,
  };

  let branch: StemSpec | undefined;
  if (!isBranch && allowFork && tipKind !== 'curl' && rng() < 0.3) {
    const forkU = 0.35 + rng() * 0.35;
    const forkIdx = Math.min(steps - 2, Math.max(2, Math.round(forkU * steps)));
    const forkBase = pts[forkIdx];
    const forkTan = Math.atan2(
      pts[forkIdx + 1].y - pts[forkIdx - 1].y,
      pts[forkIdx + 1].x - pts[forkIdx - 1].x,
    );
    const forkSide = rng() < 0.5 ? -1 : 1;
    const forkDir = forkTan + forkSide * (0.45 + rng() * 0.45);
    const forkLen = length * (0.35 + rng() * 0.2);
    const res = makeVineStem({
      wp,
      rng,
      base: forkBase,
      dir: forkDir,
      length: forkLen,
      delayMs: delayMs + forkU * drawDuration,
      widthFactor: 0.82,
      isBranch: true,
      initialLayer: pointLayers[forkIdx],
      allowFork: false,
      letterWidth,
    });
    res.stem.parentBranchId = stem.id;
    branch = res.stem;
  }

  return { stem, branch };
}

function makeBridgeStem(
  wp: WordParams,
  rng: () => number,
  letterWidth: number,
  prevLetterWidth: number,
): StemSpec {
  const from: Pt = {
    x: (rng() - 0.5) * 0.55 * letterWidth,
    y: -0.05 - rng() * 0.55,
  };
  const toLocalInPrev: Pt = {
    x: (rng() - 0.5) * 0.55 * prevLetterWidth,
    y: -0.05 - rng() * 0.55,
  };
  const bulgeSign = rng() < 0.5 ? -1 : 1;
  const bulge = bulgeSign * (0.4 + rng() * 0.4);
  const endU = rng() < 0.45 ? 0.7 + rng() * 0.2 : 1.0;

  // Compute initial sample points assuming nominal neighbor separation
  const sep = -0.5 * (letterWidth + prevLetterWidth);
  const pts = sampleBridgePoints(from, { x: sep + toLocalInPrev.x, y: toLocalInPrev.y }, bulge, endU);
  const tipKind = chooseTipKind(wp, rng, undefined, {
    curl: 0.5,
    leaf: 0.25,
    poppy: 0.25,
    pod: 0,
  });
  const finalPts = tipKind === 'curl' ? appendCurlSpiral(pts, Math.PI, rng) : pts;
  const { segments, pointLayers } = buildSegments(finalPts, rng);
  const drawDuration = Math.max(320, 0.7 * 620);
  const delayMs = 90;

  const tipIdx = finalPts.length - 1;
  const tipPrevIdx = Math.max(0, tipIdx - 2);
  const tipTan = Math.atan2(
    finalPts[tipIdx].y - finalPts[tipPrevIdx].y,
    finalPts[tipIdx].x - finalPts[tipPrevIdx].x,
  );
  const tipLayer = pointLayers[tipIdx];
  const tipDelay = delayMs + drawDuration * 0.8;

  const leaves: LeafSpec[] = [];
  const poppies: PoppySpec[] = [];
  if (tipKind === 'leaf') {
    leaves.push({
      id: nextElemId(),
      u: 1,
      angle: tipTan,
      len: 0.16 + rng() * 0.16,
      bend: (rng() - 0.5) * 0.5,
      layer: tipLayer,
      atTip: true,
      delayMs: tipDelay,
    });
  } else if (tipKind === 'poppy') {
    const radius = (0.17 + rng() * 0.16) * wp.bloomScale;
    poppies.push({
      id: nextElemId(),
      u: 1,
      radius,
      rot: -0.5 + rng() * 1.0,
      phase1: rng() * Math.PI * 2,
      phase2: rng() * Math.PI * 2,
      layer: tipLayer,
      delayMs: tipDelay,
      offsetX: 0,
      offsetY: 0,
      faceX: 0,
      faceY: 0,
      lastWorldX: 0,
      lastWorldY: 0,
      lastWorldR: 0,
      lastOpenElapsedMs: 0,
    });
  }

  return {
    id: nextElemId(),
    points: finalPts,
    segments,
    totalPts: finalPts.length,
    delayMs,
    durationMs: drawDuration,
    widthFactor: 1,
    tipKind,
    hairs: [],
    leaves,
    poppies,
    isBridge: true,
    bridgeFrom: from,
    bridgeToLocalInPrev: toLocalInPrev,
    bridgeBulge: bulge,
    bridgeEndU: endU,
  };
}

function sampleBridgePoints(
  from: Pt,
  toRel: Pt,
  bulge: number,
  endU: number,
): Pt[] {
  const mx = (from.x + toRel.x) * 0.5;
  const my = (from.y + toRel.y) * 0.5 + bulge;
  const cp1: Pt = { x: from.x * 0.4 + mx * 0.6, y: my };
  const cp2: Pt = { x: toRel.x * 0.4 + mx * 0.6, y: my };
  const steps = 40;
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * endU;
    const mt = 1 - t;
    pts.push({
      x:
        mt * mt * mt * from.x +
        3 * mt * mt * t * cp1.x +
        3 * mt * t * t * cp2.x +
        t * t * t * toRel.x,
      y:
        mt * mt * mt * from.y +
        3 * mt * mt * t * cp1.y +
        3 * mt * t * t * cp2.y +
        t * t * t * toRel.y,
    });
  }
  return pts;
}

export function generateLetterStems(
  letter: LetterNode,
  prevLetter: LetterNode | null,
): void {
  if (letter.isSpace) return;
  const rng = mulberry32((letter.wordParams.wordSeed ^ ((letter.wordIndex + 1) * 2654435761)) >>> 0);
  const wp = letter.wordParams;
  const w = letter.w;
  const stems: StemSpec[] = [];

  // 1st upward stem (always ends in a poppy on the first letter of every word)
  const up1 = makeVineStem({
    wp,
    rng,
    base: { x: (rng() - 0.5) * 0.7 * w, y: -rng() * 0.3 },
    dir: -Math.PI / 2 + wp.lean / 2 + (rng() - 0.5) * 0.7,
    length: 0.6 + rng() * 0.5,
    delayMs: 40,
    forcedTip: letter.wordIndex === 0 ? 'poppy' : undefined,
    letterWidth: w,
  });
  stems.push(up1.stem);
  if (up1.branch) stems.push(up1.branch);

  // 2nd upward stem with probability 0.45
  if (rng() < 0.45) {
    const up2 = makeVineStem({
      wp,
      rng,
      base: { x: (rng() - 0.5) * 0.7 * w, y: -rng() * 0.3 },
      dir: -Math.PI / 2 + wp.lean / 2 + (rng() - 0.5) * 0.7,
      length: 0.6 + rng() * 0.5,
      delayMs: 170,
      letterWidth: w,
    });
    stems.push(up2.stem);
    if (up2.branch) stems.push(up2.branch);
  }

  // 40% chance of a downward stem
  if (rng() < 0.4) {
    const down = makeVineStem({
      wp,
      rng,
      base: { x: (rng() - 0.5) * 0.7 * w, y: -0.1 - rng() * 0.35 },
      dir: Math.PI / 2 + (rng() - 0.5) * 0.8,
      length: 0.35 + rng() * 0.35,
      delayMs: 160,
      letterWidth: w,
    });
    stems.push(down.stem);
    if (down.branch) stems.push(down.branch);
  }

  // Bridge to previous letter in same word
  if (
    letter.wordIndex > 0 &&
    prevLetter &&
    !prevLetter.isSpace &&
    rng() < wp.bridgeChance
  ) {
    stems.push(makeBridgeStem(wp, rng, w, prevLetter.w));
  }

  // First letter of word also grows a side curl pointing left
  if (letter.wordIndex === 0) {
    const leftCurl = makeVineStem({
      wp,
      rng,
      base: { x: -0.3 * w, y: -0.18 - rng() * 0.32 },
      dir: Math.PI + (rng() - 0.5) * 0.6,
      length: 0.45 + rng() * 0.3,
      delayMs: 120,
      forcedTip: 'curl',
      allowFork: false,
      letterWidth: w,
    });
    stems.push(leftCurl.stem);
  }

  // Hidden tendril curl (shown only while last letter of its word)
  const tendril = makeVineStem({
    wp,
    rng,
    base: { x: 0.25 * w, y: -0.18 - rng() * 0.3 },
    dir: (rng() - 0.5) * 1.4, // +-0.7 rad sideways
    length: 0.45 + rng() * 0.25,
    delayMs: 150,
    durationMs: 450,
    forcedTip: 'curl',
    allowFork: false,
    letterWidth: w,
  });
  tendril.stem.isTendril = true;
  stems.push(tendril.stem);

  letter.stems = stems;
}

export function generateSpaceCutBlooms(letter: LetterNode, cutSeed: number): void {
  const rng = mulberry32(cutSeed);
  const count = 1 + Math.floor(rng() * 3); // 1 - 3
  const stems: StemSpec[] = [];
  for (let i = 0; i < count; i++) {
    const fan = -Math.PI / 4 + ((i - (count - 1) / 2) * 0.42 + (rng() - 0.5) * 0.25);
    const forcedTip: TipKind = i === 0 ? 'poppy' : rng() < 0.5 ? 'poppy' : 'pod';
    const res = makeVineStem({
      wp: letter.wordParams,
      rng,
      base: { x: (0.15 + rng() * 0.22) * letter.w, y: -0.12 - rng() * 0.32 },
      dir: fan,
      length: 0.4 + rng() * 0.45,
      delayMs: i * 55,
      forcedTip,
      allowFork: false,
      letterWidth: letter.w,
    });
    res.stem.isCutStem = true;
    for (const p of res.stem.poppies) p.isCut = true;
    stems.push(res.stem);
  }
  letter.cutStems = stems;
}

export function layoutLetters(
  letters: LetterNode[],
  W: number,
  H: number,
  cache: GlyphWidthCache,
  prevWrapped: boolean,
  snap: boolean,
  reservedBottomPx = 0,
): LayoutResult {
  const live = letters.filter((l) => l.witherAt === null);
  for (const l of letters) {
    l.w = cache.measure(l.char);
  }

  const availH = Math.max(180, H - reservedBottomPx);
  const centerY = availH * 0.5;
  const maxW = (W < 600 ? 0.68 : 0.8) * W;
  const S0 = 0.28 * availH;

  if (live.length === 0) {
    return { S: S0, wrapped: false, lineCount: 1 };
  }

  // Trim trailing spaces for centering total width
  let trimmedLen = live.length;
  while (trimmedLen > 0 && live[trimmedLen - 1].isSpace) trimmedLen--;
  let totalW1 = 0;
  for (let i = 0; i < trimmedLen; i++) totalW1 += live[i].w;
  if (totalW1 <= 0) totalW1 = 0.3;

  let S = Math.min(S0, maxW / totalW1);
  const words = splitLiveIntoWordGroups(live);
  const hasMultipleWords = words.filter((g) => !g.isSpace).length >= 2;
  const wrapThreshold = (prevWrapped ? 0.14 : 0.1) * availH;

  let finalLines: LetterNode[][] = [live];
  let wrapped = false;

  if (hasMultipleWords && S < wrapThreshold) {
    const greedyWrap = (size: number): LetterNode[][] | null => {
      const lines: LetterNode[][] = [];
      let curLine: LetterNode[] = [];
      let curWidth = 0;
      for (const grp of words) {
        const gw = grp.width * size;
        if (grp.isSpace) {
          if (curLine.length > 0) {
            curLine.push(...grp.letters);
            curWidth += gw;
          }
          continue;
        }
        if (gw > maxW) return null;
        if (curLine.length === 0 || curWidth + gw <= maxW) {
          curLine.push(...grp.letters);
          curWidth += gw;
        } else {
          lines.push(curLine);
          curLine = [...grp.letters];
          curWidth = gw;
        }
      }
      if (curLine.length > 0) lines.push(curLine);
      if (lines.length * 2.1 * size > 0.82 * availH) return null;
      return lines;
    };

    let lo = 0.03 * availH;
    let hi = 0.15 * availH;
    let bestLines: LetterNode[][] | null = null;
    let bestS = lo;

    for (let it = 0; it < 22; it++) {
      const mid = (lo + hi) * 0.5;
      const attempt = greedyWrap(mid);
      if (attempt) {
        bestS = mid;
        bestLines = attempt;
        lo = mid;
      } else {
        hi = mid;
      }
    }

    if (bestLines) {
      S = bestS;
      finalLines = bestLines;
      wrapped = true;
    }
  }

  const lineHeight = 2.1 * S;
  const n = finalLines.length;

  for (let k = 0; k < n; k++) {
    const line = finalLines[k];
    let trimEnd = line.length;
    while (trimEnd > 0 && line[trimEnd - 1].isSpace) trimEnd--;
    let lineW1 = 0;
    for (let i = 0; i < trimEnd; i++) lineW1 += line[i].w;
    const lineWidthPx = lineW1 * S;
    let cursorX = W * 0.5 - lineWidthPx * 0.5;
    const baselineY = centerY + (k - (n - 1) * 0.5) * lineHeight + 0.33 * S;

    for (const letter of line) {
      const lwPx = letter.w * S;
      letter.tx = cursorX + lwPx * 0.5;
      letter.ty = baselineY;
      if (snap || (letter.drawnX === 0 && letter.drawnY === 0)) {
        letter.drawnX = letter.tx;
        letter.drawnY = letter.ty;
      }
      cursorX += lwPx;
    }
  }

  return { S, wrapped, lineCount: n };
}

function splitLiveIntoWordGroups(
  live: LetterNode[],
): Array<{ isSpace: boolean; letters: LetterNode[]; width: number }> {
  const groups: Array<{ isSpace: boolean; letters: LetterNode[]; width: number }> = [];
  for (const l of live) {
    const prev = groups[groups.length - 1];
    if (l.isSpace) {
      groups.push({ isSpace: true, letters: [l], width: l.w });
    } else if (prev && !prev.isSpace && prev.letters[0].wordId === l.wordId) {
      prev.letters.push(l);
      prev.width += l.w;
    } else {
      groups.push({ isSpace: false, letters: [l], width: l.w });
    }
  }
  return groups;
}

export function createCanvasSink(ctx: CanvasRenderingContext2D): DrawSink {
  return {
    fillRect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    },
    fillText(text, x, y, sizePx, color, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.font = `600 ${sizePx}px "Playfair Display", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(text, x, y);
      ctx.restore();
    },
    fillSmoothClosedPath(pts, color, alpha = 1) {
      const N = pts.length;
      if (N < 3) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      const m0x = (pts[N - 1].x + pts[0].x) * 0.5;
      const m0y = (pts[N - 1].y + pts[0].y) * 0.5;
      ctx.moveTo(m0x, m0y);
      for (let i = 0; i < N; i++) {
        const p = pts[i];
        const next = pts[(i + 1) % N];
        ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) * 0.5, (p.y + next.y) * 0.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
    strokeSmoothOpenPath(pts, width, color, alpha = 1) {
      const N = pts.length;
      if (N < 2 || width <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      if (N === 2) {
        ctx.lineTo(pts[1].x, pts[1].y);
      } else {
        for (let i = 1; i < N - 1; i++) {
          ctx.quadraticCurveTo(
            pts[i].x,
            pts[i].y,
            (pts[i].x + pts[i + 1].x) * 0.5,
            (pts[i].y + pts[i + 1].y) * 0.5,
          );
        }
        ctx.lineTo(pts[N - 1].x, pts[N - 1].y);
      }
      ctx.stroke();
      ctx.restore();
    },
    strokeQuad(x0, y0, cx, cy, x1, y1, width, color, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
      ctx.restore();
    },
    strokeLine(x0, y0, x1, y1, width, color, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
    },
    fillCircle(cx, cy, r, color, alpha = 1) {
      if (r <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },
  };
}

function fmt(n: number): string {
  return n.toFixed(2);
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createSvgSink(W: number, H: number): {
  sink: DrawSink;
  buildSvg: () => string;
} {
  const parts: string[] = [];

  const sink: DrawSink = {
    fillRect(x, y, w, h, color) {
      parts.push(`<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" fill="${color}"/>`);
    },
    fillText(text, x, y, sizePx, color, alpha = 1) {
      const op = alpha < 0.999 ? ` fill-opacity="${fmt(alpha)}"` : '';
      parts.push(
        `<text x="${fmt(x)}" y="${fmt(y)}" fill="${color}"${op} font-family="&quot;Playfair Display&quot;, Georgia, serif" font-weight="600" font-size="${fmt(sizePx)}" text-anchor="middle">${escapeXml(text)}</text>`,
      );
    },
    fillSmoothClosedPath(pts, color, alpha = 1) {
      const N = pts.length;
      if (N < 3) return;
      const m0x = (pts[N - 1].x + pts[0].x) * 0.5;
      const m0y = (pts[N - 1].y + pts[0].y) * 0.5;
      let d = `M${fmt(m0x)} ${fmt(m0y)}`;
      for (let i = 0; i < N; i++) {
        const p = pts[i];
        const next = pts[(i + 1) % N];
        d += `Q${fmt(p.x)} ${fmt(p.y)} ${fmt((p.x + next.x) * 0.5)} ${fmt((p.y + next.y) * 0.5)}`;
      }
      d += 'Z';
      const op = alpha < 0.999 ? ` fill-opacity="${fmt(alpha)}"` : '';
      parts.push(`<path d="${d}" fill="${color}"${op}/>`);
    },
    strokeSmoothOpenPath(pts, width, color, alpha = 1) {
      const N = pts.length;
      if (N < 2 || width <= 0) return;
      let d = `M${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
      if (N === 2) {
        d += `L${fmt(pts[1].x)} ${fmt(pts[1].y)}`;
      } else {
        for (let i = 1; i < N - 1; i++) {
          d += `Q${fmt(pts[i].x)} ${fmt(pts[i].y)} ${fmt((pts[i].x + pts[i + 1].x) * 0.5)} ${fmt((pts[i].y + pts[i + 1].y) * 0.5)}`;
        }
        d += `L${fmt(pts[N - 1].x)} ${fmt(pts[N - 1].y)}`;
      }
      const op = alpha < 0.999 ? ` stroke-opacity="${fmt(alpha)}"` : '';
      parts.push(
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="${fmt(width)}" stroke-linecap="round" stroke-linejoin="round"${op}/>`,
      );
    },
    strokeQuad(x0, y0, cx, cy, x1, y1, width, color, alpha = 1) {
      const op = alpha < 0.999 ? ` stroke-opacity="${fmt(alpha)}"` : '';
      parts.push(
        `<path d="M${fmt(x0)} ${fmt(y0)}Q${fmt(cx)} ${fmt(cy)} ${fmt(x1)} ${fmt(y1)}" fill="none" stroke="${color}" stroke-width="${fmt(width)}" stroke-linecap="round"${op}/>`,
      );
    },
    strokeLine(x0, y0, x1, y1, width, color, alpha = 1) {
      const op = alpha < 0.999 ? ` stroke-opacity="${fmt(alpha)}"` : '';
      parts.push(
        `<line x1="${fmt(x0)}" y1="${fmt(y0)}" x2="${fmt(x1)}" y2="${fmt(y1)}" stroke="${color}" stroke-width="${fmt(width)}" stroke-linecap="round"${op}/>`,
      );
    },
    fillCircle(cx, cy, r, color, alpha = 1) {
      if (r <= 0) return;
      const op = alpha < 0.999 ? ` fill-opacity="${fmt(alpha)}"` : '';
      parts.push(
        `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r)}" fill="${color}"${op}/>`,
      );
    },
  };

  return {
    sink,
    buildSvg() {
      return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fmt(W)} ${fmt(H)}" width="${Math.round(W)}" height="${Math.round(H)}">\n${parts.join('\n')}\n</svg>\n`;
    },
  };
}

function getBoil(
  id: number,
  boilIdx: number,
  S: number,
  disableBoil: boolean,
): { dx: number; dy: number; drot: number } {
  if (disableBoil) return { dx: 0, dy: 0, drot: 0 };
  const maxD = Math.max(0.8, 0.01 * S);
  return {
    dx: hashFloat(id, boilIdx, 1) * maxD,
    dy: hashFloat(id, boilIdx, 2) * maxD,
    drot: hashFloat(id, boilIdx, 3) * 0.035,
  };
}

function drawFeatheryLeaf(
  sink: DrawSink,
  palette: Palette,
  cx: number,
  cy: number,
  angle: number,
  L: number,
  bend: number,
  alpha: number,
): void {
  if (L <= 0.6) return;
  const ptsPerSide = 44;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const nx = -sinA;
  const ny = cosA;

  const leftPts: Pt[] = [];
  const rightPts: Pt[] = [];
  const spinePts: Pt[] = [];

  for (let i = 0; i <= ptsPerSide; i++) {
    const u = i / ptsPerSide;
    const spineOffset = bend * 0.15 * L * Math.sin(Math.PI * u);
    const sx = cx + cosA * (u * L) + nx * spineOffset;
    const sy = cy + sinA * (u * L) + ny * spineOffset;
    spinePts.push({ x: sx, y: sy });

    const env = Math.sin(Math.PI * Math.pow(u, 0.8));

    const tL = (u * 5.5) % 1;
    const toothL = tL < 0.7 ? tL / 0.7 : (1 - tL) / 0.3;
    const wL = 0.3 * L * env * (0.28 + 0.72 * toothL);

    const tR = (u * 5.5 + 0.09) % 1;
    const toothR = tR < 0.7 ? tR / 0.7 : (1 - tR) / 0.3;
    const wR = 0.3 * L * env * (0.28 + 0.72 * toothR);

    leftPts.push({ x: sx + nx * wL, y: sy + ny * wL });
    rightPts.push({ x: sx - nx * wR, y: sy - ny * wR });
  }

  const outline: Pt[] = [...leftPts, ...rightPts.slice().reverse()];
  sink.fillSmoothClosedPath(outline, palette.stem, alpha);

  // Centre vein from 5% to 85%
  const i0 = Math.round(0.05 * ptsPerSide);
  const i1 = Math.round(0.85 * ptsPerSide);
  const veinPts = spinePts.slice(i0, i1 + 1);
  sink.strokeSmoothOpenPath(veinPts, Math.max(0.7, 0.022 * L), palette.bg, alpha);
}

function drawSeedPod(
  sink: DrawSink,
  palette: Palette,
  cx: number,
  cy: number,
  angle: number,
  L: number,
  alpha: number,
): void {
  if (L <= 0.8) return;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const nx = -sinA;
  const ny = cosA;

  const toWorld = (ax: number, ay: number): Pt => ({
    x: cx + cosA * ax + nx * ay,
    y: cy + sinA * ax + ny * ay,
  });

  // Oval capsule centred at 0.55L (radii 0.55L along, 0.44L across)
  const capPts: Pt[] = [];
  for (let i = 0; i < 20; i++) {
    const th = (i / 20) * Math.PI * 2;
    capPts.push(toWorld(0.55 * L + Math.cos(th) * 0.55 * L, Math.sin(th) * 0.44 * L));
  }
  sink.fillSmoothClosedPath(capPts, palette.stem, alpha);

  // Crown disc at 1.12L (0.1L by 0.36L)
  const crownPts: Pt[] = [];
  for (let i = 0; i < 16; i++) {
    const th = (i / 16) * Math.PI * 2;
    crownPts.push(toWorld(1.12 * L + Math.cos(th) * 0.1 * L, Math.sin(th) * 0.36 * L));
  }
  sink.fillSmoothClosedPath(crownPts, palette.stem, alpha);

  // 5 crown rays from 1.06L fanning to 1.24L
  const rayW = Math.max(0.7, 0.05 * L);
  for (let k = -2; k <= 2; k++) {
    const p0 = toWorld(1.06 * L, k * 0.11 * L);
    const p1 = toWorld(1.24 * L, k * 0.17 * L);
    sink.strokeLine(p0.x, p0.y, p1.x, p1.y, rayW, palette.stem, alpha);
  }

  // Three thin rib lines in background colour
  const ribW = Math.max(0.7, 0.045 * L);
  for (const frac of [-0.22, 0, 0.22]) {
    const p0 = toWorld(0.12 * L, frac * 0.5 * L);
    const pc = toWorld(0.55 * L, frac * 1.15 * L);
    const p1 = toWorld(0.98 * L, frac * 0.65 * L);
    sink.strokeQuad(p0.x, p0.y, pc.x, pc.y, p1.x, p1.y, ribW, palette.bg, alpha);
  }
}

const PETAL_DEFS = [
  { cx: -0.42, cy: -0.24, rx: 0.6, ry: 0.56, angle: -0.4, depth: 0, delay: 0 },
  { cx: 0.44, cy: -0.22, rx: 0.6, ry: 0.56, angle: 0.4, depth: 0, delay: 85 },
  { cx: -0.38, cy: 0.24, rx: 0.6, ry: 0.5, angle: 0.3, depth: 0.12, delay: 170 },
  { cx: 0.4, cy: 0.26, rx: 0.6, ry: 0.5, angle: -0.3, depth: 0.12, delay: 255 },
] as const;

export function drawPoppy(
  sink: DrawSink,
  palette: Palette,
  cx: number,
  cy: number,
  R: number,
  baseRot: number,
  phase1: number,
  phase2: number,
  elapsedMs: number,
  faceX: number,
  faceY: number,
  reducedMotion: boolean,
  alpha: number,
): void {
  if (R <= 1 || elapsedMs < 0) return;

  const faceMag = Math.hypot(faceX, faceY);
  const faceAngle = faceMag > 0.0001 ? Math.atan2(faceY, faceX) : 0;
  const squashFactor = 1 - 0.28 * Math.min(1, faceMag);
  const rot = baseRot + 0.22 * faceX;

  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const cosFA = Math.cos(faceAngle);
  const sinFA = Math.sin(faceAngle);

  const transformLocal = (lx: number, ly: number, depth: number): Pt => {
    // Rotate by flower rot
    let rx = lx * cosR - ly * sinR;
    let ry = lx * sinR + ly * cosR;
    // Squash along faceAngle if turning
    if (faceMag > 0.001) {
      const fx = rx * cosFA + ry * sinFA;
      const fy = -rx * sinFA + ry * cosFA;
      const sfx = fx * squashFactor;
      rx = sfx * cosFA - fy * sinFA;
      ry = sfx * sinFA + fy * cosFA;
    }
    // Lift inner layers toward pointer by depth
    rx += faceX * R * depth * 0.55;
    ry += faceY * R * depth * 0.55;
    return { x: cx + rx, y: cy + ry };
  };

  for (let pIdx = 0; pIdx < 4; pIdx++) {
    const def = PETAL_DEFS[pIdx];
    const ptSec = (elapsedMs - def.delay) / 1000;
    const s = reducedMotion ? 1 : petalSpring(ptSec);
    if (s <= 0.01) continue;

    // Starts rotated 0.5 rad outward, settling as s -> 1
    const basePx = 0;
    const basePy = 0.45 * R;
    const openSpin = (1 - Math.min(1, s)) * 0.5 * (def.cx < 0 ? -1 : 1);
    const cosSpin = Math.cos(openSpin);
    const sinSpin = Math.sin(openSpin);
    const cosPA = Math.cos(def.angle);
    const sinPA = Math.sin(def.angle);

    const pts: Pt[] = [];
    for (let k = 0; k < 34; k++) {
      const th = (k / 34) * Math.PI * 2;
      const crinkle =
        1 +
        0.045 * Math.sin(5 * th + phase1 + pIdx) +
        0.03 * Math.sin(9 * th + phase2) +
        0.012 * Math.sin(15 * th + 2 * pIdx);
      const ex = Math.cos(th) * def.rx * R * crinkle;
      const ey = Math.sin(th) * def.ry * R * crinkle;
      // Rotate ellipse by petal angle around petal center
      const px = def.cx * R + (ex * cosPA - ey * sinPA);
      const py = def.cy * R + (ex * sinPA + ey * cosPA);
      // Scale from base point (0, 0.45R) and rotate by openSpin
      const vx = (px - basePx) * s;
      const vy = (py - basePy) * s;
      const lx = basePx + (vx * cosSpin - vy * sinSpin);
      const ly = basePy + (vx * sinSpin + vy * cosSpin);
      pts.push(transformLocal(lx, ly, def.depth));
    }

    sink.fillSmoothClosedPath(pts, palette.flower, alpha);

    // Petal lines (only when R >= 10, after spring passes 0.4)
    if (R >= 10 && s > 0.4) {
      const lineProg = clamp((s - 0.4) / 0.5, 0, 1);
      if (lineProg > 0.01) {
        const pcx = def.cx * R;
        const pcy = def.cy * R;
        const baseDir = Math.atan2(pcy, pcx);
        const distCenter = Math.hypot(pcx, pcy);
        const pRad = (def.rx + def.ry) * 0.5 * R;
        const offsets = [-0.32, 0.05, 0.36];
        const widthMults = [0.75, 0.9, 0.75];

        for (let l = 0; l < 3; l++) {
          const ang = baseDir + offsets[l];
          const reach = distCenter + (0.55 + (l === 1 ? 0.1 : 0.0)) * pRad;
          const u0 = 0.32;
          const u1 = u0 + (1 - u0) * lineProg;
          const midU = (u0 + u1) * 0.5;
          const bow = (l === 0 ? -0.06 : l === 2 ? 0.06 : 0.025) * R;
          const w0 = transformLocal(Math.cos(ang) * reach * u0, Math.sin(ang) * reach * u0, def.depth);
          const w1 = transformLocal(Math.cos(ang) * reach * u1, Math.sin(ang) * reach * u1, def.depth);
          const wc = transformLocal(
            Math.cos(ang) * reach * midU - Math.sin(ang) * bow,
            Math.sin(ang) * reach * midU + Math.cos(ang) * bow,
            def.depth,
          );
          sink.strokeQuad(
            w0.x,
            w0.y,
            wc.x,
            wc.y,
            w1.x,
            w1.y,
            Math.max(0.6, 0.032 * R * widthMults[l]),
            palette.flowerLine,
            alpha,
          );
        }
      }
    }
  }

  // Centre: 80 ms after last petal starts (255 + 80 = 335 ms)
  const centreProg = reducedMotion
    ? 1
    : easeOutCubic(clamp((elapsedMs - 335) / 520, 0, 1));
  if (centreProg > 0.01) {
    // Dark core disc radius 0.24R * prog (slightly wavy, 86% as tall as wide) at (0, -0.02R)
    const corePts: Pt[] = [];
    const coreR = 0.24 * R * centreProg;
    for (let k = 0; k < 20; k++) {
      const th = (k / 20) * Math.PI * 2;
      const wav = 1 + 0.05 * Math.sin(5 * th + phase1);
      corePts.push(
        transformLocal(
          Math.cos(th) * coreR * wav,
          -0.02 * R + Math.sin(th) * coreR * 0.86 * wav,
          0.3,
        ),
      );
    }
    sink.fillSmoothClosedPath(corePts, palette.core, alpha);

    // 11 stamen dots when R >= 9
    if (R >= 9) {
      const dotR = 0.045 * R;
      for (let i = 0; i < 11; i++) {
        const thresh = i / 12;
        const pop = clamp((centreProg - thresh) / 0.18, 0, 1);
        if (pop <= 0) continue;
        const th = (i / 11) * Math.PI * 2 + phase2 * 0.25;
        const p = transformLocal(
          Math.cos(th) * 0.33 * R,
          -0.02 * R + Math.sin(th) * 0.33 * R * 0.9,
          0.3,
        );
        sink.fillCircle(p.x, p.y, dotR * pop, palette.core, alpha);
      }
    }

    // Seed-cap disc (0.085R x 0.075R) in stem colour
    const capPts: Pt[] = [];
    for (let k = 0; k < 12; k++) {
      const th = (k / 12) * Math.PI * 2;
      capPts.push(
        transformLocal(
          Math.cos(th) * 0.085 * R * centreProg,
          -0.02 * R + Math.sin(th) * 0.075 * R * centreProg,
          0.36,
        ),
      );
    }
    sink.fillSmoothClosedPath(capPts, palette.stem, alpha);
  }
}

export function drawButterflyShape(
  sink: DrawSink,
  palette: Palette,
  cx: number,
  cy: number,
  s: number,
  angle: number,
  open: number,
  alpha: number,
): void {
  const flapX = 0.12 + 0.88 * clamp(open, 0, 1);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  const toW = (lx: number, ly: number): Pt => ({
    x: cx + lx * s * cosA - ly * s * sinA,
    y: cy + lx * s * sinA + ly * s * cosA,
  });

  const makeWing = (
    wcx: number,
    wcy: number,
    rx: number,
    ry: number,
    tilt: number,
    side: -1 | 1,
  ): Pt[] => {
    const pts: Pt[] = [];
    const cT = Math.cos(tilt * side);
    const sT = Math.sin(tilt * side);
    for (let k = 0; k < 18; k++) {
      const th = (k / 18) * Math.PI * 2;
      const wav = 1 + 0.045 * Math.sin(4 * th + side);
      const ex = Math.cos(th) * rx * wav;
      const ey = Math.sin(th) * ry * wav;
      const px = side * wcx * flapX + (ex * cT - ey * sT) * flapX;
      const py = wcy + (ex * sT + ey * cT);
      pts.push(toW(px, py));
    }
    return pts;
  };

  for (const side of [-1, 1] as const) {
    // Lower wing
    sink.fillSmoothClosedPath(
      makeWing(0.46, 0.28, 0.36, 0.3, 0.5, side),
      palette.type,
      alpha,
    );
    // Upper wing
    sink.fillSmoothClosedPath(
      makeWing(0.55, -0.32, 0.55, 0.36, -0.55, side),
      palette.type,
      alpha,
    );

    if (open > 0.3) {
      // Tip spot in flower colour
      const spot = toW(side * 0.86 * flapX, -0.45);
      sink.fillCircle(spot.x, spot.y, Math.max(1.2, 0.11 * s * flapX), palette.flower, alpha);

      // Two fine dark veins in background colour
      const vW = Math.max(0.7, 0.03 * s);
      const b0 = toW(side * 0.1 * flapX, -0.1);
      const m1 = toW(side * 0.45 * flapX, -0.32);
      const e1 = toW(side * 0.78 * flapX, -0.45);
      sink.strokeQuad(b0.x, b0.y, m1.x, m1.y, e1.x, e1.y, vW, palette.bg, alpha * 0.85);

      const m2 = toW(side * 0.44 * flapX, -0.18);
      const e2 = toW(side * 0.74 * flapX, -0.2);
      sink.strokeQuad(b0.x, b0.y, m2.x, m2.y, e2.x, e2.y, vW, palette.bg, alpha * 0.85);
    }
  }

  // Body ellipse (0.07 x 0.46)
  const bodyPts: Pt[] = [];
  for (let k = 0; k < 14; k++) {
    const th = (k / 14) * Math.PI * 2;
    bodyPts.push(toW(Math.cos(th) * 0.07, Math.sin(th) * 0.46));
  }
  sink.fillSmoothClosedPath(bodyPts, palette.stem, alpha);

  // Two curved antennae in stem colour
  const antW = Math.max(0.7, 0.025 * s);
  for (const side of [-1, 1] as const) {
    const a0 = toW(side * 0.03, -0.42);
    const ac = toW(side * 0.16, -0.68);
    const a1 = toW(side * 0.26, -0.82);
    sink.strokeQuad(a0.x, a0.y, ac.x, ac.y, a1.x, a1.y, antW, palette.stem, alpha);
  }
}

export function renderGardenFrame(params: {
  sink: DrawSink;
  W: number;
  H: number;
  S: number;
  nowMs: number;
  lastKeystrokeMs: number;
  startMs: number;
  letters: LetterNode[];
  butterflies: Butterfly[];
  plantedPoppies: PlantedPoppy[];
  palette: Palette;
  pointer: Pt | null;
  reducedMotion: boolean;
  hideCaret?: boolean;
  override?: RenderTransformContext;
}): void {
  const {
    sink,
    W,
    H,
    S,
    nowMs,
    lastKeystrokeMs,
    startMs,
    letters,
    butterflies,
    plantedPoppies,
    palette,
    pointer,
    reducedMotion,
    hideCaret = false,
    override,
  } = params;

  const effPointer = override?.overridePointer !== undefined ? override.overridePointer : pointer;
  const disableBoil = reducedMotion || Boolean(override?.disableBoil);
  const disableBirthSway = reducedMotion || Boolean(override?.disableBirthSway);
  const boilTime = override?.boilTimeMs !== undefined ? override.boilTimeMs : nowMs;
  const boilIdx = disableBoil ? 0 : Math.floor(boilTime / 120);

  // Build quick map of letter by id for bridge anchors
  const letterById = new Map<number, LetterNode>();
  const letterIdxInList = new Map<number, number>();
  for (let i = 0; i < letters.length; i++) {
    letterById.set(letters[i].id, letters[i]);
    letterIdxInList.set(letters[i].id, i);
  }

  // Transform a normalized letter point (lx, ly in S units relative to letter baseline) into world px
  const tmpDeform: Pt = { x: 0, y: 0 };
  const transformPt = (
    letter: LetterNode,
    lx: number,
    ly: number,
    birthAgeSec: number,
    witherScale: number,
  ): Pt => {
    const sx = lx * witherScale;
    const sy = ly * witherScale;
    let wx = letter.drawnX + sx * S;
    let wy = letter.drawnY + sy * S;

    const h = -sy; // height above baseline in S units (positive is up)
    const hClamped = clamp(h, 0, 2.5);

    // Birth sway (2.5s)
    if (!disableBirthSway && birthAgeSec >= 0 && birthAgeSec < 2.5) {
      const sign = letter.wordIndex % 2 === 0 ? 1 : -1;
      const damp = Math.exp(-3.2 * birthAgeSec);
      wx += 0.07 * S * hClamped * damp * Math.sin(11 * birthAgeSec) * sign;
      wy += 0.035 * S * hClamped * damp * Math.sin(11 * birthAgeSec + 1.2) * sign;
    }

    // Cursor lean: moves by lean * (0.1*S, 0.05*S) * (0.5h^2 + 0.5h)
    const leanFactor = 0.5 * hClamped * hClamped + 0.5 * hClamped;
    wx += letter.leanX * 0.1 * S * leanFactor;
    wy += letter.leanY * 0.05 * S * leanFactor;

    if (override?.deformPoint) {
      override.deformPoint(letter, sx, sy, S, tmpDeform);
      wx += tmpDeform.x;
      wy += tmpDeform.y;
    }

    return { x: wx, y: wy };
  };

  type DrawTask = () => void;
  const layer0Tasks: DrawTask[] = [];
  const layer1Tasks: DrawTask[] = [];

  for (let li = 0; li < letters.length; li++) {
    const letter = letters[li];
    if (letter.isSpace) continue;

    const prevLetter = li > 0 ? letters[li - 1] : null;
    const times = override?.getLetterDrawTimes
      ? override.getLetterDrawTimes(letter, nowMs)
      : (() => {
          const wElapsed =
            letter.witherAt !== null ? clamp((nowMs - letter.witherAt) / 260, 0, 1) : 0;
          const witherScale = letter.witherAt !== null ? 1 - easeOutCubic(wElapsed) : 1;
          return {
            elapsedSinceBornMs: reducedMotion ? 100000 : nowMs - letter.createdAt,
            witherScale,
            showTendril: letter.isLastInWord && letter.witherAt === null,
            visibleChar: letter.witherAt === null || witherScale > 0.02,
            visibleCut: letter.cutAt !== null && letter.witherAt === null,
            cutElapsedMs: letter.cutAt !== null ? (reducedMotion ? 100000 : nowMs - letter.cutAt) : 0,
          };
        })();

    if (times.witherScale <= 0.01) continue;

    const birthAgeSec = times.elapsedSinceBornMs / 1000;
    const allStems: Array<{ stem: StemSpec; ageBaseMs: number }> = [];
    for (const st of letter.stems) {
      if (st.isTendril) {
        if (!times.showTendril) continue;
        allStems.push({ stem: st, ageBaseMs: reducedMotion ? 100000 : nowMs - letter.tendrilShownAt });
      } else {
        allStems.push({ stem: st, ageBaseMs: times.elapsedSinceBornMs });
      }
    }
    if (times.visibleCut) {
      for (const cst of letter.cutStems) {
        allStems.push({ stem: cst, ageBaseMs: times.cutElapsedMs });
      }
    }

    for (const entry of allStems) {
      const st = entry.stem;
      let localElapsed = entry.ageBaseMs - st.delayMs;
      if (reducedMotion) localElapsed = 100000;
      if (localElapsed <= 0) continue;

      let drawProg = easeOutCubic(clamp(localElapsed / st.durationMs, 0, 1));
      if (st.isTendril && letter.tendrilRecoilAt !== null && !override?.getLetterDrawTimes) {
        const recoilFrac = easeOutCubic(clamp((nowMs - letter.tendrilRecoilAt) / 150, 0, 1));
        const shrink = Math.min(0.85, 20 / Math.max(1, 0.6 * S));
        drawProg = drawProg * (1 - shrink * recoilFrac);
      }
      if (drawProg <= 0.01) continue;

      // Dynamic bridge anchor if neighbor shifted
      let ptsNorm = st.points;
      if (
        st.isBridge &&
        st.bridgeFrom &&
        st.bridgeToLocalInPrev &&
        prevLetter &&
        !prevLetter.isSpace &&
        prevLetter.wordId === letter.wordId
      ) {
        const sepX = (prevLetter.drawnX - letter.drawnX) / Math.max(1, S);
        const sepY = (prevLetter.drawnY - letter.drawnY) / Math.max(1, S);
        const sampled = sampleBridgePoints(
          st.bridgeFrom,
          { x: sepX + st.bridgeToLocalInPrev.x, y: sepY + st.bridgeToLocalInPrev.y },
          st.bridgeBulge ?? -0.5,
          st.bridgeEndU ?? 1,
        );
        // Preserve curl tail if curl tip exists
        if (st.tipKind === 'curl' && st.points.length > sampled.length) {
          const oldTailOrigin = st.points[sampled.length - 1];
          const newOrigin = sampled[sampled.length - 1];
          const dx = newOrigin.x - oldTailOrigin.x;
          const dy = newOrigin.y - oldTailOrigin.y;
          ptsNorm = [...sampled];
          for (let k = sampled.length; k < st.points.length; k++) {
            ptsNorm.push({ x: st.points[k].x + dx, y: st.points[k].y + dy });
          }
        } else {
          ptsNorm = sampled;
        }
      }

      const maxIdxFloat = drawProg * (ptsNorm.length - 1);
      const maxIdx = Math.floor(maxIdxFloat);
      const boil = getBoil(st.id, boilIdx, S, disableBoil);
      const stemWidth = 0.017 * S * st.widthFactor * times.witherScale;

      // Schedule stem segments into layer 0 or layer 1
      for (const seg of st.segments) {
        if (seg.startIdx >= maxIdx) continue;
        const endI = Math.min(seg.endIdx, maxIdx);
        if (endI <= seg.startIdx) continue;

        const worldPts: Pt[] = [];
        for (let i = seg.startIdx; i <= endI; i++) {
          const wp = transformPt(letter, ptsNorm[i].x, ptsNorm[i].y, birthAgeSec, times.witherScale);
          worldPts.push({ x: wp.x + boil.dx, y: wp.y + boil.dy });
        }

        const bucket = seg.layer === 0 ? layer0Tasks : layer1Tasks;
        bucket.push(() => {
          sink.strokeSmoothOpenPath(worldPts, stemWidth, palette.stem, 1);
        });
      }

      // Hairs
      for (const h of st.hairs) {
        if (drawProg < h.u) continue;
        const idx = clamp(Math.round(h.u * (ptsNorm.length - 1)), 0, ptsNorm.length - 1);
        const hBoil = getBoil(h.id, boilIdx, S, disableBoil);
        const p = transformPt(letter, ptsNorm[idx].x, ptsNorm[idx].y, birthAgeSec, times.witherScale);
        const hx0 = p.x + hBoil.dx;
        const hy0 = p.y + hBoil.dy;
        const len = 0.035 * S * times.witherScale;
        const w = 0.012 * S * times.witherScale;
        const ang = h.angle + hBoil.drot;
        const bucket = h.layer === 0 ? layer0Tasks : layer1Tasks;
        bucket.push(() => {
          sink.strokeLine(
            hx0,
            hy0,
            hx0 + Math.cos(ang) * len,
            hy0 + Math.sin(ang) * len,
            w,
            palette.stem,
            1,
          );
        });
      }

      // Leaves
      for (const lf of st.leaves) {
        if (!lf.atTip && drawProg < lf.u) continue;
        const lfElapsed = reducedMotion ? 100000 : entry.ageBaseMs - lf.delayMs;
        if (lfElapsed <= 0) continue;
        const spr = reducedMotion ? 1 : leafSpring(lfElapsed / 1000);
        if (spr <= 0.02) continue;

        const idx = lf.atTip
          ? ptsNorm.length - 1
          : clamp(Math.round(lf.u * (ptsNorm.length - 1)), 0, ptsNorm.length - 1);
        const lBoil = getBoil(lf.id, boilIdx, S, disableBoil);
        const extraRot = override?.extraElementRot ? override.extraElementRot(lf.id) : 0;
        const p = transformPt(letter, ptsNorm[idx].x, ptsNorm[idx].y, birthAgeSec, times.witherScale);
        const L = lf.len * S * spr * times.witherScale;
        const ang = lf.angle + lBoil.drot + extraRot;

        const bucket = lf.layer === 0 ? layer0Tasks : layer1Tasks;
        bucket.push(() => {
          drawFeatheryLeaf(sink, palette, p.x + lBoil.dx, p.y + lBoil.dy, ang, L, lf.bend, 1);
        });
      }

      // Pod
      if (st.pod) {
        const pod = st.pod;
        const podElapsed = reducedMotion ? 100000 : entry.ageBaseMs - pod.delayMs;
        if (podElapsed > 0) {
          const spr = reducedMotion ? 1 : leafSpring(podElapsed / 1000);
          if (spr > 0.02) {
            const pBoil = getBoil(pod.id, boilIdx, S, disableBoil);
            const p = transformPt(
              letter,
              ptsNorm[ptsNorm.length - 1].x,
              ptsNorm[ptsNorm.length - 1].y,
              birthAgeSec,
              times.witherScale,
            );
            const L = pod.len * S * spr * times.witherScale;
            const bucket = pod.layer === 0 ? layer0Tasks : layer1Tasks;
            bucket.push(() => {
              drawSeedPod(
                sink,
                palette,
                p.x + pBoil.dx,
                p.y + pBoil.dy,
                pod.angle + pBoil.drot,
                L,
                1,
              );
            });
          }
        }
      }

      // Poppies
      for (const pop of st.poppies) {
        const popElapsed = reducedMotion ? 100000 : entry.ageBaseMs - pop.delayMs;
        if (popElapsed <= 0) {
          pop.lastOpenElapsedMs = 0;
          continue;
        }
        const tipPt = ptsNorm[ptsNorm.length - 1];
        const worldPos = transformPt(
          letter,
          tipPt.x + pop.offsetX,
          tipPt.y + pop.offsetY,
          birthAgeSec,
          times.witherScale,
        );
        const pBoil = getBoil(pop.id, boilIdx, S, disableBoil);
        const px = worldPos.x + pBoil.dx;
        const py = worldPos.y + pBoil.dy;
        const R = pop.radius * S * times.witherScale;

        pop.lastWorldX = px;
        pop.lastWorldY = py;
        pop.lastWorldR = R;
        pop.lastOpenElapsedMs = popElapsed;

        // If static override pointer (e.g. Reach poster preset), compute immediate face vector
        let fx = pop.faceX;
        let fy = pop.faceY;
        if (override?.overridePointer) {
          const dx = override.overridePointer.x - px;
          const dy = override.overridePointer.y - py;
          const d = Math.hypot(dx, dy);
          if (d < 300 && d > 0.001) {
            const str = smoothstep(1 - d / 300) * Math.min(1, d / 40);
            fx = (dx / d) * str;
            fy = (dy / d) * str;
          } else {
            fx = 0;
            fy = 0;
          }
        }

        const extraRot = override?.extraElementRot ? override.extraElementRot(pop.id) : 0;
        const bucket = pop.layer === 0 ? layer0Tasks : layer1Tasks;
        bucket.push(() => {
          drawPoppy(
            sink,
            palette,
            px,
            py,
            R,
            pop.rot + pBoil.drot + extraRot,
            pop.phase1,
            pop.phase2,
            popElapsed,
            fx,
            fy,
            reducedMotion,
            1,
          );
        });
      }
    }
  }

  // 1. Background fill
  sink.fillRect(0, 0, W, H, palette.bg);

  // 2. Layer 0 elements (behind letters)
  for (const fn of layer0Tasks) fn();

  // 3. Letters
  for (const letter of letters) {
    if (letter.isSpace) continue;
    if (override?.getLetterDrawTimes) {
      const lt = override.getLetterDrawTimes(letter, nowMs);
      if (!lt.visibleChar) continue;
      sink.fillText(letter.char, letter.drawnX, letter.drawnY, S * lt.witherScale, palette.type, 1);
    } else {
      const wFrac =
        letter.witherAt !== null
          ? 1 - easeOutCubic(clamp((nowMs - letter.witherAt) / 260, 0, 1))
          : 1;
      if (wFrac <= 0.02) continue;
      sink.fillText(letter.char, letter.drawnX, letter.drawnY, S * wFrac, palette.type, wFrac);
    }
  }

  // 4. Layer 1 elements (in front of letters)
  for (const fn of layer1Tasks) fn();

  // Optional light disc (Reach preset)
  if (override?.lightDisc) {
    sink.fillCircle(
      override.lightDisc.x,
      override.lightDisc.y,
      override.lightDisc.r,
      override.lightDisc.color,
      0.95,
    );
  }

  // 5. Butterflies
  const bSize = Math.max(14, 0.15 * S);
  for (const bf of butterflies) {
    const tSec = (nowMs - bf.bornAt) / 1000;
    let open: number;
    if (bf.perched) {
      const burst = Math.sin(0.9 * tSec + bf.seed) > 0.75;
      open = burst
        ? Math.abs(Math.cos(19 * tSec))
        : clamp(0.25 + 0.15 * Math.sin(2.5 * tSec + bf.seed), 0.1, 0.45);
    } else {
      open = Math.abs(Math.cos(17 * tSec + bf.seed));
    }
    const drawY = bf.perched ? bf.y : bf.y + Math.sin(13 * tSec) * 0.6;
    drawButterflyShape(sink, palette, bf.x, drawY, bSize, bf.angle, open, 1);
  }

  if (override?.extraButterflies) {
    for (const eb of override.extraButterflies) {
      drawButterflyShape(sink, palette, eb.x, eb.y, eb.size, eb.angle, eb.open, 1);
    }
  }

  // 6. Planted poppies (last 60s, fade and sink over last 2.2s)
  for (const pp of plantedPoppies) {
    const ageMs = reducedMotion ? 10000 : nowMs - pp.bornAt;
    if (ageMs < 0 || ageMs >= 60000) continue;
    let alpha = 1;
    let sinkY = 0;
    if (ageMs > 57800) {
      const f = clamp((ageMs - 57800) / 2200, 0, 1);
      alpha = 1 - f;
      sinkY = f * 18;
    }
    const pBoil = getBoil(pp.id, boilIdx, S, disableBoil);
    let fx = pp.faceX;
    let fy = pp.faceY;
    if (effPointer && override?.overridePointer) {
      const dx = effPointer.x - pp.x;
      const dy = effPointer.y - pp.y;
      const d = Math.hypot(dx, dy);
      if (d < 300 && d > 0.001) {
        const str = smoothstep(1 - d / 300) * Math.min(1, d / 40);
        fx = (dx / d) * str;
        fy = (dy / d) * str;
      }
    }
    drawPoppy(
      sink,
      palette,
      pp.x + pBoil.dx,
      pp.y + pBoil.dy + sinkY,
      pp.radiusNorm * S,
      pp.rot + pBoil.drot,
      pp.phase1,
      pp.phase2,
      ageMs,
      fx,
      fy,
      reducedMotion,
      alpha,
    );
  }

  // 7. Caret
  if (override?.caretOverride) {
    const c = override.caretOverride;
    if (c.visible) {
      sink.fillRect(
        c.x - c.width * 0.5,
        c.y - c.height * 0.5,
        c.width,
        c.height,
        palette.type,
      );
    }
    return;
  }

  if (!hideCaret) {
    const live = letters.filter((l) => l.witherAt === null);
    const introFrac = reducedMotion ? 1 : easeOutCubic(clamp((nowMs - startMs) / 600, 0, 1));
    const sinceKey = nowMs - lastKeystrokeMs;
    const blinkVisible =
      reducedMotion || sinceKey < 500 || (sinceKey - 500) % 1060 < 530;

    if (blinkVisible && introFrac > 0.01) {
      let cx = W * 0.5;
      let cy = H * 0.5;
      if (live.length > 0) {
        const last = live[live.length - 1];
        cx = last.drawnX + last.w * S * 0.5 + 0.07 * S;
        cy = last.drawnY - 0.33 * S;
      }
      const ch = 0.8 * S * introFrac;
      const cw = Math.max(2, 0.03 * S);
      sink.fillRect(cx - cw * 0.5, cy - ch * 0.5, cw, ch, palette.type);
    }
  }
}

export function stepButterflies(
  butterflies: Butterfly[],
  letters: LetterNode[],
  nowMs: number,
  dt: number,
  W: number,
  _H: number,
  reducedMotion: boolean,
): Butterfly[] {
  const dt16 = dt / 16;

  // Gather all open (> 700 ms) live poppies
  const freePoppies: Array<{ letter: LetterNode; poppy: PoppySpec }> = [];
  const takenIds = new Set<number>();
  for (const bf of butterflies) {
    if (!bf.leaving && bf.targetPoppyId !== null) {
      takenIds.add(bf.targetPoppyId);
    }
  }

  const poppyMap = new Map<number, { letter: LetterNode; poppy: PoppySpec }>();
  for (const l of letters) {
    if (l.witherAt !== null || l.isSpace) continue;
    for (const st of [...l.stems, ...(l.cutAt !== null ? l.cutStems : [])]) {
      for (const pop of st.poppies) {
        if (pop.lastWorldR > 2 && pop.lastOpenElapsedMs > 700) {
          poppyMap.set(pop.id, { letter: l, poppy: pop });
          if (!takenIds.has(pop.id)) {
            freePoppies.push({ letter: l, poppy: pop });
          }
        }
      }
    }
  }

  const out: Butterfly[] = [];

  for (const bf of butterflies) {
    const tSec = (nowMs - bf.bornAt) / 1000;

    if (bf.leaving) {
      // Fly off up and out
      const exitX = bf.x < W * 0.5 ? -80 : W + 80;
      const exitY = -80;
      const dx = exitX - bf.x;
      const dy = exitY - bf.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const spd = 0.34;
      bf.vx += ((dx / d) * spd - bf.vx) * clamp(0.06 * dt16, 0, 1);
      bf.vy += ((dy / d) * spd - bf.vy) * clamp(0.06 * dt16, 0, 1);
      bf.x += bf.vx * dt;
      bf.y += bf.vy * dt;
      bf.angle = clamp(bf.vx * 1.6, -0.5, 0.5);
      if (bf.x < -70 || bf.x > W + 70 || bf.y < -70) {
        continue; // remove
      }
      out.push(bf);
      continue;
    }

    // Check if assigned poppy still exists
    if (bf.targetPoppyId !== null) {
      const target = poppyMap.get(bf.targetPoppyId);
      if (!target) {
        bf.perched = false;
        bf.leaving = true;
        bf.targetPoppyId = null;
        out.push(bf);
        continue;
      }

      const px = target.poppy.lastWorldX;
      const py = target.poppy.lastWorldY - 0.55 * target.poppy.lastWorldR;

      if (bf.perched) {
        bf.x = px;
        bf.y = py;
        bf.angle = target.poppy.rot * 0.4 + Math.sin(tSec * 1.7 + bf.seed) * 0.06;
        out.push(bf);
        continue;
      }

      const dx = px - bf.x;
      const dy = py - bf.y;
      const d = Math.hypot(dx, dy);

      if (d < 6 || reducedMotion) {
        bf.perched = true;
        bf.perchedAt = nowMs;
        bf.x = px;
        bf.y = py;
        bf.vx = 0;
        bf.vy = 0;
        out.push(bf);
        continue;
      }

      const speed = Math.min(0.34, 0.06 + 0.0016 * d);
      const wobX = Math.sin(7 * tSec) * 0.12;
      const wobY = Math.cos(4.3 * tSec) * 0.1;
      const desVx = (dx / d + wobX) * speed;
      const desVy = (dy / d + wobY) * speed;
      const k = clamp(0.06 * dt16, 0, 1);
      bf.vx += (desVx - bf.vx) * k;
      bf.vy += (desVy - bf.vy) * k;
      bf.x += bf.vx * dt;
      bf.y += bf.vy * dt;
      bf.angle = clamp(bf.vx * 1.6, -0.5, 0.5);
      out.push(bf);
      continue;
    }

    // Check if a free poppy has since appeared
    if (freePoppies.length > 0) {
      let best: { letter: LetterNode; poppy: PoppySpec } | null = null;
      let bestD = Infinity;
      for (const item of freePoppies) {
        const d = Math.hypot(item.poppy.lastWorldX - bf.x, item.poppy.lastWorldY - bf.y);
        if (d < bestD) {
          bestD = d;
          best = item;
        }
      }
      if (best) {
        bf.targetPoppyId = best.poppy.id;
        bf.targetLetterId = best.letter.id;
        out.push(bf);
        continue;
      }
    }

    // No poppy available: wander around click point for 3.5s and leave
    if (nowMs - bf.bornAt > 3500) {
      bf.leaving = true;
      out.push(bf);
      continue;
    }

    const wx = bf.wanderX + Math.cos(1.8 * tSec + bf.seed) * 42;
    const wy = bf.wanderY + Math.sin(2.3 * tSec + bf.seed) * 28;
    const dx = wx - bf.x;
    const dy = wy - bf.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const speed = Math.min(0.28, 0.06 + 0.0016 * d);
    const k = clamp(0.06 * dt16, 0, 1);
    bf.vx += ((dx / d + Math.sin(7 * tSec) * 0.12) * speed - bf.vx) * k;
    bf.vy += ((dy / d + Math.cos(4.3 * tSec) * 0.1) * speed - bf.vy) * k;
    bf.x += bf.vx * dt;
    bf.y += bf.vy * dt;
    bf.angle = clamp(bf.vx * 1.6, -0.5, 0.5);
    out.push(bf);
  }

  return out;
}
