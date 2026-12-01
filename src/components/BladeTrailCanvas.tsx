import { useEffect, useRef } from 'react';

export interface BladePoint {
  x: number;
  y: number;
  bornAt: number;
}

export interface SlashFlash {
  x: number;
  y: number;
  angle: number;
  color: string;
  accentColor?: string;
  label: string;
  bornAt: number;
  dropletsSpawned?: boolean;
}

export interface ComboGlowEffect {
  x: number;
  y: number;
  count: number;
  bornAt: number;
}

interface CanvasDroplet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  bornAt: number;
  lifeMs: number;
}

interface BladeTrailCanvasProps {
  trailPointsRef: React.MutableRefObject<BladePoint[]>;
  slashFlashesRef: React.MutableRefObject<SlashFlash[]>;
  comboGlowsRef: React.MutableRefObject<ComboGlowEffect[]>;
  isActive: boolean;
}

const TRAIL_LIFETIME_MS = 185;
const FLASH_LIFETIME_MS = 480;
const COMBO_GLOW_LIFETIME_MS = 620;

export function BladeTrailCanvas({
  trailPointsRef,
  slashFlashesRef,
  comboGlowsRef,
  isActive,
}: BladeTrailCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isMobile = window.innerWidth < 768 || navigator.maxTouchPoints > 0;
    const maxDpr = isMobile ? 1.5 : 2;
    const maxTrailPoints = isMobile ? 18 : 26;
    const maxDroplets = isMobile ? 36 : 72;

    const droplets: CanvasDroplet[] = Array.from({ length: maxDroplets }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 3,
      color: '#ffffff',
      bornAt: 0,
      lifeMs: 400,
    }));
    let dropletCursor = 0;

    const spawnDroplets = (
      x: number,
      y: number,
      angle: number,
      color: string,
      accentColor: string | undefined,
      count: number,
      now: number
    ) => {
      for (let i = 0; i < count; i++) {
        const d = droplets[dropletCursor];
        dropletCursor = (dropletCursor + 1) % maxDroplets;
        const spreadAngle = angle + (Math.random() - 0.5) * 2.4;
        const speed = 110 + Math.random() * 240;
        d.active = true;
        d.x = x + (Math.random() - 0.5) * 12;
        d.y = y + (Math.random() - 0.5) * 12;
        d.vx = Math.cos(spreadAngle) * speed;
        d.vy = Math.sin(spreadAngle) * speed - 65;
        d.radius = 2.2 + Math.random() * 3.6;
        d.color = accentColor && i % 3 === 0 ? accentColor : color;
        d.bornAt = now;
        d.lifeMs = 300 + Math.random() * 220;
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTime = performance.now();
    let wasClean = false;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const points = trailPointsRef.current;
      const flashes = slashFlashesRef.current;
      const comboGlows = comboGlowsRef.current;

      // Cap trail buffer length on mobile
      if (points.length > maxTrailPoints) {
        points.splice(0, points.length - maxTrailPoints);
      }
      while (points.length > 0 && now - points[0].bornAt > TRAIL_LIFETIME_MS) {
        points.shift();
      }

      let activeDropletCount = 0;
      for (let i = 0; i < maxDroplets; i++) {
        if (droplets[i].active) activeDropletCount += 1;
      }

      const hasWork =
        isActive &&
        (points.length > 0 ||
          flashes.length > 0 ||
          comboGlows.length > 0 ||
          activeDropletCount > 0);

      if (!hasWork) {
        if (!wasClean) {
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
          wasClean = true;
        }
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      wasClean = false;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // 1. Tapered luminous katana blade trail (additive blending without shadowBlur)
      if (points.length >= 2) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 1; i < points.length; i++) {
          const p0 = points[i - 1];
          const p1 = points[i];
          const age = (now - p1.bornAt) / TRAIL_LIFETIME_MS;
          const life = Math.max(0, 1 - age);
          const progress = i / (points.length - 1);
          const width = Math.max(1.4, 15 * life * Math.pow(progress, 0.72));

          const midX = (p0.x + p1.x) * 0.5;
          const midY = (p0.y + p1.y) * 0.5;
          const prevMidX = i > 1 ? (points[i - 2].x + p0.x) * 0.5 : p0.x;
          const prevMidY = i > 1 ? (points[i - 2].y + p0.y) * 0.5 : p0.y;

          // Outer electric cyan glow
          ctx.strokeStyle = `rgba(34, 211, 238, ${life * 0.36})`;
          ctx.lineWidth = width * 2.25;
          ctx.beginPath();
          ctx.moveTo(prevMidX, prevMidY);
          ctx.quadraticCurveTo(p0.x, p0.y, midX, midY);
          ctx.stroke();

          // Inner luminous sky-blue aura
          ctx.strokeStyle = `rgba(125, 211, 252, ${life * 0.72})`;
          ctx.lineWidth = width * 1.1;
          ctx.beginPath();
          ctx.moveTo(prevMidX, prevMidY);
          ctx.quadraticCurveTo(p0.x, p0.y, midX, midY);
          ctx.stroke();

          // Razor white-hot core
          ctx.strokeStyle = `rgba(255, 255, 255, ${life})`;
          ctx.lineWidth = Math.max(1.2, width * 0.42);
          ctx.beginPath();
          ctx.moveTo(prevMidX, prevMidY);
          ctx.quadraticCurveTo(p0.x, p0.y, midX, midY);
          ctx.stroke();
        }

        // Tip blade spark glint
        const tip = points[points.length - 1];
        const tipAge = (now - tip.bornAt) / TRAIL_LIFETIME_MS;
        const tipLife = Math.max(0, 1 - tipAge);
        if (tipLife > 0.25) {
          const r = 9 * tipLife;
          ctx.fillStyle = `rgba(224, 242, 254, ${tipLife * 0.75})`;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      // 2. Combo radial golden glow bursts
      for (let i = comboGlows.length - 1; i >= 0; i--) {
        const g = comboGlows[i];
        const elapsed = now - g.bornAt;
        if (elapsed > COMBO_GLOW_LIFETIME_MS) {
          comboGlows.splice(i, 1);
          continue;
        }
        const t = elapsed / COMBO_GLOW_LIFETIME_MS;
        const ease = 1 - Math.pow(1 - t, 3);
        const radius = 36 + ease * 115;
        const alpha = Math.max(0, 1 - Math.pow(t, 1.4));

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const grad = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, radius);
        grad.addColorStop(0, `rgba(254, 240, 138, ${alpha * 0.65})`);
        grad.addColorStop(0.45, `rgba(245, 158, 11, ${alpha * 0.35})`);
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(g.x, g.y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.85})`;
        ctx.lineWidth = Math.max(1.5, 5 * (1 - t));
        ctx.beginPath();
        ctx.arc(g.x, g.y, radius * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp 6-point golden star glint
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.8})`;
        ctx.lineWidth = 2;
        const rayLen = 28 + ease * 48;
        for (let r = 0; r < 6; r++) {
          const a = (r / 6) * Math.PI * 2 + t * 0.5;
          ctx.beginPath();
          ctx.moveTo(g.x + Math.cos(a) * 10, g.y + Math.sin(a) * 10);
          ctx.lineTo(g.x + Math.cos(a) * rayLen, g.y + Math.sin(a) * rayLen);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Small colorful 2D juice droplets
      ctx.save();
      for (let i = 0; i < maxDroplets; i++) {
        const d = droplets[i];
        if (!d.active) continue;
        const elapsed = now - d.bornAt;
        if (elapsed >= d.lifeMs) {
          d.active = false;
          continue;
        }
        d.vy += 680 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        const life = 1 - elapsed / d.lifeMs;
        ctx.globalAlpha = life * 0.92;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius * (0.4 + 0.6 * life), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 4. Slash flashes and floating score popups
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        const elapsed = now - f.bornAt;
        if (elapsed > FLASH_LIFETIME_MS) {
          flashes.splice(i, 1);
          continue;
        }

        if (!f.dropletsSpawned) {
          f.dropletsSpawned = true;
          spawnDroplets(
            f.x,
            f.y,
            f.angle,
            f.color,
            f.accentColor,
            isMobile ? 6 : 10,
            now
          );
        }

        const t = elapsed / FLASH_LIFETIME_MS;

        // Quick bright cut streak across fruit center (first 180ms)
        if (elapsed < 180) {
          const slashLife = 1 - elapsed / 180;
          const halfLen = 72 * (0.65 + 0.58 * (1 - slashLife));
          const dx = Math.cos(f.angle) * halfLen;
          const dy = Math.sin(f.angle) * halfLen;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.strokeStyle = f.color;
          ctx.globalAlpha = slashLife * 0.85;
          ctx.lineWidth = 11 * slashLife;
          ctx.beginPath();
          ctx.moveTo(f.x - dx, f.y - dy);
          ctx.lineTo(f.x + dx, f.y + dy);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = slashLife;
          ctx.lineWidth = 3.8 * slashLife;
          ctx.beginPath();
          ctx.moveTo(f.x - dx * 0.92, f.y - dy * 0.92);
          ctx.lineTo(f.x + dx * 0.92, f.y + dy * 0.92);
          ctx.stroke();
          ctx.restore();
        }

        // Floating score label rising cleanly
        if (f.label) {
          const rise = t * 48;
          const alpha = t < 0.18 ? t / 0.18 : Math.max(0, 1 - (t - 0.18) / 0.82);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = '700 24px "Chakra Petch", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(7, 10, 18, 0.92)';
          ctx.strokeText(f.label, f.x, f.y - 24 - rise);
          ctx.fillStyle = f.color;
          ctx.fillText(f.label, f.x, f.y - 24 - rise);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [comboGlowsRef, isActive, slashFlashesRef, trailPointsRef]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-20"
      aria-hidden="true"
    />
  );
}
