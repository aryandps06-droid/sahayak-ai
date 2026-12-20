import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PALETTES, type Palette } from '../letterbloom/palettes';
import { GlyphWidthCache } from '../letterbloom/garden';
import {
  POSTER_PRESETS,
  type PosterGarden,
  type PosterPresetId,
  buildPosterGarden,
  exportPosterFramesZip,
  exportPosterVideo,
  pickSupportedVideoMime,
  renderPosterFrame,
} from '../letterbloom/poster';
import '../letterbloom/letterbloom.css';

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

export function PosterPage() {
  const [searchParams] = useSearchParams();
  const initialWords = (searchParams.get('words') ?? '').trim().slice(0, 40) || 'Sahayak';

  const [paletteIdx, setPaletteIdx] = useState(0);
  const [posterWords, setPosterWords] = useState(initialWords);
  const [posterSeed, setPosterSeed] = useState(7);
  const [posterPreset, setPosterPreset] = useState<PosterPresetId>('breathe');
  const [exportStatus, setExportStatus] = useState('');
  const [exportBusy, setExportBusy] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const palette: Palette = PALETTES[paletteIdx] ?? PALETTES[0];
  const posterCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const posterGardenRef = useRef<PosterGarden | null>(null);
  const posterStartMsRef = useRef<number>(performance.now());
  const widthCacheRef = useRef<GlyphWidthCache | null>(null);
  if (!widthCacheRef.current) {
    widthCacheRef.current = new GlyphWidthCache();
  }

  const videoSupport = useMemo(() => pickSupportedVideoMime(), []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    let alive = true;
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.load('600 100px "Playfair Display"').then(() => {
        if (!alive) return;
        widthCacheRef.current?.clear();
        posterGardenRef.current = buildPosterGarden(
          posterWords,
          posterSeed,
          widthCacheRef.current!,
        );
      });
    }
    return () => {
      alive = false;
    };
  }, [posterSeed, posterWords]);

  useEffect(() => {
    posterGardenRef.current = buildPosterGarden(
      posterWords,
      posterSeed,
      widthCacheRef.current!,
    );
    posterStartMsRef.current = performance.now();
  }, [posterSeed, posterWords]);

  useEffect(() => {
    const canvas = posterCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const tick = () => {
      const garden = posterGardenRef.current;
      if (garden) {
        const tSec = (performance.now() - posterStartMsRef.current) / 1000;
        renderPosterFrame(ctx, garden, posterPreset, palette, tSec, reducedMotion);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [palette, posterPreset, reducedMotion]);

  const handleExportPosterVideo = async () => {
    if (exportBusy) return;
    const garden = posterGardenRef.current;
    if (!garden) return;
    setExportBusy(true);
    setExportStatus('Preparing export...');
    try {
      const { blob, ext, frames } = await exportPosterVideo({
        garden,
        preset: posterPreset,
        palette,
        reducedMotion,
        onProgress: (cur, tot) => setExportStatus(`Recording ${cur} / ${tot} frames...`),
      });
      const safeWords =
        garden.words
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'garden';
      downloadBlob(blob, `letterbloom-${safeWords}-${posterPreset}.${ext}`);
      const label = ext === 'mp4' ? 'Saved MP4' : 'Saved WebM';
      setExportStatus(`${label} · ${frames} frames`);
    } catch {
      setExportStatus('Video export failed in this browser');
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportPosterZip = async () => {
    if (exportBusy) return;
    const garden = posterGardenRef.current;
    if (!garden) return;
    setExportBusy(true);
    setExportStatus('Rendering PNG frames...');
    try {
      const { blob, filename, frames } = await exportPosterFramesZip({
        garden,
        preset: posterPreset,
        palette,
        reducedMotion,
        onProgress: (cur, tot) => setExportStatus(`Rendering ${cur} / ${tot} frames...`),
      });
      downloadBlob(blob, filename);
      setExportStatus(`Saved ZIP · ${frames} frames`);
    } catch {
      setExportStatus('ZIP export failed');
    } finally {
      setExportBusy(false);
    }
  };

  const activePresetSpec =
    POSTER_PRESETS.find((p) => p.id === posterPreset) ?? POSTER_PRESETS[0];

  return (
    <div className="lb-poster-screen lb-poster-embedded">
      <div className="lb-poster-panel">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="lb-poster-heading">Poster</h1>
            <div className="lb-poster-meta">
              1:1 · {activePresetSpec.durationSec}s loop · 30 fps
            </div>
          </div>
          <Link to="/app" className="lb-regrow-btn !mt-0 whitespace-nowrap no-underline">
            ← Garden
          </Link>
        </div>

        <div>
          <label htmlFor="lb-poster-words" className="lb-section-label">
            Words
          </label>
          <input
            id="lb-poster-words"
            type="text"
            maxLength={40}
            value={posterWords}
            onChange={(e) => setPosterWords(e.target.value)}
            className="lb-words-input"
            placeholder="Sahayak"
          />
          <button
            type="button"
            className="lb-regrow-btn"
            onClick={() => setPosterSeed(Math.floor(Math.random() * 0x7fffffff) || 1)}
          >
            Regrow garden
          </button>
        </div>

        <div>
          <span className="lb-section-label">Motion</span>
          <div className="lb-grid-2">
            {POSTER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setPosterPreset(preset.id)}
                className={`lb-motion-card${posterPreset === preset.id ? ' is-active' : ''}`}
              >
                <div className="lb-motion-title">{preset.title}</div>
                <div className="lb-motion-sub">{preset.subtitle}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="lb-section-label">Palette</span>
          <div className="lb-grid-2">
            {PALETTES.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPaletteIdx(idx)}
                className={`lb-pal-card${paletteIdx === idx ? ' is-active' : ''}`}
              >
                <div className="lb-pal-strip" style={{ backgroundColor: p.bg }}>
                  <div className="lb-pal-dots">
                    <span
                      className="lb-pal-dot-flower"
                      style={{ backgroundColor: p.flower }}
                    />
                    <span
                      className="lb-pal-dot-stem"
                      style={{ backgroundColor: p.stem }}
                    />
                  </div>
                  <span className="lb-pal-aa" style={{ color: p.type }}>
                    Aa
                  </span>
                </div>
                <div className="lb-pal-name">{p.name}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="lb-poster-export">
          <span className="lb-section-label">Export · 1080 × 1080 loop</span>
          <button
            type="button"
            className="lb-export-primary"
            disabled={exportBusy}
            onClick={handleExportPosterVideo}
          >
            {videoSupport.ext === 'mp4' ? 'Export MP4 loop' : 'Export WebM loop'}
          </button>
          <button
            type="button"
            className="lb-export-secondary"
            disabled={exportBusy}
            onClick={handleExportPosterZip}
          >
            PNG frames (.zip)
          </button>
          <div className="lb-export-status" role="status">
            {exportStatus}
          </div>
        </div>
      </div>

      <div className="lb-poster-stage">
        <canvas
          ref={posterCanvasRef}
          width={1080}
          height={1080}
          className="lb-poster-canvas"
        />
      </div>
    </div>
  );
}
