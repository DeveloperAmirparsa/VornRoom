import React, { useEffect, useRef } from 'react';

interface ParticleFieldProps {
  pointerNorm: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  enteringPortal: boolean;
  reducedMotion: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  depth: number; // 0.35 (far) .. 1.0 (near)
  alpha: number;
  phase: number;
  kind: 'dot' | 'diamond' | 'spark';
  hue: 'cyan' | 'lavender' | 'ivory';
}

export const ParticleField: React.FC<ParticleFieldProps> = ({
  pointerNorm,
  enteringPortal,
  reducedMotion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const enteringRef = useRef(enteringPortal);
  enteringRef.current = enteringPortal;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let isVisible = true;
    let isPageVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let particles: Particle[] = [];

    const createParticles = (w: number, h: number) => {
      const isMobile = w < 768;
      const count = reducedMotion ? (isMobile ? 16 : 28) : isMobile ? 34 : 74;
      const kinds: Particle['kind'][] = ['dot', 'dot', 'dot', 'spark', 'diamond'];
      const hues: Particle['hue'][] = ['cyan', 'cyan', 'lavender', 'ivory'];

      const list: Particle[] = [];
      for (let i = 0; i < count; i += 1) {
        const depth = 0.35 + Math.random() * 0.65;
        list.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.22 * depth,
          vy: (-0.12 - Math.random() * 0.26) * depth,
          size: (1.1 + Math.random() * 2.2) * (0.65 + depth * 0.5),
          depth,
          alpha: 0.22 + Math.random() * 0.52,
          phase: Math.random() * Math.PI * 2,
          kind: kinds[i % kinds.length],
          hue: hues[i % hues.length],
        });
      }
      particles = list;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles(width, height);
    };

    resize();

    const drawParticle = (p: Particle, time: number, px: number, py: number, pointerActive: boolean) => {
      const pulse = 0.72 + 0.28 * Math.sin(time * 0.0018 + p.phase);
      let boost = 1;

      if (pointerActive) {
        const dx = p.x - px;
        const dy = p.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist < 170) {
          boost = 1 + (1 - dist / 170) * 0.9;
        }
      }

      const alpha = Math.min(0.95, p.alpha * pulse * boost);
      const rgb =
        p.hue === 'cyan'
          ? '103, 232, 249'
          : p.hue === 'ivory'
            ? '248, 244, 233'
            : '196, 181, 253';

      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'diamond') {
        ctx.rotate(Math.PI / 4 + time * 0.00025 * p.depth);
        const s = p.size * 1.45;
        ctx.fillStyle = `rgba(${rgb}, ${alpha * 0.9})`;
        ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
      } else if (p.kind === 'spark') {
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size * 3.2);
        grad.addColorStop(0, `rgba(240, 249, 255, ${alpha})`);
        grad.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.55})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const renderFrame = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const pointer = pointerNorm.current;
      const px = (pointer.x * 0.5 + 0.5) * width;
      const py = (pointer.y * 0.5 + 0.5) * height;
      const portalCx = width * 0.5;
      const portalCy = height * 0.5;
      const surge = enteringRef.current;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!reducedMotion) {
          if (surge) {
            const dx = p.x - portalCx;
            const dy = p.y - portalCy;
            const len = Math.max(12, Math.hypot(dx, dy));
            p.x += (dx / len) * 6.5 * p.depth;
            p.y += (dy / len) * 6.5 * p.depth;
          } else {
            p.x += p.vx + pointer.x * 0.16 * p.depth;
            p.y += p.vy + pointer.y * 0.08 * p.depth;

            if (pointer.active) {
              const dx = p.x - px;
              const dy = p.y - py;
              const dist = Math.hypot(dx, dy);
              if (dist > 4 && dist < 135) {
                const force = (1 - dist / 135) * 0.38 * p.depth;
                p.x += (dx / dist) * force;
                p.y += (dy / dist) * force;
              }
            }
          }

          if (p.y < -20) {
            p.y = height + 16;
            p.x = Math.random() * width;
          } else if (p.y > height + 20) {
            p.y = -16;
          }
          if (p.x < -20) p.x = width + 16;
          else if (p.x > width + 20) p.x = -16;
        }

        drawParticle(p, time, px, py, pointer.active);
      }

      // Subtle localized proximity filaments near active pointer (desktop only)
      if (!reducedMotion && pointer.active && width >= 768) {
        ctx.lineWidth = 0.75;
        for (let i = 0; i < particles.length; i += 1) {
          const a = particles[i];
          const da = Math.hypot(a.x - px, a.y - py);
          if (da > 180) continue;
          for (let j = i + 1; j < particles.length; j += 1) {
            const b = particles[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist < 92) {
              const alpha = (1 - dist / 92) * (1 - da / 180) * 0.22;
              ctx.strokeStyle = `rgba(103, 232, 249, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      if (!reducedMotion && isVisible && isPageVisible) {
        animId = window.requestAnimationFrame(renderFrame);
      }
    };

    const startLoop = () => {
      window.cancelAnimationFrame(animId);
      if (reducedMotion) {
        renderFrame(0);
      } else if (isVisible && isPageVisible) {
        animId = window.requestAnimationFrame(renderFrame);
      }
    };

    const onVisibilityChange = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible) startLoop();
      else window.cancelAnimationFrame(animId);
    };

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible) startLoop();
        else window.cancelAnimationFrame(animId);
      },
      { threshold: 0.05 }
    );

    io.observe(canvas);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoop();

    return () => {
      window.cancelAnimationFrame(animId);
      io.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [pointerNorm, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full z-20"
    />
  );
};
