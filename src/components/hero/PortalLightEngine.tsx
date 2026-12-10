import React from 'react';

interface PortalLightEngineProps {
  tiltX: number; // -1 .. 1
  tiltY: number; // -1 .. 1
  intensity: number; // 0 .. 1 cursor proximity toward portal core
  enteringPortal: boolean;
  portalHovered: boolean;
}

export const PortalLightEngine: React.FC<PortalLightEngineProps> = ({
  tiltX,
  tiltY,
  intensity,
  enteringPortal,
  portalHovered,
}) => {
  const boost = enteringPortal ? 1.45 : portalHovered ? 1.24 : 1 + intensity * 0.22;
  const rayShiftX = tiltX * 14;
  const raySkew = tiltX * -4.2;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-10 select-none"
    >
      {/* 1. Outer deep-violet atmospheric glow halo behind the gateway */}
      <div
        className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[min(92vw,760px)] h-[min(92vw,760px)] rounded-full transition-transform duration-300 ease-out"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(56, 189, 248, 0.24) 0%, rgba(59, 40, 137, 0.32) 38%, rgba(30, 19, 72, 0.08) 70%, transparent 100%)',
          transform: `translate3d(${tiltX * 10}px, ${tiltY * 8}px, 0) scale(${enteringPortal ? 1.32 : boost})`,
          mixBlendMode: 'screen',
          filter: 'blur(26px)',
        }}
      />

      {/* 2. Breathing cyan-white core slit aligned with portal center */}
      <div
        className="portal-core-breathe absolute left-1/2 top-[31%] w-[clamp(140px,22vw,240px)] h-[clamp(220px,38vh,360px)]"
        style={{
          background:
            'radial-gradient(ellipse 42% 52% at 50% 54%, rgba(240, 249, 255, 0.92) 0%, rgba(103, 232, 249, 0.52) 32%, rgba(37, 99, 235, 0.22) 62%, transparent 100%)',
          mixBlendMode: 'screen',
          filter: `blur(${enteringPortal ? '18px' : '12px'})`,
          opacity: Math.min(1, 0.56 * boost),
        }}
      />

      {/* 3. Volumetric forward light beams projecting down the architectural pathway */}
      <div
        className="portal-ray-sweep absolute left-1/2 top-[44%] w-[min(115vw,1080px)] h-[58%] origin-top transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(calc(-50% + ${rayShiftX}px), 0, 0) skewX(${raySkew}deg)`,
          clipPath: 'polygon(47% 0%, 53% 0%, 82% 100%, 18% 100%)',
          background:
            'linear-gradient(180deg, rgba(240, 249, 255, 0.42) 0%, rgba(103, 232, 249, 0.22) 34%, rgba(56, 189, 248, 0.08) 72%, transparent 100%)',
          mixBlendMode: 'screen',
          filter: 'blur(14px)',
        }}
      />

      {/* Secondary wider volumetric atmospheric cone */}
      <div
        className="absolute left-1/2 top-[42%] w-[min(130vw,1260px)] h-[62%] origin-top transition-transform duration-500 ease-out"
        style={{
          transform: `translate3d(calc(-50% + ${rayShiftX * 0.6}px), 0, 0) skewX(${raySkew * 0.55}deg)`,
          clipPath: 'polygon(43% 0%, 57% 0%, 96% 100%, 4% 100%)',
          background:
            'linear-gradient(180deg, rgba(165, 243, 252, 0.16) 0%, rgba(59, 40, 137, 0.14) 55%, transparent 100%)',
          mixBlendMode: 'screen',
          filter: 'blur(24px)',
          opacity: 0.65 * boost,
        }}
      />

      {/* 4. Subtle Arch Rim Aura SVG tracing the rounded gateway silhouette */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="xMidYMid meet"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[min(90svh,90vw)] max-h-[880px] w-[min(90svh,90vw)] max-w-[880px] transition-opacity duration-300"
        style={{
          opacity: enteringPortal ? 0.92 : portalHovered ? 0.72 : 0.34 + intensity * 0.26,
          mixBlendMode: 'screen',
          transform: `translate3d(${tiltX * 5}px, ${tiltY * 4}px, 0)`,
        }}
      >
        <defs>
          <linearGradient id="portalArchRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#60A5FA" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#C4B5FD" stopOpacity="0.85" />
          </linearGradient>
          <filter id="portalSoftBlur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <path
          d="M 290 740 L 290 482 A 210 210 0 0 1 710 482 L 710 740"
          fill="none"
          stroke="url(#portalArchRim)"
          strokeWidth="2.4"
          filter="url(#portalSoftBlur)"
        />
        <path
          d="M 392 715 L 392 496 A 108 108 0 0 1 608 496 L 608 715"
          fill="none"
          stroke="#E0F2FE"
          strokeOpacity="0.48"
          strokeWidth="1.4"
        />
      </svg>

      {/* 5. Portal entry expansion burst overlay */}
      <div
        className="absolute inset-0 transition-all duration-500 ease-out"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(240, 249, 255, 0.96) 0%, rgba(103, 232, 249, 0.65) 28%, rgba(37, 99, 235, 0.35) 58%, transparent 82%)',
          opacity: enteringPortal ? 0.92 : 0,
          transform: enteringPortal ? 'scale(1.45)' : 'scale(0.35)',
          mixBlendMode: 'screen',
        }}
      />
    </div>
  );
};
