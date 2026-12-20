import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

const VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260912_104036_bd6924f6-3c8e-417e-8465-6d03c8c2e9e6.mp4';
const POSTER_URL =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/82e7eb75-c65f-490a-99b5-f3d1cad54200.webp';

function ArrowIcon() {
  return (
    <svg className="arw" viewBox="0 0 12 10" fill="none" aria-hidden="true">
      <path
        d="M0.8 5h10M7.1 1.4 10.9 5l-3.8 3.6"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const HERO_STYLES = `
.sahayak-landing{
  --u: min(calc(100vw / 1280), calc(100dvh / 760));
  --ink:        #ffffff;
  --ink-muted:  #ededed;
  --panel:      #181818;
  --white-btn:  #fdfdfd;
  --btn-ink:    #050505;
  --glass-fill: rgba(0,0,0,.78);
  --glass-line: rgba(255,255,255,.09);
  --dx: 8.5;
  --dy: 13.1;
  --e-reveal: cubic-bezier(.16, 1, .3, 1);
  --e-soft:   cubic-bezier(.25, .8, .3, 1);
  font-family:'Plus Jakarta Sans', 'PJS', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  -webkit-font-smoothing:antialiased;
  -moz-osx-font-smoothing:grayscale;
  text-rendering:geometricPrecision;
  color:var(--ink);
  position:relative;width:100vw;height:100dvh;overflow:hidden;background:#000;
}
@supports not (height: 100dvh){
  .sahayak-landing{--u: min(calc(100vw / 1280), calc(100vh / 760));height:100vh}
}
.sahayak-landing *, .sahayak-landing *::before, .sahayak-landing *::after{box-sizing:border-box}

.sahayak-landing .bg{
  position:absolute;left:50%;top:50%;
  transform:translate(-50%,-50%);
  width:max(100vw, calc(100dvh * 1.6));
  height:max(62.5vw, 100dvh);
  background:
    radial-gradient(64% 52% at 50% 42%, rgba(124, 58, 237, 0.34), rgba(59, 7, 100, 0.22) 45%, #000 84%),
    #000;
}
@supports not (height: 100dvh){
  .sahayak-landing .bg{width:max(100vw, calc(100vh * 1.6));height:max(62.5vw, 100vh)}
}
.sahayak-landing .bg-video{
  position:absolute;inset:0;
  width:100%;height:100%;
  object-fit:cover;
  object-position:51% 8%;
  display:block;
  background-color:#000;
  pointer-events:none;
  opacity:0;
  transition:opacity .9s linear;
}
.sahayak-landing .bg-video.is-active{opacity:1}

.sahayak-landing .nav{
  position:absolute;top:0;left:0;right:0;height:calc(67 * var(--u));
  display:flex;align-items:center;
  padding-left:calc(24.5 * var(--u));padding-right:calc(50.7 * var(--u));z-index:3;
}
.sahayak-landing .logo{
  font-weight:800;font-size:calc(26 * var(--u));letter-spacing:calc(0.45 * var(--u));
  transform:translateY(calc(-2.4 * var(--u)));line-height:1;color:var(--ink);
  text-decoration:none;white-space:nowrap;
}
.sahayak-landing .nav-links{
  position:absolute;left:50%;top:50%;
  transform:translate(-50%,-50%) translateX(calc(-23 * var(--u)));
  display:flex;align-items:center;gap:calc(24.3 * var(--u));white-space:nowrap;
}
.sahayak-landing .nav-links a{
  color:var(--ink-muted);text-decoration:none;font-size:calc(11.5 * var(--u));
  font-weight:500;letter-spacing:calc(-0.15 * var(--u));line-height:1;
  transition:color .18s ease;
}
.sahayak-landing .nav-links a:hover{color:#fff}

.sahayak-landing .nav-actions{margin-left:auto;display:flex;align-items:center;gap:calc(6.8 * var(--u))}

.sahayak-landing .btn{
  display:inline-flex;align-items:center;justify-content:center;
  font-family:inherit;text-decoration:none;white-space:nowrap;border:0;cursor:pointer;
}
.sahayak-landing .btn-login{
  height:calc(28 * var(--u));padding:0 calc(12.9 * var(--u));
  border-radius:calc(14 * var(--u));background:var(--panel);color:#e8e8e8;
  font-size:calc(11.5 * var(--u));font-weight:500;letter-spacing:calc(-0.15 * var(--u));
  transition:background .18s ease,color .18s ease;
}
.sahayak-landing .btn-login:hover{background:#232323;color:#fff}

.sahayak-landing .btn-nav-start{
  height:calc(28 * var(--u));padding-left:calc(13.5 * var(--u));
  padding-right:calc(14.5 * var(--u));border-radius:calc(14 * var(--u));
  background:var(--white-btn);color:var(--btn-ink);font-size:calc(11.1 * var(--u));
  font-weight:500;letter-spacing:0;gap:calc(7 * var(--u));
  transition:background .18s ease;
}
.sahayak-landing .btn-nav-start:hover{background:#fff}
.sahayak-landing .arw{flex:0 0 auto;display:block}
.sahayak-landing .btn-nav-start .arw{width:calc(11.5 * var(--u));height:calc(9.6 * var(--u))}

.sahayak-landing .burger{
  display:none;margin-left:auto;width:calc(40 * var(--u));
  height:calc(28 * var(--u));align-items:center;justify-content:center;
  background:var(--panel);border-radius:calc(14 * var(--u));border:0;cursor:pointer;padding:0;
}
.sahayak-landing .burger span{
  display:block;width:16px;height:1.5px;background:#ededed;border-radius:2px;position:relative;
}
.sahayak-landing .burger span::before,
.sahayak-landing .burger span::after{
  content:"";position:absolute;left:0;width:16px;height:1.5px;
  background:#ededed;border-radius:2px;
}
.sahayak-landing .burger span::before{top:-5px}
.sahayak-landing .burger span::after{top:5px}

.sahayak-landing .hero-inner{
  position:absolute;left:50%;top:50%;
  transform:translate(-50%,-50%) translate(calc(var(--dx) * var(--u)), calc(var(--dy) * var(--u)));
  width:max-content;text-align:center;z-index:2;
}
.sahayak-landing .ln{display:block}
.sahayak-landing .ln-i{display:block}
.sahayak-landing h1{
  margin:0;font-weight:500;font-size:calc(89 * var(--u));
  line-height:calc(90 * var(--u));letter-spacing:calc(-1 * var(--u));color:var(--ink);
}
.sahayak-landing .sub{
  margin:calc(16.1 * var(--u)) 0 0;font-weight:300;font-size:calc(17.4 * var(--u));
  line-height:calc(27 * var(--u));letter-spacing:calc(-0.30 * var(--u));color:#f6f6f6;
}
.sahayak-landing .ctas{
  margin-top:calc(21.8 * var(--u));display:flex;align-items:center;
  justify-content:center;transform:translateX(calc(-0.75 * var(--u)));
  gap:calc(7 * var(--u));
}
.sahayak-landing .btn-lg{
  height:calc(39 * var(--u));border-radius:calc(19.5 * var(--u));
  font-size:calc(13.3 * var(--u));font-weight:500;
  letter-spacing:calc(-0.3 * var(--u));gap:calc(9 * var(--u));
}
.sahayak-landing .btn-primary{
  background:var(--white-btn);color:var(--btn-ink);
  padding-left:calc(18.2 * var(--u));padding-right:calc(19.2 * var(--u));
  transition:background .18s ease,transform .18s ease;
}
.sahayak-landing .btn-primary:hover{background:#fff}
.sahayak-landing .btn-ghost{
  background:var(--glass-fill);color:#d9d9d9;padding:0 calc(17.4 * var(--u));
  border:1px solid var(--glass-line);-webkit-backdrop-filter:blur(2px);
  backdrop-filter:blur(2px);transition:background .18s ease,border-color .18s ease;
}
.sahayak-landing .btn-ghost:hover{background:rgba(0,0,0,.66);border-color:rgba(255,255,255,.16)}
.sahayak-landing .btn-lg .arw{width:calc(13 * var(--u));height:calc(10.8 * var(--u))}

.sahayak-landing a:focus-visible,
.sahayak-landing button:focus-visible{
  outline:2px solid #a78bfa;outline-offset:3px;border-radius:99px;
}

.sahayak-landing .menu{display:none}
@keyframes menuIn{from{opacity:0;transform:translateY(-6px) scale(.985)}to{opacity:1;transform:none}}

/* TABLET <= 1160px */
@media (max-width:1160px){
  .sahayak-landing{
    --u: min(
      max(0.9px, min(calc(100vw / 1280), calc(100dvh / 760))),
      calc((100vw - 72px) / 575),
      calc(100dvh / 620)
    );
  }
  .sahayak-landing .nav{
    height:max(58px, calc(67 * var(--u)));
    padding-left:max(24px, calc(28 * var(--u)));
    padding-right:max(24px, calc(28 * var(--u)));
  }
  .sahayak-landing .nav-links,.sahayak-landing .nav-actions{display:none}
  .sahayak-landing .burger{
    display:flex;width:max(46px, calc(48 * var(--u)));
    height:max(38px, calc(34 * var(--u)));border-radius:999px;
  }
  .sahayak-landing .hero-inner{max-width:calc(100vw - 48px)}
  .sahayak-landing .sub{font-size:max(16px, calc(17.4 * var(--u)));line-height:max(25px, calc(27 * var(--u)))}
  .sahayak-landing .ctas{margin-top:max(26px, calc(21.8 * var(--u)));gap:max(10px, calc(7 * var(--u)))}
  .sahayak-landing .btn-lg{
    height:max(44px, calc(39 * var(--u)));border-radius:max(22px, calc(19.5 * var(--u)));
    font-size:max(15px, calc(13.3 * var(--u)));gap:max(10px, calc(9 * var(--u)));
  }
  .sahayak-landing .btn-primary{
    padding-left:max(21px, calc(18.2 * var(--u)));
    padding-right:max(22px, calc(19.2 * var(--u)));
  }
  .sahayak-landing .btn-ghost{
    padding-left:max(20px, calc(17.4 * var(--u)));
    padding-right:max(21px, calc(18.4 * var(--u)));
  }
  .sahayak-landing .btn-lg .arw{width:max(14px, calc(13 * var(--u)));height:max(11.6px, calc(10.8 * var(--u)))}
  .sahayak-landing .menu{
    position:absolute;top:calc(max(58px, calc(67 * var(--u))) - 6px);
    right:max(24px, calc(28 * var(--u)));width:min(320px, calc(100vw - 48px));
    background:rgba(10,10,12,.86);-webkit-backdrop-filter:blur(22px);
    backdrop-filter:blur(22px);border:1px solid rgba(255,255,255,.09);
    border-radius:20px;padding:10px 8px 12px;flex-direction:column;
    box-shadow:0 24px 60px rgba(0,0,0,.55);transform-origin:top right;z-index:5;
  }
  .sahayak-landing .menu.open{display:flex;animation:menuIn .18s ease both}
  .sahayak-landing .menu a{
    color:var(--ink-muted);text-decoration:none;font-size:15px;font-weight:500;
    letter-spacing:calc(-0.15 * var(--u));padding:12px 14px;border-radius:12px;
    transition:background .18s ease,color .18s ease;
  }
  .sahayak-landing .menu a:hover{background:rgba(255,255,255,.06);color:#fff}
  .sahayak-landing .menu .divider{height:1px;background:rgba(255,255,255,.08);margin:8px 14px}
  .sahayak-landing .menu .m-start{
    display:flex;align-items:center;justify-content:center;gap:9px;
    background:var(--white-btn);color:var(--btn-ink);margin:6px 8px 0;padding:13px 16px;
    border-radius:14px;font-weight:600;
  }
  .sahayak-landing .menu .m-start:hover{background:#fff;color:var(--btn-ink)}
  .sahayak-landing .menu .m-start .arw{width:13px;height:11px}
}

/* MOBILE <= 552px */
@media (max-width:552px){
  .sahayak-landing{--u:1px}
  .sahayak-landing .nav{height:56px;padding:0 20px}
  .sahayak-landing .logo{font-size:22px;letter-spacing:-.4px}
  .sahayak-landing .burger{width:42px;height:36px}
  .sahayak-landing .hero-inner{
    position:absolute;left:0;right:0;top:50%;width:auto;max-width:none;
    padding:0 20px;transform:translateY(-47%);
  }
  .sahayak-landing h1{font-size:min(74px, calc((100vw - 44px) / 6.9));line-height:1.04;letter-spacing:-.02em}
  .sahayak-landing .sub{
    margin-top:16px;font-size:clamp(15.5px, 4vw, 16.5px);line-height:1.6;
    letter-spacing:0;max-width:42ch;margin-left:auto;margin-right:auto;
  }
  .sahayak-landing .sub br{display:none}
  .sahayak-landing .ctas{margin-top:24px;gap:10px;transform:none;flex-wrap:wrap}
  .sahayak-landing .btn-lg{height:46px;border-radius:23px;font-size:15px;gap:9px}
  .sahayak-landing .btn-primary{padding-left:20px;padding-right:21px}
  .sahayak-landing .btn-ghost{padding-left:19px;padding-right:20px}
  .sahayak-landing .btn-lg .arw{width:13px;height:11px}
  .sahayak-landing .menu{top:50px;left:16px;right:16px;width:auto}
  .sahayak-landing .menu a{font-size:15.5px;padding:13px 14px}
  .sahayak-landing .menu .m-start{padding:14px 16px}
}

/* NARROW PHONES <= 353px */
@media (max-width:353px){
  .sahayak-landing .ctas{flex-direction:column;align-items:center}
  .sahayak-landing .btn-lg{width:min(100%,272px)}
}

/* SHORT LANDSCAPE */
@media (max-width:552px) and (max-height:460px){
  .sahayak-landing h1{font-size:min(44px, calc((100vw - 44px) / 6.9))}
  .sahayak-landing .sub{margin-top:12px;font-size:15px;line-height:1.5}
  .sahayak-landing .ctas{margin-top:18px}
  .sahayak-landing .hero-inner{transform:translateY(-44%)}
}

/* ENTRANCE SEQUENCE */
html.anim .sahayak-landing .ln{overflow:hidden;padding-top:.26em;margin-top:-.26em}
html.anim .sahayak-landing .ln-i{transform:translateY(100%)}
html.anim .sahayak-landing .logo,
html.anim .sahayak-landing .nav-links a,
html.anim .sahayak-landing .nav-actions .btn,
html.anim .sahayak-landing .burger,
html.anim .sahayak-landing .sub,
html.anim .sahayak-landing .ctas .btn{opacity:0}
.sahayak-landing .ln-i,
.sahayak-landing .logo,
.sahayak-landing .nav-links a,
.sahayak-landing .nav-actions .btn,
.sahayak-landing .sub,
.sahayak-landing .ctas .btn{will-change:transform,opacity}

@keyframes lineRise{from{transform:translateY(100%)}to{transform:translateY(0)}}
@keyframes subIn{from{opacity:0;transform:translateY(calc(14 * var(--u)));filter:blur(4px)}to{opacity:1;transform:none;filter:blur(0)}}
@keyframes subInFlat{from{opacity:0;transform:translateY(calc(12 * var(--u)))}to{opacity:1;transform:none}}
@keyframes pillIn{from{opacity:0;transform:translateY(calc(8 * var(--u))) scale(.972)}to{opacity:1;transform:none}}
@keyframes liftIn{from{opacity:0;transform:translateY(calc(9 * var(--u)))}to{opacity:1;transform:none}}
@keyframes logoIn{
  from{opacity:0;transform:translateY(calc(-2.4 * var(--u))) translateY(calc(9 * var(--u)))}
  to{opacity:1;transform:translateY(calc(-2.4 * var(--u)))}
}

html.anim.go .sahayak-landing .ln-i{animation:lineRise 1.05s var(--e-reveal) both}
html.anim.go .sahayak-landing .ln:nth-child(1) .ln-i{animation-delay:.12s}
html.anim.go .sahayak-landing .ln:nth-child(2) .ln-i{animation-delay:.22s}
html.anim.go .sahayak-landing .logo{animation:logoIn .62s var(--e-soft) .46s both}
html.anim.go .sahayak-landing .nav-links a{animation:liftIn .55s var(--e-soft) both}
html.anim.go .sahayak-landing .nav-links a:nth-child(1){animation-delay:.540s}
html.anim.go .sahayak-landing .nav-links a:nth-child(2){animation-delay:.585s}
html.anim.go .sahayak-landing .nav-links a:nth-child(3){animation-delay:.630s}
html.anim.go .sahayak-landing .nav-links a:nth-child(4){animation-delay:.675s}
html.anim.go .sahayak-landing .nav-links a:nth-child(5){animation-delay:.720s}
html.anim.go .sahayak-landing .sub{animation:subIn .85s var(--e-reveal) .58s both}
html.anim.go .sahayak-landing .btn-login{animation:pillIn .55s var(--e-soft) .68s both}
html.anim.go .sahayak-landing .burger{animation:pillIn .55s var(--e-soft) .68s both}
html.anim.go .sahayak-landing .btn-nav-start{animation:pillIn .55s var(--e-soft) .73s both}
html.anim.go .sahayak-landing .ctas .btn-primary{animation:pillIn .70s var(--e-reveal) .90s both}
html.anim.go .sahayak-landing .ctas .btn-ghost{animation:pillIn .70s var(--e-reveal) .97s both}

@media (max-width:552px){
  html.anim.go .sahayak-landing .sub{animation-name:subInFlat}
  html.anim.go .sahayak-landing .ln-i{animation-duration:.92s}
  html.anim.go .sahayak-landing .ctas .btn-primary{animation-delay:.84s}
  html.anim.go .sahayak-landing .ctas .btn-ghost{animation-delay:.90s}
}

@media (prefers-reduced-motion:reduce){
  html.anim .sahayak-landing .ln{overflow:visible;padding-top:0;margin-top:0}
  html.anim .sahayak-landing .ln-i{transform:none}
  html.anim .sahayak-landing .logo,
  html.anim .sahayak-landing .nav-links a,
  html.anim .sahayak-landing .nav-actions .btn,
  html.anim .sahayak-landing .burger,
  html.anim .sahayak-landing .sub,
  html.anim .sahayak-landing .ctas .btn{opacity:1}
  .sahayak-landing *{transition:none!important;animation:none!important}
}
`;

export function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const burgerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLElement | null>(null);

  // A) Entrance sequence (runs once on first load, then detaches)
  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      root.classList.remove('anim', 'go');
      return;
    }

    root.classList.add('anim');
    let started = false;
    let cleaned = false;
    let bootTimer = 0;
    let safetyTimer = 0;

    const clean = () => {
      if (cleaned) return;
      cleaned = true;
      window.clearTimeout(safetyTimer);
      document.removeEventListener('animationend', onEnd, true);
      root.classList.remove('anim', 'go');
    };

    const onEnd = (e: AnimationEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.animationName === 'pillIn' && target?.classList.contains('btn-ghost')) {
        clean();
      }
    };

    const start = () => {
      if (started || cleaned) return;
      started = true;
      window.clearTimeout(bootTimer);
      document.addEventListener('animationend', onEnd, true);
      safetyTimer = window.setTimeout(clean, 2600);
      root.classList.add('go');
    };

    bootTimer = window.setTimeout(start, 900);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(start, start);
    } else {
      start();
    }

    return () => {
      window.clearTimeout(bootTimer);
      clean();
    };
  }, []);

  // B) Burger menu outside-click & Escape handling
  useEffect(() => {
    if (!menuOpen) return;

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        burgerRef.current &&
        !menuRef.current.contains(target) &&
        !burgerRef.current.contains(target)
      ) {
        setMenuOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        burgerRef.current?.focus();
      }
    };

    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  // C) Dual-video cross-fade loop (10.04s clip)
  useEffect(() => {
    const a = videoARef.current;
    const b = videoBRef.current;
    if (!a || !b) return;

    a.muted = true;
    b.muted = true;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      a.removeAttribute('autoplay');
      a.pause();
      b.pause();
      try {
        a.currentTime = 0;
      } catch {
        // ignore if metadata not yet loaded
      }
      return;
    }

    const FADE = 0.9;
    let cur: HTMLVideoElement = a;
    let nxt: HTMLVideoElement = b;
    let swapping = false;
    let fadeTimer = 0;

    const playSafe = (v: HTMLVideoElement) => {
      const p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    };

    playSafe(a);

    const tick = () => {
      if (swapping || !cur.duration) return;
      if (cur.duration - cur.currentTime > FADE) return;

      swapping = true;
      const out = cur;
      nxt.currentTime = 0;
      playSafe(nxt);
      nxt.classList.add('is-active');
      out.classList.remove('is-active');
      cur = nxt;
      nxt = out;

      fadeTimer = window.setTimeout(() => {
        out.pause();
        out.currentTime = 0;
        swapping = false;
      }, FADE * 1000 + 100);
    };

    a.addEventListener('timeupdate', tick);
    b.addEventListener('timeupdate', tick);

    return () => {
      window.clearTimeout(fadeTimer);
      a.removeEventListener('timeupdate', tick);
      b.removeEventListener('timeupdate', tick);
      a.pause();
      b.pause();
    };
  }, []);

  return (
    <main className="hero sahayak-landing">
      <style>{HERO_STYLES}</style>

      <div
        className="bg"
        role="img"
        aria-label="Stylised globe of Earth rendered as a purple dot matrix against a starfield, slowly rotating"
      >
        <video
          ref={videoARef}
          className="bg-video is-active"
          id="bgVideoA"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          poster={POSTER_URL}
        >
          <source src={VIDEO_URL} type="video/mp4" />
        </video>
        <video
          ref={videoBRef}
          className="bg-video"
          id="bgVideoB"
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          poster={POSTER_URL}
        >
          <source src={VIDEO_URL} type="video/mp4" />
        </video>
      </div>

      <header className="nav">
        <Link to="/" className="logo">
          SAHAYAK
        </Link>

        <nav className="nav-links" aria-label="Primary">
          <Link to="/app/assistant">AI Assistant</Link>
          <Link to="/app/schemes">Schemes</Link>
          <Link to="/app/scholarships">Scholarships</Link>
          <Link to="/app/documents">Documents</Link>
          <Link to="/app/saved">Saved</Link>
        </nav>

        <div className="nav-actions">
          <Link to="/app" className="btn btn-login">
            Dashboard
          </Link>
          <Link to="/app/assistant" className="btn btn-nav-start">
            Get Started
            <ArrowIcon />
          </Link>
        </div>

        <button
          ref={burgerRef}
          type="button"
          className="burger"
          id="burger"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="menu"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((prev) => !prev);
          }}
        >
          <span />
        </button>
      </header>

      <nav
        ref={menuRef}
        className={`menu${menuOpen ? ' open' : ''}`}
        id="menu"
        aria-label="Mobile"
      >
        <Link to="/app/assistant" onClick={() => setMenuOpen(false)}>
          AI Assistant
        </Link>
        <Link to="/app/schemes" onClick={() => setMenuOpen(false)}>
          Schemes
        </Link>
        <Link to="/app/scholarships" onClick={() => setMenuOpen(false)}>
          Scholarships
        </Link>
        <Link to="/app/documents" onClick={() => setMenuOpen(false)}>
          Documents
        </Link>
        <Link to="/app/saved" onClick={() => setMenuOpen(false)}>
          Saved
        </Link>
        <div className="divider" />
        <Link to="/app" onClick={() => setMenuOpen(false)}>
          Dashboard
        </Link>
        <Link
          to="/app/assistant"
          className="m-start"
          onClick={() => setMenuOpen(false)}
        >
          Get Started
          <ArrowIcon />
        </Link>
      </nav>

      <div className="hero-inner">
        <h1>
          <span className="ln">
            <span className="ln-i">AI assistance</span>
          </span>
          <span className="ln">
            <span className="ln-i">for everyone</span>
          </span>
        </h1>

        <p className="sub">
          Discover government schemes, check student scholarships,{' '}
          <br />
          understand uploaded PDFs in English, Hindi, or Odia, and ask{' '}
          <br />
          any question with official sources and saved history.
        </p>

        <div className="ctas">
          <Link to="/app" className="btn btn-lg btn-primary">
            Get Started
            <ArrowIcon />
          </Link>
          <Link to="/app/schemes" className="btn btn-lg btn-ghost">
            Browse Schemes
            <ArrowIcon />
          </Link>
        </div>
      </div>
    </main>
  );
}
