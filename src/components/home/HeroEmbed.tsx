'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

const HERO_EMBED_ORIGIN = 'https://tia-hero.pages.dev';

function clampUnit(value: number): number {
  return Math.max(-1, Math.min(1, value));
}

export function HeroEmbed() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => {
      mq.removeEventListener('change', sync);
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const postToHero = useCallback((payload: Record<string, unknown>) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(payload, HERO_EMBED_ORIGIN);
    } catch {
      // Non-blocking if iframe hasn't finished mounting
    }
  }, []);

  const forwardPoint = useCallback(
    (clientX: number, clientY: number, active = true) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const x = clampUnit(((clientX - rect.left) / rect.width) * 2 - 1);
      const y = clampUnit(-((clientY - rect.top) / rect.height) * 2 + 1);

      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }

      postToHero({ type: 'tia-pointer', x, y, active });
    },
    [postToHero]
  );

  const scheduleCenterReset = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      postToHero({ type: 'tia-pointer', x: 0, y: 0, active: false });
      resetTimerRef.current = null;
    }, 900);
  }, [postToHero]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    forwardPoint(touch.clientX, touch.clientY, true);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    forwardPoint(touch.clientX, touch.clientY, true);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    const start = touchStartRef.current;
    touchStartRef.current = null;

    if (touch && start) {
      const dist = Math.hypot(touch.clientX - start.x, touch.clientY - start.y);
      if (dist < 12) {
        forwardPoint(touch.clientX, touch.clientY, true);
        postToHero({ type: 'tia-greet' });
      }
    }
    scheduleCenterReset();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    forwardPoint(e.clientX, e.clientY, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    forwardPoint(e.clientX, e.clientY, true);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    postToHero({ type: 'tia-pointer', x: 0, y: 0, active: false });
  };

  const iframeSrc =
    isMobileViewport === null
      ? null
      : isMobileViewport
      ? `${HERO_EMBED_ORIGIN}/?embed=1&bg=transparent&headline=0`
      : `${HERO_EMBED_ORIGIN}/?embed=1&bg=transparent`;

  return (
    <div style={{ width: '100%', maxWidth: '1440px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {isMobileViewport && (
        <h1 className="hero-mobile-headline">
          Chase your dreams with us
        </h1>
      )}
      <div
        ref={containerRef}
        className="hero-image-column"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={scheduleCenterReset}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          width: '100%',
          maxWidth: '1440px',
          display: 'block',
          position: 'relative',
          overflow: 'hidden',
          touchAction: 'pan-y pinch-zoom',
        }}
      >
        {iframeSrc && (
          <iframe
            ref={iframeRef}
            src={iframeSrc}
            title="Interactive 3D TIA Hero"
            loading="eager"
            width="100%"
            height="100%"
            className="hero-embed-iframe"
          />
        )}
      </div>
    </div>
  );
}

export function HeroScrollCue({ targetId = 'home-next-section' }: { targetId?: string }) {
  const handleScrollNext = () => {
    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollBy({ top: Math.round(window.innerHeight * 0.8), behavior: 'smooth' });
    }
  };

  return (
    <button
      type="button"
      onClick={handleScrollNext}
      className="hero-scroll-cue-btn"
      aria-label="Scroll to next section"
      title="Scroll down"
    >
      <svg
        width="30"
        height="40"
        viewBox="0 0 28 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Top Chevron */}
        <path
          className="hero-chevron hero-chevron-1"
          d="M5 4L14 11.5L23 4V10.5L14 18L5 10.5V4Z"
        />
        {/* Middle Chevron */}
        <path
          className="hero-chevron hero-chevron-2"
          d="M5 13L14 20.5L23 13V19.5L14 27L5 19.5V13Z"
        />
        {/* Bottom Chevron */}
        <path
          className="hero-chevron hero-chevron-3"
          d="M5 22L14 29.5L23 22V28.5L14 36L5 28.5V22Z"
        />
      </svg>
    </button>
  );
}
