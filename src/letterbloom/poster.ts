import {
  type LetterNode,
  type Pt,
  type RenderTransformContext,
  GlyphWidthCache,
  createCanvasSink,
  createWordParams,
  generateLetterStems,
  generateSpaceCutBlooms,
  layoutLetters,
  nextElemId,
  renderGardenFrame,
} from './garden';
import { type Palette, clamp, easeOutCubic, mulberry32, smoothstep } from './palettes';

export type PosterPresetId =
  | 'breathe'
  | 'grow'
  | 'typed'
  | 'gust'
  | 'reach'
  | 'scatter'
  | 'visitor';

export interface PosterPreset {
  id: PosterPresetId;
  title: string;
  subtitle: string;
  durationSec: number;
}

export const POSTER_PRESETS: PosterPreset[] = [
  { id: 'breathe', title: 'Breathe', subtitle: 'Slow sway · 3s', durationSec: 3 },
  { id: 'grow', title: 'Grow & wither', subtitle: 'Bloom, then back · 6s', durationSec: 6 },
  { id: 'typed', title: 'Typed', subtitle: 'Type, cut, repeat · 5s', durationSec: 5 },
  { id: 'gust', title: 'Gust', subtitle: 'Wind sweeps through · 4s', durationSec: 4 },
  { id: 'reach', title: 'Reach', subtitle: 'Stems follow a light · 6s', durationSec: 6 },
  { id: 'scatter', title: 'Scatter', subtitle: 'Random bloom, fade · 6s', durationSec: 6 },
  { id: 'visitor', title: 'Visitor', subtitle: 'Butterfly drops by · 7s', durationSec: 7 },
];

export interface PosterGarden {
  words: string;
  seed: number;
  S: number;
  letters: LetterNode[];
  poppyAnchors: Array<{ x: number; y: number; r: number }>;
  scatterStartsMs: Map<number, number>;
}

const POSTER_SIZE = 1080;

export function buildPosterGarden(
  rawWords: string,
  seed: number,
  cache: GlyphWidthCache,
): PosterGarden {
  const words = (rawWords.trim() || 'Sahayak').slice(0, 40);
  const rng = mulberry32(seed || 7);

  const letters: LetterNode[] = [];
  let wordId = 1;
  let wordIdx = 0;
  let curParams = createWordParams(Math.floor(rng() * 0x7fffffff));

  for (let i = 0; i < words.length; i++) {
    const ch = words[i];
    const isSpace = ch === ' ';
    const node: LetterNode = {
      id: nextElemId(),
      char: ch,
      wordId,
      wordIndex: wordIdx,
      wordParams: curParams,
      isSpace,
      createdAt: 0,
      witherAt: null,
      cutAt: isSpace ? null : null,
      cutSeed: Math.floor(rng() * 0x7fffffff),
      isLastInWord: false,
      tendrilShownAt: 0,
      tendrilRecoilAt: null,
      w: cache.measure(ch),
      tx: 0,
      ty: 0,
      drawnX: 0,
      drawnY: 0,
      leanX: 0,
      leanY: 0,
      stems: [],
      cutStems: [],
    };
    if (isSpace) {
      // Cut previous non-space letter
      const prev = letters[letters.length - 1];
      if (prev && !prev.isSpace) {
        prev.cutAt = 0;
        prev.tendrilRecoilAt = 0;
        generateSpaceCutBlooms(prev, prev.cutSeed);
      }
      wordId++;
      wordIdx = 0;
      curParams = createWordParams(Math.floor(rng() * 0x7fffffff));
    } else {
      const prev = letters[letters.length - 1] ?? null;
      generateLetterStems(node, prev && !prev.isSpace ? prev : null);
      wordIdx++;
    }
    letters.push(node);
  }

  // Mark last non-space letter of each word
  for (let i = 0; i < letters.length; i++) {
    const l = letters[i];
    if (l.isSpace) continue;
    const next = letters[i + 1];
    l.isLastInWord = !next || next.isSpace;
  }

  // Initial layout on 1080 square
  const layout = layoutLetters(letters, POSTER_SIZE, POSTER_SIZE, cache, false, true);
  let S = layout.S;

  // Measure full bounding box of letters + botanical elements
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const l of letters) {
    if (l.isSpace) continue;
    const hw = l.w * S * 0.5;
    minX = Math.min(minX, l.drawnX - hw);
    maxX = Math.max(maxX, l.drawnX + hw);
    minY = Math.min(minY, l.drawnY - 0.78 * S);
    maxY = Math.max(maxY, l.drawnY + 0.12 * S);

    for (const st of [...l.stems, ...l.cutStems]) {
      for (const p of st.points) {
        const px = l.drawnX + p.x * S;
        const py = l.drawnY + p.y * S;
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
      for (const pop of st.poppies) {
        const tip = st.points[st.points.length - 1];
        const px = l.drawnX + (tip.x + pop.offsetX) * S;
        const py = l.drawnY + (tip.y + pop.offsetY) * S;
        const r = pop.radius * S;
        minX = Math.min(minX, px - r);
        maxX = Math.max(maxX, px + r);
        minY = Math.min(minY, py - r);
        maxY = Math.max(maxY, py + r);
      }
    }
  }

  // Scale up to 1.25x so whole garden fits inside a 6% margin (half-size 0.44 * 1080)
  if (Number.isFinite(minX) && maxX > minX && maxY > minY) {
    const halfMax = 0.44 * POSTER_SIZE;
    const halfW = (maxX - minX) * 0.5;
    const halfH = (maxY - minY) * 0.5;
    const fitScale = Math.min(1.25, halfMax / halfW, halfMax / halfH);
    const gardenCx = (minX + maxX) * 0.5;
    const gardenCy = (minY + maxY) * 0.5;

    for (const l of letters) {
      l.drawnX = POSTER_SIZE * 0.5 + (l.drawnX - gardenCx) * fitScale;
      l.drawnY = POSTER_SIZE * 0.5 + (l.drawnY - gardenCy) * fitScale;
      l.tx = l.drawnX;
      l.ty = l.drawnY;
    }
    S = S * fitScale;
  }

  // Collect poppy anchor positions sorted left-to-right for Visitor preset
  const poppyAnchors: Array<{ x: number; y: number; r: number }> = [];
  for (const l of letters) {
    if (l.isSpace) continue;
    for (const st of [...l.stems, ...l.cutStems]) {
      for (const pop of st.poppies) {
        const tip = st.points[st.points.length - 1];
        poppyAnchors.push({
          x: l.drawnX + (tip.x + pop.offsetX) * S,
          y: l.drawnY + (tip.y + pop.offsetY) * S,
          r: pop.radius * S,
        });
      }
    }
  }
  poppyAnchors.sort((a, b) => a.x - b.x);

  const scatterStartsMs = new Map<number, number>();
  const scatterRng = mulberry32(seed + 101);
  for (const l of letters) {
    scatterStartsMs.set(l.id, 150 + scatterRng() * 2400);
  }

  return { words, seed, S, letters, poppyAnchors, scatterStartsMs };
}

export function renderPosterFrame(
  ctx: CanvasRenderingContext2D,
  garden: PosterGarden,
  preset: PosterPresetId,
  palette: Palette,
  tSec: number,
  reducedMotion: boolean,
): void {
  const spec = POSTER_PRESETS.find((p) => p.id === preset) ?? POSTER_PRESETS[0];
  const T = spec.durationSec;
  const loopT = reducedMotion ? T * 0.45 : ((tSec % T) + T) % T;
  const phi = (2 * Math.PI * loopT) / T;
  const tMs = loopT * 1000;
  const n = Math.max(1, garden.letters.length);

  // Reset letter dynamic lean
  for (const l of garden.letters) {
    l.leanX = 0;
    l.leanY = 0;
  }

  const override: RenderTransformContext = {
    boilTimeMs: tMs,
  };

  if (preset === 'breathe') {
    override.deformPoint = (letter, _lx, ly, S, out) => {
      const h = clamp(-ly, 0, 2.5);
      out.x = Math.sin(phi + 0.004 * letter.drawnX + 1.1 * h) * 0.03 * S * h;
      out.y = Math.cos(phi + 0.003 * (letter.drawnX + _lx * S)) * 0.008 * S * h;
    };
    override.extraElementRot = (id) => Math.sin(phi + 0.7 * id) * 0.12;
  } else if (preset === 'grow') {
    const stepMs = Math.min(110, 3000 / n);
    const witherSpacingMs = Math.min(60, 900 / n);
    const idxMap = new Map<number, number>();
    garden.letters.forEach((l, i) => idxMap.set(l.id, i));

    override.getLetterDrawTimes = (letter) => {
      const idx = idxMap.get(letter.id) ?? 0;
      const appearAt = 200 + idx * stepMs;
      const witherAt = 4200 + (n - 1 - idx) * witherSpacingMs;
      const wFrac = tMs > witherAt ? clamp((tMs - witherAt) / 600, 0, 1) : 0;
      const next = garden.letters[idx + 1];
      const cutTrigger = next && next.isSpace ? 200 + (idx + 1) * stepMs : Infinity;
      return {
        elapsedSinceBornMs: Math.max(-1, tMs - appearAt),
        witherScale: 1 - easeOutCubic(wFrac),
        showTendril: letter.isLastInWord && tMs < cutTrigger,
        visibleChar: true,
        visibleCut: tMs >= cutTrigger,
        cutElapsedMs: tMs >= cutTrigger ? tMs - cutTrigger : 0,
      };
    };
  } else if (preset === 'typed') {
    if (tMs >= 4400) {
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, POSTER_SIZE, POSTER_SIZE);
      return;
    }
    const stepMs = Math.min(85, 3600 / n);
    const idxMap = new Map<number, number>();
    garden.letters.forEach((l, i) => idxMap.set(l.id, i));

    let lastVisibleIdx = -1;
    for (let i = 0; i < garden.letters.length; i++) {
      if (tMs >= 300 + i * stepMs) lastVisibleIdx = i;
    }

    override.getLetterDrawTimes = (letter) => {
      const idx = idxMap.get(letter.id) ?? 0;
      const appearAt = 300 + idx * stepMs;
      const next = garden.letters[idx + 1];
      const cutTrigger = next && next.isSpace ? 300 + (idx + 1) * stepMs : Infinity;
      const shown = tMs >= appearAt;
      return {
        elapsedSinceBornMs: shown ? tMs - appearAt : -1,
        witherScale: shown ? 1 : 0,
        showTendril: shown && letter.isLastInWord && tMs < cutTrigger,
        visibleChar: shown,
        visibleCut: shown && tMs >= cutTrigger,
        cutElapsedMs: tMs >= cutTrigger ? tMs - cutTrigger : 0,
      };
    };

    const blinkOn = Math.floor(tMs / 400) % 2 === 0;
    let cx = POSTER_SIZE * 0.5;
    let cy = POSTER_SIZE * 0.5;
    if (lastVisibleIdx >= 0) {
      const last = garden.letters[lastVisibleIdx];
      cx = last.drawnX + last.w * garden.S * 0.5 + 0.07 * garden.S;
      cy = last.drawnY - 0.33 * garden.S;
    }
    override.caretOverride = {
      visible: blinkOn,
      x: cx,
      y: cy,
      height: 0.8 * garden.S,
      width: Math.max(2, 0.03 * garden.S),
    };
  } else if (preset === 'gust') {
    const frontX = (-0.35 + (loopT / T) * 1.9) * POSTER_SIZE;
    override.deformPoint = (letter, lx, ly, S, out) => {
      const h = clamp(-ly, 0, 2.5);
      const wx = letter.drawnX + lx * S;
      const d = (frontX - wx) / POSTER_SIZE;
      const idle = Math.sin(phi + 0.004 * letter.drawnX) * 0.012;
      const wave = d >= 0 ? Math.exp(-2.2 * d) * Math.cos(9 * d) * 0.16 : 0;
      out.x = (idle + wave) * S * h;
      out.y = Math.abs(wave) * 0.04 * S * h;
    };
    override.extraElementRot = (id) => Math.sin(phi + id * 0.5) * 0.14;
  } else if (preset === 'reach') {
    const lightX = 540 + 430 * Math.sin(phi);
    const lightY = 540 + 260 * Math.sin(2 * phi);
    override.overridePointer = { x: lightX, y: lightY };
    override.lightDisc = {
      x: lightX,
      y: lightY,
      r: Math.max(5, 0.09 * garden.S * 0.5),
      color: palette.flowerLine,
    };
    for (const l of garden.letters) {
      if (l.isSpace) continue;
      const py = l.drawnY - 0.6 * garden.S;
      const dx = lightX - l.drawnX;
      const dy = lightY - py;
      const dist = Math.hypot(dx, dy);
      if (dist < 560 && dist > 0.001) {
        const s = smoothstep(1 - dist / 560);
        l.leanX = (dx / dist) * s * 1.1;
        l.leanY = (dy / dist) * s * 1.1;
      }
    }
  } else if (preset === 'scatter') {
    override.getLetterDrawTimes = (letter) => {
      const appearAt = garden.scatterStartsMs.get(letter.id) ?? 200;
      const witherAt = 4700;
      const wFrac = tMs > witherAt ? clamp((tMs - witherAt) / 600, 0, 1) : 0;
      return {
        elapsedSinceBornMs: Math.max(-1, tMs - appearAt),
        witherScale: 1 - easeOutCubic(wFrac),
        showTendril: letter.isLastInWord,
        visibleChar: true,
        visibleCut: tMs >= appearAt + 250,
        cutElapsedMs: Math.max(0, tMs - (appearAt + 250)),
      };
    };
  } else if (preset === 'visitor') {
    override.deformPoint = (letter, _lx, ly, S, out) => {
      const h = clamp(-ly, 0, 2.5);
      out.x = Math.sin(phi + 0.004 * letter.drawnX + h) * 0.02 * S * h;
      out.y = Math.cos(phi + 0.003 * letter.drawnX) * 0.006 * S * h;
    };

    const p1 =
      garden.poppyAnchors[Math.floor(garden.poppyAnchors.length * 0.25)] ??
      { x: 340, y: 420, r: 30 };
    const p2 =
      garden.poppyAnchors[Math.floor(garden.poppyAnchors.length * 0.75)] ??
      { x: 740, y: 420, r: 30 };
    const land1: Pt = { x: p1.x, y: p1.y - 0.55 * p1.r };
    const land2: Pt = { x: p2.x, y: p2.y - 0.55 * p2.r };

    let bx = -100;
    let by = 400;
    let bAng = 0.2;
    let bOpen = 0.5;
    if (loopT < 1.8) {
      const u = easeOutCubic(loopT / 1.8);
      bx = -80 + (land1.x + 80) * u;
      by = 520 + (land1.y - 520) * u - Math.sin(u * Math.PI) * 160;
      bAng = 0.28 * (1 - u);
      bOpen = Math.abs(Math.cos(17 * loopT));
    } else if (loopT < 3.4) {
      bx = land1.x;
      by = land1.y;
      bAng = Math.sin(phi * 2) * 0.06;
      const flapping = loopT >= 2.4 && loopT <= 2.8;
      bOpen = flapping ? Math.abs(Math.cos(20 * loopT)) : 0.28 + 0.1 * Math.sin(loopT * 3);
    } else if (loopT < 4.6) {
      const u = easeOutCubic((loopT - 3.4) / 1.2);
      bx = land1.x + (land2.x - land1.x) * u;
      by = land1.y + (land2.y - land1.y) * u - Math.sin(u * Math.PI) * 130;
      bAng = 0.32 * Math.sin(u * Math.PI);
      bOpen = Math.abs(Math.cos(18 * loopT));
    } else if (loopT < 5.6) {
      bx = land2.x;
      by = land2.y;
      bAng = -0.05;
      const flapping = loopT >= 5.0 && loopT <= 5.3;
      bOpen = flapping ? Math.abs(Math.cos(20 * loopT)) : 0.26 + 0.1 * Math.sin(loopT * 3);
    } else {
      const u = clamp((loopT - 5.6) / 1.4, 0, 1);
      const eu = u * u;
      bx = land2.x + (POSTER_SIZE + 90 - land2.x) * eu;
      by = land2.y + (-90 - land2.y) * eu - Math.sin(u * Math.PI) * 70;
      bAng = 0.35;
      bOpen = Math.abs(Math.cos(19 * loopT));
    }

    override.extraButterflies = [
      {
        id: 999999,
        x: bx,
        y: by,
        angle: bAng,
        open: bOpen,
        size: Math.max(18, 0.15 * garden.S),
      },
    ];
  }

  // Compute full-grown time for presets that show static/swaying full garden
  const staticFullPresets: PosterPresetId[] = ['breathe', 'gust', 'reach', 'visitor'];
  const simNowMs = staticFullPresets.includes(preset) ? 100000 : tMs;

  if (staticFullPresets.includes(preset)) {
    override.disableBirthSway = true;
  }

  const sink = createCanvasSink(ctx);
  renderGardenFrame({
    sink,
    W: POSTER_SIZE,
    H: POSTER_SIZE,
    S: garden.S,
    nowMs: simNowMs,
    lastKeystrokeMs: 0,
    startMs: 0,
    letters: garden.letters,
    butterflies: [],
    plantedPoppies: [],
    palette,
    pointer: null,
    reducedMotion,
    hideCaret: preset !== 'typed',
    override,
  });
}

// ---------- Stored (uncompressed) ZIP writer with CRC-32 ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildStoredZip(
  files: Array<{ name: string; data: Uint8Array }>,
): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = encoder.encode(f.name);
    const crc = crc32(f.data);
    const size = f.data.length;

    const localHdr = new Uint8Array(30 + nameBytes.length);
    const ldv = new DataView(localHdr.buffer);
    ldv.setUint32(0, 0x04034b50, true);
    ldv.setUint16(4, 20, true);
    ldv.setUint16(6, 0, true);
    ldv.setUint16(8, 0, true); // stored (0)
    ldv.setUint16(10, 0, true);
    ldv.setUint16(12, 0, true);
    ldv.setUint32(14, crc, true);
    ldv.setUint32(18, size, true);
    ldv.setUint32(22, size, true);
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true);
    localHdr.set(nameBytes, 30);

    localParts.push(localHdr, f.data);

    const centralHdr = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(centralHdr.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(8, 0, true);
    cdv.setUint16(10, 0, true);
    cdv.setUint16(12, 0, true);
    cdv.setUint16(14, 0, true);
    cdv.setUint32(16, crc, true);
    cdv.setUint32(20, size, true);
    cdv.setUint32(24, size, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);
    cdv.setUint16(32, 0, true);
    cdv.setUint16(34, 0, true);
    cdv.setUint16(36, 0, true);
    cdv.setUint32(38, 0, true);
    cdv.setUint32(42, offset, true);
    centralHdr.set(nameBytes, 46);
    centralParts.push(centralHdr);

    offset += localHdr.length + size;
  }

  const centralSize = centralParts.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const edv = new DataView(eocd.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, files.length, true);
  edv.setUint16(10, files.length, true);
  edv.setUint32(12, centralSize, true);
  edv.setUint32(16, offset, true);
  edv.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd] as BlobPart[], {
    type: 'application/zip',
  });
}

export function pickSupportedVideoMime(): {
  mimeType: string;
  ext: 'mp4' | 'webm';
} {
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    }
  }
  return { mimeType: 'video/webm', ext: 'webm' };
}

export async function exportPosterVideo(params: {
  garden: PosterGarden;
  preset: PosterPresetId;
  palette: Palette;
  reducedMotion: boolean;
  onProgress: (frame: number, total: number) => void;
}): Promise<{ blob: Blob; ext: 'mp4' | 'webm'; frames: number }> {
  const { garden, preset, palette, reducedMotion, onProgress } = params;
  const spec = POSTER_PRESETS.find((p) => p.id === preset) ?? POSTER_PRESETS[0];
  const fps = 30;
  const totalFrames = Math.round(spec.durationSec * fps);

  const canvas = document.createElement('canvas');
  canvas.width = POSTER_SIZE;
  canvas.height = POSTER_SIZE;
  const ctx = canvas.getContext('2d')!;

  const { mimeType, ext } = pickSupportedVideoMime();
  const stream = canvas.captureStream(fps);
  const track = stream.getVideoTracks()[0] as MediaStreamTrack & {
    requestFrame?: () => void;
  };

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 14_000_000,
  });
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start();

  for (let i = 0; i < totalFrames; i++) {
    renderPosterFrame(ctx, garden, preset, palette, i / fps, reducedMotion);
    if (typeof track?.requestFrame === 'function') {
      track.requestFrame();
    }
    onProgress(i + 1, totalFrames);
    await new Promise((r) => setTimeout(r, 1000 / fps));
  }

  recorder.stop();
  const blob = await donePromise;
  return { blob, ext, frames: totalFrames };
}

export async function exportPosterFramesZip(params: {
  garden: PosterGarden;
  preset: PosterPresetId;
  palette: Palette;
  reducedMotion: boolean;
  onProgress: (frame: number, total: number) => void;
}): Promise<{ blob: Blob; filename: string; frames: number }> {
  const { garden, preset, palette, reducedMotion, onProgress } = params;
  const spec = POSTER_PRESETS.find((p) => p.id === preset) ?? POSTER_PRESETS[0];
  const fps = 30;
  const totalFrames = Math.round(spec.durationSec * fps);

  const canvas = document.createElement('canvas');
  canvas.width = POSTER_SIZE;
  canvas.height = POSTER_SIZE;
  const ctx = canvas.getContext('2d')!;

  const files: Array<{ name: string; data: Uint8Array }> = [];
  for (let i = 0; i < totalFrames; i++) {
    renderPosterFrame(ctx, garden, preset, palette, i / fps, reducedMotion);
    const pngBlob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, 'image/png'),
    );
    if (pngBlob) {
      const buf = new Uint8Array(await pngBlob.arrayBuffer());
      const num = String(i + 1).padStart(3, '0');
      files.push({ name: `frame-${num}.png`, data: buf });
    }
    onProgress(i + 1, totalFrames);
    if (i % 6 === 5) await new Promise((r) => setTimeout(r, 0));
  }

  const safeWords =
    garden.words
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'garden';
  const blob = buildStoredZip(files);
  return {
    blob,
    filename: `letterbloom-${safeWords}-${preset}-frames.zip`,
    frames: totalFrames,
  };
}
