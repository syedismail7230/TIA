'use client';

import React, { useEffect, useRef } from 'react';

declare global {
  interface Window {
    TIAHeroKoalaEngine?: {
      create: (options: {
        stageEl: HTMLElement | null;
        canvasEl: HTMLCanvasElement | null;
        fallbackImgEl?: HTMLImageElement | null;
        glowEl?: HTMLElement | null;
        spriteUrl?: string;
      }) => { destroy: () => void };
    };
  }
}

export function HeroKoalaStage() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackImgRef = useRef<HTMLImageElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let instance: { destroy: () => void } | null = null;
    let cancelled = false;

    const mountEngine = () => {
      if (cancelled || !window.TIAHeroKoalaEngine) return;
      instance = window.TIAHeroKoalaEngine.create({
        stageEl: stageRef.current,
        canvasEl: canvasRef.current,
        fallbackImgEl: fallbackImgRef.current,
        glowEl: glowRef.current,
        spriteUrl: '/hero-koala-sprite.jpg',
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
        script.src = '/hero-koala-engine.js';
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
        width: 'min(100%, 520px)',
        maxWidth: '520px',
        aspectRatio: '1 / 1',
        margin: '0 auto',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        userSelect: 'none',
        touchAction: 'pan-y',
      }}
    >
      {/* Soft Cobalt-Blue Ambient Aura Behind Centered Character */}
      <div
        ref={glowRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '-6%',
          borderRadius: '50%',
          background:
            'radial-gradient(circle at 50% 52%, rgba(0, 82, 255, 0.16) 0%, rgba(59, 130, 246, 0.08) 46%, rgba(255, 255, 255, 0) 74%)',
          pointerEvents: 'none',
          transition: 'transform 0.08s linear',
          zIndex: 0,
        }}
      />

      {/* Feathered Studio Stage Blending Seamlessly Into Hero Canvas */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          zIndex: 1,
          WebkitMaskImage:
            'radial-gradient(ellipse 68% 70% at 50% 50%, #000000 56%, rgba(0,0,0,0.72) 74%, rgba(0,0,0,0) 93%)',
          maskImage:
            'radial-gradient(ellipse 68% 70% at 50% 50%, #000000 56%, rgba(0,0,0,0.72) 74%, rgba(0,0,0,0) 93%)',
        }}
      >
        {/* Crisp Idle First-Paint Poster (fades out once 192-frame sprite sheet decodes) */}
        <img
          ref={fallbackImgRef}
          src="/hero-koala-idle.png"
          alt="TIA Interactive Mascot Character"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
            transition: 'opacity 0.25s ease',
            opacity: 1,
            pointerEvents: 'none',
          }}
        />

        {/* Vanilla JS Frame-Scrubbing Canvas */}
        <canvas
          ref={canvasRef}
          aria-label="Interactive TIA Mascot"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            display: 'block',
            opacity: 0,
            transition: 'opacity 0.25s ease',
          }}
        />
      </div>
    </div>
  );
}
