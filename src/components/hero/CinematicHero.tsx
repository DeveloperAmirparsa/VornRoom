import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext.tsx';
import { COPY } from '../../shared/i18n.ts';
import { ParticleField } from './ParticleField.tsx';
import { PortalLightEngine } from './PortalLightEngine.tsx';

interface CinematicHeroProps {
  onEnterPortal: () => void;
  onExploreFeatures: () => void;
}

const PORTAL_IMAGE_SRC = '/assets/aistudio/VornRoom_779e074f.png';

export const CinematicHero: React.FC<CinematicHeroProps> = ({
  onEnterPortal,
  onExploreFeatures,
}) => {
  const { locale, firebaseUser } = useApp();
  const t = COPY[locale];
  const isFa = locale === 'fa';
  const DirArrow = isFa ? ArrowLeft : ArrowRight;

  const heroRef = useRef<HTMLElement | null>(null);
  const pointerNormRef = useRef({ x: 0, y: 0, active: false });
  const targetPointerRef = useRef({ x: 0, y: 0, active: false });
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioGainRef = useRef<GainNode | null>(null);
  const enterTimerRef = useRef<number | null>(null);

  const [tilt, setTilt] = useState({ x: 0, y: 0, intensity: 0 });
  const [cursorPx, setCursorPx] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrollHiddenCue, setScrollHiddenCue] = useState(false);
  const [portalHovered, setPortalHovered] = useState(false);
  const [enteringPortal, setEnteringPortal] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Respect prefers-reduced-motion live
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Smooth spring-like pointer interpolation loop for 2.5D parallax & light tracking
  useEffect(() => {
    if (reducedMotion) return;
    let rafId = 0;
    const tick = () => {
      const cur = pointerNormRef.current;
      const tgt = targetPointerRef.current;
      cur.x += (tgt.x - cur.x) * 0.085;
      cur.y += (tgt.y - cur.y) * 0.085;
      cur.active = tgt.active;

      const distFromCore = Math.min(1, Math.hypot(cur.x, cur.y));
      const intensity = tgt.active ? Math.max(0, 1 - distFromCore * 0.95) : 0;

      setTilt((prev) => {
        if (
          Math.abs(prev.x - cur.x) < 0.002 &&
          Math.abs(prev.y - cur.y) < 0.002 &&
          Math.abs(prev.intensity - intensity) < 0.004
        ) {
          return prev;
        }
        return { x: cur.x, y: cur.y, intensity };
      });

      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  // Scroll-driven depth scale & scroll indicator hide
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrollHiddenCue(y > 48);
      const h = heroRef.current?.offsetHeight || window.innerHeight || 800;
      setScrollProgress(Math.min(1, Math.max(0, y / h)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Cleanup pending timer & ambient Web Audio context on unmount
  useEffect(() => {
    return () => {
      if (enterTimerRef.current) window.clearTimeout(enterTimerRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const el = heroRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetPointerRef.current = {
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
        active: true,
      };
      if (e.pointerType === 'mouse' && !reducedMotion) {
        setCursorPx({ x: e.clientX - rect.left, y: e.clientY - rect.top, visible: true });
      }
    },
    [reducedMotion]
  );

  const handlePointerLeave = useCallback(() => {
    targetPointerRef.current = { x: 0, y: 0, active: false };
    setCursorPx((prev) => ({ ...prev, visible: false }));
  }, []);

  // Optional gentle ambient pad synthesized cleanly with Web Audio API (disabled by default)
  const toggleAmbientAudio = useCallback(() => {
    if (audioEnabled) {
      if (audioGainRef.current && audioCtxRef.current) {
        const now = audioCtxRef.current.currentTime;
        audioGainRef.current.gain.setTargetAtTime(0.0001, now, 0.18);
      }
      setAudioEnabled(false);
      return;
    }

    try {
      const AudioContextCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) return;

      if (!audioCtxRef.current) {
        const ctx = new AudioContextCtor();
        const master = ctx.createGain();
        master.gain.value = 0.0001;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;

        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.value = 110; // A2

        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.value = 164.81; // E3 fifth

        const oscGain1 = ctx.createGain();
        oscGain1.gain.value = 0.04;
        const oscGain2 = ctx.createGain();
        oscGain2.gain.value = 0.018;

        osc1.connect(oscGain1);
        osc2.connect(oscGain2);
        oscGain1.connect(filter);
        oscGain2.connect(filter);
        filter.connect(master);
        master.connect(ctx.destination);

        osc1.start();
        osc2.start();
        audioCtxRef.current = ctx;
        audioGainRef.current = master;
      }

      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      if (audioGainRef.current) {
        const now = audioCtxRef.current.currentTime;
        audioGainRef.current.gain.setTargetAtTime(0.5, now, 0.35);
      }
      setAudioEnabled(true);
    } catch {
      setAudioEnabled(false);
    }
  }, [audioEnabled]);

  // Trigger luminous portal expansion transition -> Auth / Dashboard (never blocks)
  const triggerPortalEntry = useCallback(() => {
    if (enteringPortal) return;
    if (reducedMotion) {
      onEnterPortal();
      return;
    }
    setEnteringPortal(true);
    if (enterTimerRef.current) window.clearTimeout(enterTimerRef.current);
    enterTimerRef.current = window.setTimeout(() => {
      onEnterPortal();
      // Reset transition overlay gracefully after modal/route activates
      window.setTimeout(() => setEnteringPortal(false), 260);
    }, 460);
  }, [enteringPortal, onEnterPortal, reducedMotion]);

  const portalScale = enteringPortal ? 1.1 : 1 - scrollProgress * 0.04;
  const stageTranslateX = tilt.x * -10;
  const stageTranslateY = tilt.y * -7 + scrollProgress * 22;

  return (
    <section
      ref={heroRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label={isFa ? 'دروازه تعاملی VornRoom' : 'VornRoom Interactive Portal Hero'}
      className="relative isolate min-h-[100svh] w-full overflow-hidden flex flex-col justify-between bg-[#0E0726] text-[#F0F9FF] pt-16 sm:pt-20"
    >
      {/* Layer 0: Deep Violet-Indigo Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 50% 44%, #35237E 0%, #241761 42%, #130B34 76%, #0B0520 100%)',
        }}
      />

      {/* Ambient Atmospheric Wave Orbs (Far Background Parallax) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden transition-transform duration-300 ease-out"
        style={{ transform: `translate3d(${tilt.x * 16}px, ${tilt.y * 12}px, 0)` }}
      >
        <div className="vd-orb-a absolute -top-24 start-[8%] w-[30rem] h-[30rem] rounded-full bg-[#38BDF8]/14 blur-[130px]" />
        <div className="vd-orb-b absolute top-[20%] end-[6%] w-[34rem] h-[34rem] rounded-full bg-[#6366F1]/22 blur-[140px]" />
        <div className="vd-orb-c absolute bottom-[8%] left-1/2 -translate-x-1/2 w-[38rem] h-[22rem] rounded-full bg-[#38BDF8]/12 blur-[130px]" />
      </div>

      {/* Subtle fine-pointer cursor light halo */}
      {cursorPx.visible && !reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 w-64 h-64 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-200"
          style={{
            left: cursorPx.x,
            top: cursorPx.y,
            background:
              'radial-gradient(circle, rgba(103, 232, 249, 0.14) 0%, rgba(59, 40, 137, 0.06) 45%, transparent 75%)',
            mixBlendMode: 'screen',
          }}
        />
      )}

      {/* Layer 1: Outer viewport geometric sparkles flanking the artwork cleanly */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block z-10 transition-transform duration-300 ease-out"
        style={{ transform: `translate3d(${tilt.x * 18}px, ${tilt.y * 14}px, 0)` }}
      >
        <span className="absolute top-[28%] start-[11%] w-2.5 h-2.5 rounded-full bg-[#67E8F9]/80 shadow-[0_0_14px_rgba(103,232,249,0.9)]" />
        <span className="absolute top-[64%] start-[16%] w-2 h-2 rotate-45 bg-[#F0F9FF]/70 shadow-[0_0_10px_rgba(240,249,255,0.65)]" />
        <span className="absolute top-[25%] end-[12%] w-2 h-2 rotate-45 bg-[#F8F4E9]/75 shadow-[0_0_12px_rgba(248,244,233,0.7)]" />
        <span className="absolute top-[62%] end-[10%] w-2.5 h-2.5 rounded-full bg-[#38BDF8]/75 shadow-[0_0_14px_rgba(56,189,248,0.85)]" />
      </div>

      {/* Layer 2: Central Architectural Portal Artwork Stage (Desktop full-stage / Mobile crisp aspect-square centerpiece) */}
      <div className="relative flex-1 flex flex-col lg:flex-row items-center justify-center w-full">
        {/* Centered Portal Visual Container */}
        <div
          className="relative lg:absolute lg:inset-0 flex items-center justify-center pointer-events-none"
          style={{
            transform: `translate3d(${stageTranslateX}px, ${stageTranslateY}px, 0) scale(${portalScale})`,
            transition: enteringPortal
              ? 'transform 0.48s cubic-bezier(0.22, 1, 0.36, 1)'
              : 'transform 0.25s ease-out',
          }}
        >
          <div
            className="relative aspect-square w-[min(78vw,330px)] sm:w-[min(76vw,480px)] lg:w-[min(86svh,820px)] flex items-center justify-center"
            style={{
              maskImage:
                'radial-gradient(ellipse 72% 78% at 50% 50%, rgba(0,0,0,1) 58%, rgba(0,0,0,0.85) 74%, rgba(0,0,0,0) 99%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 72% 78% at 50% 50%, rgba(0,0,0,1) 58%, rgba(0,0,0,0.85) 74%, rgba(0,0,0,0) 99%)',
            }}
          >
            {!imgFailed ? (
              <img
                src={PORTAL_IMAGE_SRC}
                alt={
                  isFa
                    ? 'دروازه نوری VornRoom — ورود به دنیای ارتباطات زنده'
                    : 'VornRoom luminous architectural portal'
                }
                onError={() => setImgFailed(true)}
                className="w-full h-full object-contain select-none pointer-events-none"
                style={{
                  filter: `brightness(${enteringPortal ? 1.24 : portalHovered ? 1.09 : 1 + tilt.intensity * 0.05}) saturate(${portalHovered ? 1.08 : 1.02})`,
                  transition: 'filter 0.3s ease',
                }}
              />
            ) : (
              /* Resilient pure-CSS/SVG portal silhouette fallback */
              <svg viewBox="0 0 600 600" className="w-full h-full">
                <defs>
                  <linearGradient id="fallbackArch" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#3B2889" />
                    <stop offset="100%" stopColor="#191042" />
                  </linearGradient>
                  <linearGradient id="fallbackCore" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="60%" stopColor="#E0F2FE" />
                    <stop offset="100%" stopColor="#FFFFFF" />
                  </linearGradient>
                </defs>
                <path
                  d="M175 450 L175 290 A125 125 0 0 1 425 290 L425 450 Z"
                  fill="url(#fallbackArch)"
                />
                <path
                  d="M235 430 L235 300 A65 65 0 0 1 365 300 L365 430 Z"
                  fill="url(#fallbackCore)"
                />
                <polygon points="235,430 365,430 490,600 110,600" fill="#F0F9FF" opacity="0.88" />
              </svg>
            )}
          </div>

          {/* Interactive accessible gateway target centered over the inner arch opening */}
          <button
            type="button"
            onClick={triggerPortalEntry}
            onMouseEnter={() => setPortalHovered(true)}
            onMouseLeave={() => setPortalHovered(false)}
            onFocus={() => setPortalHovered(true)}
            onBlur={() => setPortalHovered(false)}
            aria-label={isFa ? 'ورود از دروازه VornRoom و شروع رایگان' : 'Enter VornRoom Portal'}
            className="pointer-events-auto absolute left-1/2 top-[50%] -translate-x-1/2 -translate-y-1/2 w-[135px] sm:w-[175px] lg:w-[225px] h-[185px] sm:h-[240px] lg:h-[305px] rounded-t-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#67E8F9] group"
          >
            <span className="sr-only">{t.startFree}</span>
            <span
              className={`absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1 rounded-[10px] text-[11px] font-medium tracking-wide bg-[#11092C]/80 border border-cyan-300/35 text-cyan-100 backdrop-blur-md transition-all duration-250 ${
                portalHovered
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 translate-y-2 pointer-events-none'
              }`}
            >
              {isFa ? 'ورود به دنیایی تازه' : 'Enter Portal'}
            </span>
          </button>
        </div>

        {/* Layer 3 & 4: Cinematic Volumetric Light Rays + Arch Aura */}
        <PortalLightEngine
          tiltX={tilt.x}
          tiltY={tilt.y}
          intensity={tilt.intensity}
          enteringPortal={enteringPortal}
          portalHovered={portalHovered}
        />

        {/* Layer 5: Multi-depth Interactive Particle Field */}
        <ParticleField
          pointerNorm={pointerNormRef}
          enteringPortal={enteringPortal}
          reducedMotion={reducedMotion}
        />

        {/* Layer 7: Editorial Persian Copy & CTAs Positioned Outside Central Archway */}
        <div className="relative z-30 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 pb-6 lg:py-8 pointer-events-none flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          {/* Primary Editorial Panel (RTL start = right wing on desktop, stacks cleanly under portal on mobile) */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto portal-glass-card rounded-[26px] p-6 sm:p-7 lg:max-w-[400px] xl:max-w-[435px] space-y-4 self-center lg:self-auto"
          >
            {/* Clean Typographic Kicker — zero pill borders or animated dots */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#67E8F9] tracking-wide"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{t.heroKicker}</span>
            </motion.div>

            {/* Staggered Display Headline */}
            <motion.h1
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="text-2xl sm:text-3xl xl:text-[38px] font-extrabold leading-[1.28] text-[#F0F9FF] text-balance"
            >
              {t.heroHeadline}
            </motion.h1>

            {/* Supporting Narrative */}
            <motion.p
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.24 }}
              className="text-sm sm:text-[15px] text-[#C4B5FD]/95 leading-relaxed"
            >
              {t.heroSubtitle}
            </motion.p>

            {/* Primary & Secondary CTAs */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.32 }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <motion.button
                type="button"
                whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                onClick={triggerPortalEntry}
                className="group h-12 px-6 rounded-[14px] portal-cta-glow text-sm font-semibold inline-flex items-center gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#67E8F9]"
              >
                <span>{firebaseUser ? t.dashboard : t.startFree}</span>
                <DirArrow className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-[-3px] rtl:group-hover:translate-x-[-3px] ltr:group-hover:translate-x-[3px]" />
              </motion.button>

              <motion.button
                type="button"
                whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                onClick={onExploreFeatures}
                className="h-12 px-5 rounded-[14px] bg-white/10 hover:bg-white/16 border border-cyan-200/25 hover:border-cyan-200/50 text-[#F0F9FF] text-sm font-medium backdrop-blur-md transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#67E8F9]"
              >
                {t.heroExplore}
              </motion.button>
            </motion.div>
          </motion.div>

          {/* Opposite Wing (RTL end = left wing on desktop): Minimal Slogan + Ambient Sound Control */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.36 }}
            className="hidden lg:flex flex-col items-end justify-center gap-4 max-w-[270px] text-end pointer-events-auto"
          >
            <div className="space-y-1.5 portal-glass-card rounded-[20px] px-5 py-4">
              <div dir="ltr" className="font-vorn-portal-wordmark text-3xl leading-none">
                {t.brand}
              </div>
              <p dir="ltr" className="text-xs font-medium tracking-wider uppercase text-cyan-200/85">
                {t.heroSloganEn}
              </p>
              <p className="text-xs text-[#C4B5FD]/85 leading-relaxed pt-1">
                {isFa ? 'کلاس آنلاین · وبینار · جلسه زنده تا ۱۰۰ نفر' : 'Live Classes · Webinars · Up to 100 Seats'}
              </p>
            </div>

            <button
              type="button"
              onClick={toggleAmbientAudio}
              aria-pressed={audioEnabled}
              aria-label={
                isFa
                  ? audioEnabled
                    ? 'قطع صدای محیطی دروازه'
                    : 'پخش صدای آرامش‌بخش دروازه'
                  : audioEnabled
                    ? 'Mute ambient portal sound'
                    : 'Play ambient portal sound'
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[12px] bg-[#160D3B]/70 hover:bg-[#231559]/85 border border-cyan-300/25 text-xs text-cyan-100/90 backdrop-blur-md cursor-pointer transition-colors"
            >
              {audioEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#67E8F9]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#C4B5FD]" />
              )}
              <span>
                {isFa ? (audioEnabled ? 'صدا روشن' : 'صدای محیطی') : audioEnabled ? 'Sound On' : 'Ambient Sound'}
              </span>
            </button>
          </motion.div>
        </div>
      </div>

      {/* Scroll Cue + Mobile Sound Button + Seamless Atmospheric Blend Into Page Body */}
      <div className="relative z-30 pb-6 pt-2 flex flex-col items-center justify-center gap-2">
        <div
          className={`flex flex-col items-center gap-1.5 transition-all duration-400 ${
            scrollHiddenCue ? 'opacity-0 translate-y-2 pointer-events-none' : 'opacity-100 translate-y-0'
          }`}
        >
          <button
            type="button"
            onClick={onExploreFeatures}
            className="inline-flex flex-col items-center gap-1 text-xs text-cyan-100/80 hover:text-cyan-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#67E8F9] rounded-lg px-3 py-1"
          >
            <span>{isFa ? 'کشف امکانات' : 'Scroll to explore'}</span>
            <ArrowDown className="w-4 h-4 text-[#67E8F9] portal-scroll-cue" />
          </button>
        </div>
      </div>

      {/* Smooth Bottom Atmospheric Gradient Transition Into Canvas Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 z-20"
        style={{
          background:
            'linear-gradient(180deg, rgba(14, 7, 38, 0) 0%, rgba(18, 9, 44, 0.52) 55%, var(--fv-canvas) 100%)',
        }}
      />
    </section>
  );
};
