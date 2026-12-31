import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: 'white' | 'cerulean' | 'rose';
}

export const ParticleField: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: -9999, y: -9999, active: false };

    const getCount = (w: number, h: number) =>
      Math.min(130, Math.max(58, Math.floor((w * h) / 14500)));

    let particles: Particle[] = [];

    const seed = () => {
      const count = getCount(width, height);
      particles = Array.from({ length: count }, (_, idx) => {
        const r = Math.random();
        const color: Particle['color'] =
          r < 0.72 ? 'white' : r < 0.89 ? 'cerulean' : 'rose';
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * (prefersReduced ? 0.08 : 0.42),
          vy: (Math.random() - 0.5) * (prefersReduced ? 0.08 : 0.42),
          radius: 1.0 + ((idx * 17) % 100) / 100 * 2.2, // 1.0px - 3.2px
          alpha: 0.35 + Math.random() * 0.45, // 0.35 - 0.80
          color,
        };
      });
    };

    seed();

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      seed();
    };

    const handleMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const handleLeave = () => {
      mouse.active = false;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('mouseleave', handleLeave);

    const maxDist = 148;
    let tick = 0;

    const render = () => {
      tick += 0.004;
      ctx.clearRect(0, 0, width, height);

      // Slow drifting ambient glow orbs (Cerulean + Neon Rose)
      const orb1X = width * (0.22 + Math.sin(tick * 0.7) * 0.09);
      const orb1Y = height * (0.28 + Math.cos(tick * 0.5) * 0.08);
      const g1 = ctx.createRadialGradient(orb1X, orb1Y, 0, orb1X, orb1Y, Math.max(width, height) * 0.38);
      g1.addColorStop(0, 'rgba(0, 123, 167, 0.20)');
      g1.addColorStop(0.5, 'rgba(0, 123, 167, 0.06)');
      g1.addColorStop(1, 'rgba(10, 10, 10, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const orb2X = width * (0.78 + Math.cos(tick * 0.6) * 0.08);
      const orb2Y = height * (0.68 + Math.sin(tick * 0.55) * 0.1);
      const g2 = ctx.createRadialGradient(orb2X, orb2Y, 0, orb2X, orb2Y, Math.max(width, height) * 0.34);
      g2.addColorStop(0, 'rgba(255, 45, 149, 0.15)');
      g2.addColorStop(0.5, 'rgba(255, 45, 149, 0.045)');
      g2.addColorStop(1, 'rgba(10, 10, 10, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Move particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReduced) {
          if (mouse.active) {
            const dx = p.x - mouse.x;
            const dy = p.y - mouse.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 160 * 160 && d2 > 1) {
              const d = Math.sqrt(d2);
              const force = ((160 - d) / 160) * 0.035;
              p.vx += (dx / d) * force;
              p.vy += (dy / d) * force;
            }
          }
          p.vx *= 0.992;
          p.vy *= 0.992;
          const speed = Math.hypot(p.vx, p.vy);
          if (speed < 0.14) {
            p.vx += (Math.random() - 0.5) * 0.04;
            p.vy += (Math.random() - 0.5) * 0.04;
          } else if (speed > 1.1) {
            p.vx = (p.vx / speed) * 1.1;
            p.vy = (p.vy / speed) * 1.1;
          }
          p.x += p.vx;
          p.y += p.vy;
        }

        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -12) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;
      }

      // Constellation connecting lines
      ctx.lineWidth = 0.8;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const fade = (1 - dist / maxDist) * 0.28;
            if (a.color === 'rose' || b.color === 'rose') {
              ctx.strokeStyle = `rgba(255, 45, 149, ${fade * 1.05})`;
            } else if (a.color === 'cerulean' || b.color === 'cerulean') {
              ctx.strokeStyle = `rgba(56, 189, 248, ${fade * 0.9})`;
            } else {
              ctx.strokeStyle = `rgba(255, 255, 255, ${fade * 0.85})`;
            }
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw particles with soft glow
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        ctx.save();
        if (p.color === 'white') {
          ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
          ctx.shadowColor = 'rgba(255, 255, 255, 0.7)';
          ctx.shadowBlur = 7;
        } else if (p.color === 'cerulean') {
          ctx.fillStyle = `rgba(56, 189, 248, ${Math.min(0.9, p.alpha + 0.1)})`;
          ctx.shadowColor = 'rgba(0, 123, 167, 0.9)';
          ctx.shadowBlur = 10;
        } else {
          ctx.fillStyle = `rgba(255, 45, 149, ${Math.min(0.9, p.alpha + 0.1)})`;
          ctx.shadowColor = 'rgba(255, 45, 149, 0.9)';
          ctx.shadowBlur = 10;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!prefersReduced) {
        animId = window.requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0A0A0A]">
      {/* Subtle diagonal light-beam sweep */}
      <div
        className="vantara-beam absolute -top-1/2 left-1/4 h-[190vh] w-[36vw]"
        style={{
          background:
            'linear-gradient(90deg, rgba(0,123,167,0) 0%, rgba(0,123,167,0.14) 45%, rgba(255,45,149,0.11) 60%, rgba(255,45,149,0) 100%)',
          filter: 'blur(52px)',
        }}
      />
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
};
