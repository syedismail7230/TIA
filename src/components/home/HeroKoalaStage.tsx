'use client';

import React, { useEffect, useRef } from 'react';

declare global {
  interface Window {
    TIAHeroKoalaEngine?: {
      create: (options: {
        stageEl: HTMLElement | null;
        canvasEl: HTMLCanvasElement | null;
        fallbackImgEl?: HTMLImageElement | null;
        spriteUrl?: string;
      }) => { destroy: () => void };
    };
  }
}

export function HeroKoalaStage() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    let instance: { destroy: () => void } | null = null;
    let cancelled = false;

    const mountEngine = () => {
      if (cancelled || !window.TIAHeroKoalaEngine) return;
      instance = window.TIAHeroKoalaEngine.create({
        stageEl: stageRef.current,
        canvasEl: canvasRef.current,
        fallbackImgEl: fallbackImgRef.current,
        spriteUrl: '/hero-koala-sprite.jpg?v=3',
      });
    };

    if (window.TIAHeroKoalaEngine) {
      mountEngine();
    } else {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[data-tia-koala-engine="true"]'
      );
      if (existing) {
        existing.addEventListener('load', mountEngine, { once: true });
      } else {
        const script = document.createElement('script');
        script.src = '/hero-koala-engine.js?v=3';
        script.async = true;
        script.dataset.tiaKoalaEngine = 'true';
        script.addEventListener('load', mountEngine, { once: true });
        document.body.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (instance) {
        instance.destroy();
      }
    };
  }, []);

  return (
    <div
      ref={stageRef}
      style={{
        width: 'min(100%, 540px)',
        maxWidth: '540px',
        aspectRatio: '1 / 1',
        margin: '0 auto',
        position: 'relative',
        backgroundColor: '#FFFFFF',
        userSelect: 'none',
        touchAction: 'pan-y',
      }}
    >
      {/* Crisp High-Res First-Paint Poster (620x620) */}
      <img
        ref={fallbackImgRef}
        src="/hero-koala-idle.png?v=3"
        alt="The Influencer's Agency Hero Mascot"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
          mixBlendMode: 'multiply',
          transition: 'opacity 0.2s ease',
          opacity: 1,
          pointerEvents: 'none',
        }}
      />

      {/* High-DPI Vanilla JS 60-Frame Canvas */}
      <canvas
        ref={canvasRef}
        aria-label="Interactive TIA Mascot"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          mixBlendMode: 'multiply',
          opacity: 0,
          transition: 'opacity 0.2s ease',
        }}
      />
    </div>
  );
}
