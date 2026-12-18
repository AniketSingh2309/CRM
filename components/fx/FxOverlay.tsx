"use client";

import { useEffect, useRef } from "react";
import { onFx, type FxOrigin } from "@/lib/fx";

type Particle = {
  x: number; y: number; vx: number; vy: number;
  size: number; color: string; rot: number; vr: number; shape: "rect" | "circle";
};

function fitCanvas(canvas: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { W, H };
}

// WON — a tight, colorful confetti pop that bursts outward from the button.
function burstConfetti(canvas: HTMLCanvasElement | null, origin?: FxOrigin) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { W, H } = fitCanvas(canvas);
  const ox = origin?.x ?? W / 2;
  const oy = origin?.y ?? H / 2;
  const colors = ["#15367A", "#0ea5e9", "#f59e0b", "#ec4899", "#10b981", "#fde047", "#D4A017"];
  const parts: Particle[] = [];
  const N = 90;
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.7; // fan out, biased upward
    const power = 3.5 + Math.random() * 8.5;
    parts.push({
      x: ox + (Math.random() - 0.5) * 24,
      y: oy + (Math.random() - 0.5) * 12,
      vx: Math.cos(a) * power,
      vy: Math.sin(a) * power - 2,
      size: 5 + Math.random() * 6,
      color: colors[(Math.random() * colors.length) | 0],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.45,
      shape: Math.random() < 0.5 ? "rect" : "circle",
    });
  }
  const g = 0.3;
  const DUR = 1800;
  const start = performance.now();
  function frame(now: number) {
    const t = now - start;
    ctx!.clearRect(0, 0, W, H);
    const alpha = Math.max(0, 1 - t / DUR);
    let alive = false;
    for (const p of parts) {
      p.vy += g;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      if (p.y < H + 30 && alpha > 0.02) alive = true;
      ctx!.save();
      ctx!.globalAlpha = alpha;
      ctx!.translate(p.x, p.y);
      ctx!.rotate(p.rot);
      ctx!.fillStyle = p.color;
      if (p.shape === "rect") ctx!.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      else { ctx!.beginPath(); ctx!.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx!.fill(); }
      ctx!.restore();
    }
    if (alive && t < DUR) requestAnimationFrame(frame);
    else ctx!.clearRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}

// LOST — a small, somber gray puff around the button.
function shardPuff(canvas: HTMLCanvasElement | null, origin?: FxOrigin) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { W, H } = fitCanvas(canvas);
  const ox = origin?.x ?? W / 2;
  const oy = origin?.y ?? H / 2;
  const colors = ["#94a3b8", "#64748b", "#cbd5e1", "#475569"];
  const parts: Particle[] = Array.from({ length: 34 }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
    const power = 2 + Math.random() * 4;
    return {
      x: ox + (Math.random() - 0.5) * 18,
      y: oy,
      vx: Math.cos(a) * power,
      vy: Math.sin(a) * power - 1,
      size: 5 + Math.random() * 6,
      color: colors[(Math.random() * colors.length) | 0],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.2,
      shape: Math.random() < 0.6 ? "rect" : "circle",
    };
  });
  const DUR = 1500;
  const start = performance.now();
  function frame(now: number) {
    const t = now - start;
    ctx!.clearRect(0, 0, W, H);
    const alpha = Math.max(0, 1 - t / DUR);
    for (const p of parts) {
      p.vy += 0.22;
      p.vx *= 0.98;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx!.save();
      ctx!.globalAlpha = alpha * 0.85;
      ctx!.translate(p.x, p.y);
      ctx!.rotate(p.rot);
      ctx!.fillStyle = p.color;
      if (p.shape === "rect") ctx!.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      else { ctx!.beginPath(); ctx!.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx!.fill(); }
      ctx!.restore();
    }
    if (t < DUR) requestAnimationFrame(frame);
    else ctx!.clearRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}

export function FxOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    return onFx((kind, origin) => {
      if (kind === "won") {
        burstConfetti(canvasRef.current, origin);
      } else {
        shardPuff(canvasRef.current, origin);
        document.body.classList.add("fx-shake");
        window.setTimeout(() => document.body.classList.remove("fx-shake"), 600);
      }
    });
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-[200] overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
