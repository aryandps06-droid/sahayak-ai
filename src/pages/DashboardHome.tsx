import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FormattedText } from '../components/app/FormattedText';
import { useAppContext } from '../contexts/AppContext';
import { LANGUAGE_OPTIONS } from '../locales';
import { api } from '../services/api';
import type { LanguageCode, SourceReference } from '../types/app';
import {
  PALETTES,
  type Palette,
  clamp,
  getBarLineColor,
  isLightBackground,
  smoothstep,
} from '../letterbloom/palettes';
import {
  type Butterfly,
  GlyphWidthCache,
  type LetterNode,
  type PlantedPoppy,
  type Pt,
  createCanvasSink,
  createSvgSink,
  createWordParams,
  generateLetterStems,
  generateSpaceCutBlooms,
  layoutLetters,
  nextElemId,
  renderGardenFrame,
  stepButterflies,
} from '../letterbloom/garden';
import '../letterbloom/letterbloom.css';

const SENTINEL = '\u200B';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DashboardHome() {
  const { language, setLanguage, toggleSave, isSaved, isOfflineMode } = useAppContext();

  const [paletteIdx, setPaletteIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [typedTextState, setTypedTextState] = useState('Sahayak');

  // Inline normal-text AI answer state
  const [answerOpen, setAnswerOpen] = useState(false);
  const [answerQuestion, setAnswerQuestion] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [answerStreaming, setAnswerStreaming] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [answerConversationId, setAnswerConversationId] = useState<number | null>(null);
  const [answerMessageId, setAnswerMessageId] = useState<number | null>(null);
  const [answerSources, setAnswerSources] = useState<SourceReference[]>([]);

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const palette: Palette = PALETTES[paletteIdx] ?? PALETTES[0];
  const barLine = getBarLineColor(palette);

  // Refs for Type garden runtime
  const appRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const widthCacheRef = useRef<GlyphWidthCache | null>(null);
  if (!widthCacheRef.current) {
    widthCacheRef.current = new GlyphWidthCache();
  }

  const lettersRef = useRef<LetterNode[]>([]);
  const butterfliesRef = useRef<Butterfly[]>([]);
  const plantedRef = useRef<PlantedPoppy[]>([]);
  const pointerRef = useRef<Pt | null>(null);

  const startMsRef = useRef<number>(performance.now());
  const lastKeyMsRef = useRef<number>(performance.now());
  const lastFrameMsRef = useRef<number>(performance.now());
  const curWordIdRef = useRef<number>(1);
  const curWordSeedRef = useRef<number>(Math.floor(Math.random() * 0x7fffffff));

  const targetSRef = useRef<number>(200);
  const drawnSRef = useRef<number>(200);
  const prevWrappedRef = useRef<boolean>(false);
  const sizeRef = useRef<{ W: number; H: number }>({
    W: typeof window !== 'undefined' ? window.innerWidth : 1440,
    H: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  // Mobile/input tracking refs
  const handledByKeydownRef = useRef<boolean>(false);
  const isComposingRef = useRef<boolean>(false);
  const prevMirroredRef = useRef<string>(SENTINEL);
  const lastTapRef = useRef<{ t: number; x: number; y: number } | null>(null);
  const lastPlantMsRef = useRef<number>(0);

  const answerOpenRef = useRef<boolean>(false);
  const answerAbortRef = useRef<AbortController | null>(null);

  // Track prefers-reduced-motion live
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Live sync page title, html/body background & theme-color meta
  useEffect(() => {
    const prevTitle = document.title;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const prevTheme = themeMeta?.getAttribute('content') ?? '#000000';
    const prevHtmlBg = document.documentElement.style.backgroundColor;
    const prevBodyBg = document.body.style.backgroundColor;

    document.title = 'Sahayak — Letterbloom';
    themeMeta?.setAttribute('content', palette.bg);
    document.documentElement.style.backgroundColor = palette.bg;
    document.body.style.backgroundColor = palette.bg;

    return () => {
      document.title = prevTitle;
      themeMeta?.setAttribute('content', prevTheme);
      document.documentElement.style.backgroundColor = prevHtmlBg;
      document.body.style.backgroundColor = prevBodyBg;
    };
  }, [palette.bg]);

  const syncLiveTextState = useCallback(() => {
    const str = lettersRef.current
      .filter((l) => l.witherAt === null)
      .map((l) => l.char)
      .join('');
    setTypedTextState(str);
  }, []);

  const updateWordLastFlags = useCallback(() => {
    const live = lettersRef.current.filter((l) => l.witherAt === null);
    for (let i = 0; i < live.length; i++) {
      const cur = live[i];
      if (cur.isSpace) {
        cur.isLastInWord = false;
        continue;
      }
      const next = live[i + 1];
      const nextIsWordEnd = !next || next.isSpace;
      if (nextIsWordEnd && !cur.isLastInWord) {
        cur.tendrilShownAt = performance.now();
        cur.tendrilRecoilAt = null;
      }
      cur.isLastInWord = nextIsWordEnd;
    }
  }, []);

  const relayout = useCallback((snap: boolean) => {
    const { W, H } = sizeRef.current;
    const cache = widthCacheRef.current!;
    const reservedBottom = answerOpenRef.current ? Math.min(H * 0.42, 340) : 0;
    const res = layoutLetters(
      lettersRef.current,
      W,
      H,
      cache,
      prevWrappedRef.current,
      snap,
      reservedBottom,
    );
    targetSRef.current = res.S;
    prevWrappedRef.current = res.wrapped;
    if (snap || lettersRef.current.length === 0) {
      drawnSRef.current = res.S;
    }
  }, []);

  useEffect(() => {
    answerOpenRef.current = answerOpen;
    relayout(false);
  }, [answerOpen, relayout]);

  useEffect(() => {
    return () => {
      answerAbortRef.current?.abort();
    };
  }, []);

  // Re-run layout when Playfair Display finishes loading
  useEffect(() => {
    let alive = true;
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.load('600 100px "Playfair Display"').then(() => {
        if (!alive) return;
        widthCacheRef.current?.clear();
        relayout(true);
      });
    }
    return () => {
      alive = false;
    };
  }, [relayout]);

  // Seed initial word "Sahayak" in Type mode on first mount
  const seededInitialRef = useRef(false);
  useEffect(() => {
    if (seededInitialRef.current || lettersRef.current.length > 0) return;
    seededInitialRef.current = true;
    const cache = widthCacheRef.current!;
    const now = performance.now();
    const initialWord = 'Sahayak';
    const wp = createWordParams(curWordSeedRef.current);

    let prev: LetterNode | null = null;
    for (let i = 0; i < initialWord.length; i++) {
      const ch = initialWord[i];
      const node: LetterNode = {
        id: nextElemId(),
        char: ch,
        wordId: curWordIdRef.current,
        wordIndex: i,
        wordParams: wp,
        isSpace: false,
        createdAt: now + i * 75,
        witherAt: null,
        cutAt: null,
        cutSeed: Math.floor(Math.random() * 0x7fffffff),
        isLastInWord: i === initialWord.length - 1,
        tendrilShownAt: now + i * 75,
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
      generateLetterStems(node, prev);
      lettersRef.current.push(node);
      prev = node;
    }
    relayout(true);
    syncLiveTextState();
  }, [relayout, syncLiveTextState]);

  // Core typing operations
  const addCharacter = useCallback(
    (ch: string) => {
      const now = performance.now();
      lastKeyMsRef.current = now;
      const cache = widthCacheRef.current!;

      const live = lettersRef.current.filter((l) => l.witherAt === null);
      const prev = live.length > 0 ? live[live.length - 1] : null;

      if (ch === ' ') {
        // Space cuts stems on previous word's last live letter & spawns burst blooms
        if (prev && !prev.isSpace) {
          prev.cutAt = now;
          prev.tendrilRecoilAt = now;
          generateSpaceCutBlooms(prev, prev.cutSeed);
        }
        curWordIdRef.current++;
        curWordSeedRef.current = Math.floor(Math.random() * 0x7fffffff);

        // Don't append multiple consecutive leading spaces if field empty
        if (live.length > 0 && !(prev && prev.isSpace)) {
          const spNode: LetterNode = {
            id: nextElemId(),
            char: ' ',
            wordId: curWordIdRef.current,
            wordIndex: 0,
            wordParams: createWordParams(curWordSeedRef.current),
            isSpace: true,
            createdAt: now,
            witherAt: null,
            cutAt: null,
            cutSeed: 0,
            isLastInWord: false,
            tendrilShownAt: now,
            tendrilRecoilAt: null,
            w: cache.measure(' '),
            tx: 0,
            ty: 0,
            drawnX: 0,
            drawnY: 0,
            leanX: 0,
            leanY: 0,
            stems: [],
            cutStems: [],
          };
          lettersRef.current.push(spNode);
        }
        updateWordLastFlags();
        relayout(false);
        syncLiveTextState();
        return;
      }

      const prevInSameWord =
        prev && !prev.isSpace && prev.wordId === curWordIdRef.current ? prev : null;
      const wordIndex = prevInSameWord ? prevInSameWord.wordIndex + 1 : 0;
      const wp = prevInSameWord
        ? prevInSameWord.wordParams
        : createWordParams(curWordSeedRef.current);

      const node: LetterNode = {
        id: nextElemId(),
        char: ch,
        wordId: curWordIdRef.current,
        wordIndex,
        wordParams: wp,
        isSpace: false,
        createdAt: now,
        witherAt: null,
        cutAt: null,
        cutSeed: Math.floor(Math.random() * 0x7fffffff),
        isLastInWord: true,
        tendrilShownAt: now,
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

      generateLetterStems(node, prevInSameWord);
      lettersRef.current.push(node);
      updateWordLastFlags();
      relayout(false);
      syncLiveTextState();
    },
    [relayout, syncLiveTextState, updateWordLastFlags],
  );

  const witherLastLetter = useCallback(() => {
    const now = performance.now();
    lastKeyMsRef.current = now;
    const arr = lettersRef.current;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i].witherAt === null) {
        const target = arr[i];
        if (target.isSpace) {
          arr.splice(i, 1);
          // Recompute current word context & undo cut blooms on exposed word-last letter
          const liveNow = arr.filter((l) => l.witherAt === null);
          const exposed = liveNow[liveNow.length - 1];
          if (exposed && !exposed.isSpace) {
            curWordIdRef.current = exposed.wordId;
            curWordSeedRef.current = exposed.wordParams.wordSeed;
            exposed.cutAt = null;
            exposed.cutStems = [];
            exposed.tendrilRecoilAt = null;
            exposed.tendrilShownAt = now;
          }
        } else {
          target.witherAt = reducedMotion ? now - 400 : now;
          if (reducedMotion) {
            arr.splice(i, 1);
          }
          // Previous letter in same word loses cut blooms & regrows tendril
          const liveNow = arr.filter((l) => l.witherAt === null);
          const prevLive = liveNow[liveNow.length - 1];
          if (prevLive && !prevLive.isSpace && prevLive.wordId === target.wordId) {
            prevLive.cutAt = null;
            prevLive.cutStems = [];
            prevLive.tendrilRecoilAt = null;
            prevLive.tendrilShownAt = now;
          } else if (liveNow.length === 0) {
            curWordIdRef.current++;
            curWordSeedRef.current = Math.floor(Math.random() * 0x7fffffff);
          }
        }
        updateWordLastFlags();
        relayout(false);
        syncLiveTextState();
        return;
      }
    }
  }, [reducedMotion, relayout, syncLiveTextState, updateWordLastFlags]);

  const clearGarden = useCallback(() => {
    lastKeyMsRef.current = performance.now();
    lettersRef.current = [];
    curWordIdRef.current++;
    curWordSeedRef.current = Math.floor(Math.random() * 0x7fffffff);
    prevWrappedRef.current = false;
    relayout(true);
    syncLiveTextState();
  }, [relayout, syncLiveTextState]);

  const resetInputSentinel = useCallback(() => {
    const inp = inputRef.current;
    if (!inp) return;
    inp.value = SENTINEL;
    prevMirroredRef.current = SENTINEL;
    try {
      inp.setSelectionRange(1, 1);
    } catch {
      // ignore
    }
  }, []);

  const focusInput = useCallback(() => {
    const inp = inputRef.current;
    if (!inp) return;
    resetInputSentinel();
    inp.focus({ preventScroll: true });
  }, [resetInputSentinel]);

  // Focus input 50 ms after load
  useEffect(() => {
    const t = window.setTimeout(focusInput, 50);
    return () => window.clearTimeout(t);
  }, [focusInput]);

  // Track visualViewport for phones & keyboard closing blur
  useEffect(() => {
    const app = appRef.current;
    if (!app) return;
    const vv = window.visualViewport;
    let prevShrunk = false;

    const updateVV = () => {
      if (!vv) {
        app.style.setProperty('--vv-top', '0px');
        app.style.setProperty('--vv-height', `${window.innerHeight}px`);
        return;
      }
      app.style.setProperty('--vv-top', `${vv.offsetTop}px`);
      app.style.setProperty('--vv-height', `${vv.height}px`);
      const shrunk = window.innerHeight - vv.height > 120;
      if (prevShrunk && !shrunk && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
      prevShrunk = shrunk;
    };

    updateVV();
    vv?.addEventListener('resize', updateVV);
    vv?.addEventListener('scroll', updateVV);
    window.addEventListener('resize', updateVV);
    return () => {
      vv?.removeEventListener('resize', updateVV);
      vv?.removeEventListener('scroll', updateVV);
      window.removeEventListener('resize', updateVV);
    };
  }, []);

  // PNG & SVG exports
  const handleExportPng = useCallback(() => {
    const { W, H } = sizeRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const off = document.createElement('canvas');
    off.width = Math.round(W * dpr);
    off.height = Math.round(H * dpr);
    const octx = off.getContext('2d');
    if (!octx) return;
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);

    renderGardenFrame({
      sink: createCanvasSink(octx),
      W,
      H,
      S: drawnSRef.current,
      nowMs: performance.now(),
      lastKeystrokeMs: lastKeyMsRef.current,
      startMs: startMsRef.current,
      letters: lettersRef.current,
      butterflies: butterfliesRef.current,
      plantedPoppies: plantedRef.current,
      palette,
      pointer: pointerRef.current,
      reducedMotion,
      hideCaret: true,
    });

    off.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'letterbloom.png');
    }, 'image/png');
  }, [palette, reducedMotion]);

  const handleExportSvg = useCallback(() => {
    const { W, H } = sizeRef.current;
    const { sink, buildSvg } = createSvgSink(W, H);
    renderGardenFrame({
      sink,
      W,
      H,
      S: drawnSRef.current,
      nowMs: performance.now(),
      lastKeystrokeMs: lastKeyMsRef.current,
      startMs: startMsRef.current,
      letters: lettersRef.current,
      butterflies: butterfliesRef.current,
      plantedPoppies: plantedRef.current,
      palette,
      pointer: pointerRef.current,
      reducedMotion,
      hideCaret: true,
    });
    const svgText = buildSvg();
    downloadBlob(
      new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }),
      'letterbloom.svg',
    );
  }, [palette, reducedMotion]);

  const handleAskInline = useCallback(async () => {
    setMenuOpen(false);
    const livePrompt = lettersRef.current
      .filter((l) => l.witherAt === null)
      .map((l) => l.char)
      .join('')
      .trim();
    const prompt =
      livePrompt || 'Hello SAHAYAK, briefly tell me what you can help me with.';

    answerAbortRef.current?.abort();
    const controller = new AbortController();
    answerAbortRef.current = controller;

    setAnswerOpen(true);
    setAnswerQuestion(prompt);
    setAnswerText('');
    setAnswerError(null);
    setAnswerMessageId(null);
    setAnswerSources([]);
    setAnswerStreaming(true);

    try {
      let convId = answerConversationId;
      if (!convId) {
        const created = await api.createConversation({
          title: prompt.slice(0, 60),
          language,
        });
        convId = created.id;
        setAnswerConversationId(convId);
      }

      let acc = '';
      await api.streamChat(
        {
          message: prompt,
          language,
          conversation_id: convId,
        },
        {
          onMeta: (meta) => {
            setAnswerConversationId(meta.conversation_id);
            if (meta.sources) setAnswerSources(meta.sources);
          },
          onChunk: (delta) => {
            acc += delta;
            setAnswerText(acc);
          },
          onDone: (done) => {
            setAnswerMessageId(done.assistant_message_id);
            if (done.sources) setAnswerSources(done.sources);
            setAnswerStreaming(false);
          },
          onError: (msg) => {
            setAnswerError(msg);
            setAnswerStreaming(false);
          },
        },
        controller.signal,
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setAnswerError(
        err instanceof Error ? err.message : 'Unable to reach SAHAYAK AI right now.',
      );
      setAnswerStreaming(false);
    }
  }, [answerConversationId, language]);

  // Global keyboard handler (Type mode + Ctrl+S / Ctrl+Shift+S + Shift/Ctrl+Enter ask + Esc close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          if (e.shiftKey) handleExportSvg();
          else handleExportPng();
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          void handleAskInline();
          return;
        }
        return;
      }
      if (e.altKey || e.isComposing || isComposingRef.current) return;

      if (e.key === 'Escape' && answerOpenRef.current) {
        e.preventDefault();
        answerAbortRef.current?.abort();
        setAnswerStreaming(false);
        setAnswerOpen(false);
        return;
      }

      const activeTag = document.activeElement?.tagName;
      if ((activeTag === 'BUTTON' || activeTag === 'A' || activeTag === 'SELECT') && (e.key === 'Enter' || e.key === ' ')) {
        return;
      }

      if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault();
        void handleAskInline();
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        handledByKeydownRef.current = true;
        window.setTimeout(() => {
          handledByKeydownRef.current = false;
        }, 0);
        witherLastLetter();
        resetInputSentinel();
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        handledByKeydownRef.current = true;
        window.setTimeout(() => {
          handledByKeydownRef.current = false;
        }, 0);
        clearGarden();
        resetInputSentinel();
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        handledByKeydownRef.current = true;
        window.setTimeout(() => {
          handledByKeydownRef.current = false;
        }, 0);
        addCharacter(' ');
        resetInputSentinel();
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        handledByKeydownRef.current = true;
        window.setTimeout(() => {
          handledByKeydownRef.current = false;
        }, 0);
        addCharacter(e.key);
        resetInputSentinel();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    addCharacter,
    clearGarden,
    handleAskInline,
    handleExportPng,
    handleExportSvg,
    resetInputSentinel,
    witherLastLetter,
  ]);

  // Mobile hidden input mirroring
  const handleHiddenInputDiff = useCallback(() => {
    if (isComposingRef.current) return;
    if (handledByKeydownRef.current) {
      handledByKeydownRef.current = false;
      resetInputSentinel();
      return;
    }

    const inp = inputRef.current;
    if (!inp) return;
    const raw = inp.value;
    const prev = prevMirroredRef.current;

    if (raw === '' && prev === SENTINEL) {
      witherLastLetter();
      resetInputSentinel();
      return;
    }

    const cleanCur = raw.replace(/\u200B/g, '');
    const cleanPrev = prev.replace(/\u200B/g, '');
    let lcp = 0;
    while (lcp < cleanCur.length && lcp < cleanPrev.length && cleanCur[lcp] === cleanPrev[lcp]) {
      lcp++;
    }
    const removed = cleanPrev.length - lcp;
    for (let i = 0; i < removed; i++) witherLastLetter();

    const added = cleanCur.slice(lcp);
    for (const ch of added) {
      if (ch === '\n' || ch === '\r') {
        clearGarden();
      } else {
        addCharacter(ch);
      }
    }

    resetInputSentinel();
  }, [addCharacter, clearGarden, resetInputSentinel, witherLastLetter]);

  // Spawn butterfly or plant poppy on canvas pointer interactions
  const spawnButterflyAt = useCallback((x: number, y: number) => {
    const now = performance.now();
    const { W } = sizeRef.current;
    const sideX = x < W * 0.5 ? -36 : W + 36;
    const enterY = 80 + Math.random() * Math.max(120, sizeRef.current.H - 160);

    // Find nearest free open (> 700ms) poppy
    const taken = new Set<number>();
    for (const bf of butterfliesRef.current) {
      if (!bf.leaving && bf.targetPoppyId !== null) taken.add(bf.targetPoppyId);
    }

    let bestLetterId: number | null = null;
    let bestPoppyId: number | null = null;
    let bestD = Infinity;
    for (const l of lettersRef.current) {
      if (l.witherAt !== null || l.isSpace) continue;
      for (const st of [...l.stems, ...(l.cutAt !== null ? l.cutStems : [])]) {
        for (const pop of st.poppies) {
          if (taken.has(pop.id)) continue;
          if (pop.lastWorldR > 2 && pop.lastOpenElapsedMs > 700) {
            const d = Math.hypot(pop.lastWorldX - x, pop.lastWorldY - y);
            if (d < bestD) {
              bestD = d;
              bestLetterId = l.id;
              bestPoppyId = pop.id;
            }
          }
        }
      }
    }

    // Cap at 6: oldest non-leaving leaves when 7th arrives
    const active = butterfliesRef.current.filter((b) => !b.leaving);
    if (active.length >= 6) {
      active[0].leaving = true;
    }

    butterfliesRef.current.push({
      id: nextElemId(),
      x: sideX,
      y: enterY,
      vx: x < W * 0.5 ? 0.16 : -0.16,
      vy: 0,
      angle: 0,
      bornAt: now,
      targetLetterId: bestLetterId,
      targetPoppyId: bestPoppyId,
      wanderX: x,
      wanderY: y,
      perched: false,
      perchedAt: 0,
      leaving: false,
      seed: Math.random() * 100,
    });
  }, []);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      setMenuOpen(false);
      pointerRef.current = { x: e.clientX, y: e.clientY };
      focusInput();

      // Only spawn butterflies / plant poppies when tapping on canvas area itself
      if (e.target !== canvasRef.current && e.target !== appRef.current) return;

      const now = performance.now();
      const prev = lastTapRef.current;
      if (
        prev &&
        now - prev.t <= 340 &&
        Math.hypot(e.clientX - prev.x, e.clientY - prev.y) <= 40 &&
        now - lastPlantMsRef.current >= 1800
      ) {
        // Double-click / double-tap -> plant a free-standing poppy
        lastPlantMsRef.current = now;
        lastTapRef.current = null;
        if (plantedRef.current.length >= 14) {
          plantedRef.current.shift();
        }
        plantedRef.current.push({
          id: nextElemId(),
          x: e.clientX,
          y: e.clientY,
          bornAt: now,
          radiusNorm: 0.24,
          rot: (Math.random() - 0.5) * 1.0,
          phase1: Math.random() * Math.PI * 2,
          phase2: Math.random() * Math.PI * 2,
          faceX: 0,
          faceY: 0,
        });
      } else {
        lastTapRef.current = { t: now, x: e.clientX, y: e.clientY };
        spawnButterflyAt(e.clientX, e.clientY);
      }
    },
    [focusInput, spawnButterflyAt],
  );

  // Main animation loop for Type mode
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const app = appRef.current;
      const W = app?.clientWidth || window.innerWidth;
      const H = app?.clientHeight || window.innerHeight;
      sizeRef.current = { W, H };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      relayout(true);
    };

    resize();
    window.addEventListener('resize', resize);
    const ro = new ResizeObserver(resize);
    if (appRef.current) ro.observe(appRef.current);

    let rafId = 0;
    const tick = () => {
      const now = performance.now();
      const dt = clamp(now - lastFrameMsRef.current, 0, 64);
      lastFrameMsRef.current = now;

      // Remove completed withered letters at 300ms
      let removedAny = false;
      lettersRef.current = lettersRef.current.filter((l) => {
        if (l.witherAt !== null && now - l.witherAt >= 300) {
          removedAny = true;
          return false;
        }
        return true;
      });
      if (removedAny) relayout(false);

      // Clean expired planted poppies (>= 60s)
      plantedRef.current = plantedRef.current.filter((p) => now - p.bornAt < 60000);

      // Ease layout & cursor lean
      const kLayout = reducedMotion ? 1 : 1 - Math.exp(-dt / 80);
      drawnSRef.current += (targetSRef.current - drawnSRef.current) * kLayout;

      const ptr = pointerRef.current;
      const reach = Math.max(260, 3.2 * drawnSRef.current);
      const dtFactor = clamp(dt / 16, 0.25, 2.5);

      for (const l of lettersRef.current) {
        l.drawnX += (l.tx - l.drawnX) * kLayout;
        l.drawnY += (l.ty - l.drawnY) * kLayout;

        if (!l.isSpace && l.witherAt === null) {
          let targetLeanX = 0;
          let targetLeanY = 0;
          if (ptr && !reducedMotion) {
            const dx = ptr.x - l.drawnX;
            const dy = ptr.y - (l.drawnY - 0.6 * drawnSRef.current);
            const d = Math.hypot(dx, dy);
            if (d < reach && d > 0.001) {
              const str = smoothstep(1 - d / reach);
              targetLeanX = (dx / d) * str;
              targetLeanY = (dy / d) * str;
            }
          }
          const kl = clamp(0.07 * dtFactor, 0, 1);
          l.leanX += (targetLeanX - l.leanX) * kl;
          l.leanY += (targetLeanY - l.leanY) * kl;

          // Update poppy face vectors (within 300 px)
          const kf = clamp(0.09 * dtFactor, 0, 1);
          for (const st of [...l.stems, ...l.cutStems]) {
            for (const pop of st.poppies) {
              let tfx = 0;
              let tfy = 0;
              if (ptr && !reducedMotion && pop.lastWorldR > 1) {
                const dx = ptr.x - pop.lastWorldX;
                const dy = ptr.y - pop.lastWorldY;
                const d = Math.hypot(dx, dy);
                if (d < 300 && d > 0.001) {
                  const str = smoothstep(1 - d / 300) * Math.min(1, d / 40);
                  tfx = (dx / d) * str;
                  tfy = (dy / d) * str;
                }
              }
              pop.faceX += (tfx - pop.faceX) * kf;
              pop.faceY += (tfy - pop.faceY) * kf;
            }
          }
        }
      }

      // Planted poppy face vectors
      const kf = clamp(0.09 * dtFactor, 0, 1);
      for (const pp of plantedRef.current) {
        let tfx = 0;
        let tfy = 0;
        if (ptr && !reducedMotion) {
          const dx = ptr.x - pp.x;
          const dy = ptr.y - pp.y;
          const d = Math.hypot(dx, dy);
          if (d < 300 && d > 0.001) {
            const str = smoothstep(1 - d / 300) * Math.min(1, d / 40);
            tfx = (dx / d) * str;
            tfy = (dy / d) * str;
          }
        }
        pp.faceX += (tfx - pp.faceX) * kf;
        pp.faceY += (tfy - pp.faceY) * kf;
      }

      // Step butterflies
      butterfliesRef.current = stepButterflies(
        butterfliesRef.current,
        lettersRef.current,
        now,
        dt,
        sizeRef.current.W,
        sizeRef.current.H,
        reducedMotion,
      );

      // Render frame
      renderGardenFrame({
        sink: createCanvasSink(ctx),
        W: sizeRef.current.W,
        H: sizeRef.current.H,
        S: drawnSRef.current,
        nowMs: now,
        lastKeystrokeMs: lastKeyMsRef.current,
        startMs: startMsRef.current,
        letters: lettersRef.current,
        butterflies: butterfliesRef.current,
        plantedPoppies: plantedRef.current,
        palette,
        pointer: ptr,
        reducedMotion,
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ro.disconnect();
    };
  }, [palette, reducedMotion, relayout]);

  const isDarkPalette = !isLightBackground(palette.bg);
  const fullChatHref = answerConversationId
    ? `/app/assistant?cid=${answerConversationId}`
    : '/app/assistant';
  const posterHref = typedTextState.trim()
    ? `/app/poster?words=${encodeURIComponent(typedTextState.trim())}`
    : '/app/poster';
  const answerIsSaved =
    answerMessageId !== null ? isSaved('assistant_response', answerMessageId) : false;

  const cssVars = {
    '--lb-bg': palette.bg,
    '--lb-type': palette.type,
    '--bar-line': barLine,
    backgroundColor: palette.bg,
  } as React.CSSProperties;

  return (
    <div
      ref={appRef}
      style={cssVars}
      className="lb-app"
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={(e) => {
        pointerRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        if (e.pointerType === 'touch') pointerRef.current = null;
      }}
      onPointerCancel={() => {
        pointerRef.current = null;
      }}
      onPointerLeave={() => {
        pointerRef.current = null;
      }}
    >
      {/* Hidden input for live typing & mobile keyboard */}
      <input
        ref={inputRef}
        type="text"
        className="lb-input"
        aria-label="Type to grow a garden"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        defaultValue={SENTINEL}
        onInput={handleHiddenInputDiff}
        onCompositionStart={() => {
          isComposingRef.current = true;
        }}
        onCompositionEnd={() => {
          isComposingRef.current = false;
          handleHiddenInputDiff();
        }}
      />

      {/* Top-right controls: SAHAYAK AI workspace navigation + Ask inline */}
      <div
        className="lb-top-right"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <nav className="lb-sahayak-nav" aria-label="SAHAYAK AI navigation">
          <Link to="/app/assistant" className="lb-sahayak-link">
            Assistant
          </Link>
          <Link to="/app/schemes" className="lb-sahayak-link">
            Schemes
          </Link>
          <Link to="/app/scholarships" className="lb-sahayak-link">
            Scholarships
          </Link>
          <Link to="/app/documents" className="lb-sahayak-link">
            Documents
          </Link>
          <Link to="/app/saved" className="lb-sahayak-link">
            Saved
          </Link>
          <Link to={posterHref} className="lb-sahayak-link">
            Poster
          </Link>
          <button
            type="button"
            onClick={() => void handleAskInline()}
            className="lb-sahayak-link lb-sahayak-ask"
            title={
              typedTextState.trim()
                ? `Ask SAHAYAK AI about "${typedTextState.trim()}" (Shift+Enter)`
                : 'Ask SAHAYAK AI (Shift+Enter)'
            }
          >
            {answerStreaming ? 'Thinking…' : 'Ask SAHAYAK'}
          </button>
        </nav>

        <button
          type="button"
          className="lb-menu-btn"
          onClick={() => void handleAskInline()}
          aria-label="Ask SAHAYAK AI"
        >
          {answerStreaming ? '…' : 'Ask'}
        </button>

        <div className="relative">
          <button
            type="button"
            className="lb-menu-btn"
            aria-expanded={menuOpen}
            aria-label="Open SAHAYAK AI tools"
            onClick={() => setMenuOpen((o) => !o)}
          >
            SAHAYAK ▾
          </button>
          {menuOpen && (
            <div className="lb-menu-popover">
              <button
                type="button"
                className="lb-menu-item"
                onClick={() => void handleAskInline()}
              >
                <span>
                  {typedTextState.trim() ? `Ask about "${typedTextState.trim()}"` : 'Ask SAHAYAK AI'}
                </span>
                <span>↵</span>
              </button>
              <Link to="/app/assistant" className="lb-menu-item">
                <span>AI Assistant</span>
              </Link>
              <Link to="/app/schemes" className="lb-menu-item">
                <span>Government Schemes</span>
              </Link>
              <Link to="/app/scholarships" className="lb-menu-item">
                <span>Scholarships</span>
              </Link>
              <Link to="/app/documents" className="lb-menu-item">
                <span>Document Assistant</span>
              </Link>
              <Link to="/app/saved" className="lb-menu-item">
                <span>Saved Items</span>
              </Link>
              <Link to={posterHref} className="lb-menu-item">
                <span>Poster Studio</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Type mode canvas & controls */}
      <canvas ref={canvasRef} className="lb-canvas" />

          <Link
            to="/"
            className="lb-wordmark"
            style={{ color: palette.type }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            aria-label="Go to SAHAYAK landing page"
          >
            sahayak
          </Link>

          {answerOpen && (
            <div
              className="lb-answer-wrap"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              <section
                className="lb-answer-card"
                aria-live="polite"
                aria-label="SAHAYAK AI Answer"
              >
                <div className="lb-answer-head">
                  <div className="lb-answer-meta">
                    <span
                      className={`lb-answer-dot${answerStreaming ? ' animate-pulse' : ''}`}
                      style={{ backgroundColor: palette.flower }}
                    />
                    <span className="font-medium">SAHAYAK</span>
                    {isOfflineMode && (
                      <span
                        className="rounded-full border px-2 py-0.5 font-mono text-[10px] opacity-80"
                        style={{ borderColor: 'currentColor' }}
                      >
                        Offline DB
                      </span>
                    )}
                    <span className="lb-answer-prompt">{answerQuestion}</span>
                  </div>
                  <div className="lb-answer-actions">
                    <select
                      aria-label="Answer language"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                      className="lb-answer-select"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {answerMessageId !== null && (
                      <button
                        type="button"
                        className="lb-answer-btn"
                        onClick={() => void toggleSave('assistant_response', answerMessageId)}
                      >
                        {answerIsSaved ? 'Saved' : 'Save'}
                      </button>
                    )}
                    <Link to={fullChatHref} className="lb-answer-btn">
                      Full Chat ↗
                    </Link>
                    <button
                      type="button"
                      className="lb-answer-btn"
                      aria-label="Close answer"
                      onClick={() => {
                        answerAbortRef.current?.abort();
                        setAnswerStreaming(false);
                        setAnswerOpen(false);
                        focusInput();
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div className="lb-answer-body">
                  {answerError ? (
                    <p style={{ color: palette.flower }}>{answerError}</p>
                  ) : answerText ? (
                    <FormattedText content={answerText} inverse={isDarkPalette} />
                  ) : (
                    <p style={{ opacity: 0.7 }}>Thinking...</p>
                  )}

                  {answerSources.length > 0 && (
                    <div className="lb-answer-sources">
                      {answerSources.map((src, sIdx) =>
                        src.official_url ? (
                          <a
                            key={`${src.title}-${sIdx}`}
                            href={src.official_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="lb-answer-source"
                          >
                            {src.title} ↗
                          </a>
                        ) : (
                          <span key={`${src.title}-${sIdx}`} className="lb-answer-source">
                            {src.title}
                          </span>
                        ),
                      )}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          <div className="lb-bottom-bar">
            <div className="lb-hints">
              <span>
                <span className="lb-hint-fine">type to grow</span>
                <span className="lb-hint-touch">tap to type</span>
              </span>
              <span>space cuts</span>
              <span>
                <span className="lb-hint-fine">backspace withers</span>
                <span className="lb-hint-touch">⌫ withers</span>
              </span>
              <span>
                <span className="lb-hint-fine">enter clears</span>
                <span className="lb-hint-touch">return clears</span>
              </span>
              <span className="lb-hint-ask">shift+enter asks</span>
            </div>

            <div
              className="lb-controls"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="lb-swatches" role="radiogroup" aria-label="Color palette">
                {PALETTES.map((p, idx) => {
                  const isActive = idx === paletteIdx;
                  const sameBg = p.bg.toLowerCase() === palette.bg.toLowerCase();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      aria-label={p.name}
                      title={p.name}
                      onClick={() => {
                        setPaletteIdx(idx);
                        focusInput();
                      }}
                      style={{ backgroundColor: p.bg }}
                      className={`lb-swatch${isActive ? ' is-active' : ''}${sameBg ? ' is-same-bg' : ''}`}
                    >
                      <span
                        className="lb-swatch-dot"
                        style={{ backgroundColor: p.flower }}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="lb-export-group">
                <button
                  type="button"
                  className="lb-pill-btn"
                  onClick={handleExportPng}
                >
                  PNG
                </button>
                <button
                  type="button"
                  className="lb-pill-btn"
                  onClick={handleExportSvg}
                >
                  SVG
                </button>
              </div>
            </div>
          </div>
    </div>
  );
}
