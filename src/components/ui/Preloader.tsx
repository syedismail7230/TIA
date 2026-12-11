'use client';

import React, { useEffect, useState } from 'react';

interface PreloaderProps {
  fullScreen?: boolean;
  label?: string;
  size?: number;
}

export function Preloader({
  fullScreen = true,
  label,
  size = 160,
}: PreloaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading'}
      style={{
        minHeight: fullScreen ? '100vh' : '320px',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
        padding: '24px',
      }}
    >
      <img
        src="/preloader.gif"
        alt={label || 'Loading'}
        style={{
          width: `${size}px`,
          maxWidth: '65vw',
          height: 'auto',
          display: 'block',
        }}
      />
      {label && (
        <p
          style={{
            margin: '12px 0 0 0',
            fontSize: '13.5px',
            color: '#64748B',
            fontWeight: 500,
            fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
          }}
        >
          {label}
        </p>
      )}
    </div>
  );
}

export function SitePreloaderOverlay() {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'hidden'>('visible');

  useEffect(() => {
    let dismissed = false;
    const MAX_WAIT_MS = 220;

    const startFadeOut = () => {
      if (dismissed) return;
      dismissed = true;
      setPhase('fading');
      window.setTimeout(() => {
        setPhase('hidden');
      }, 120);
    };

    const maxTimer = window.setTimeout(startFadeOut, MAX_WAIT_MS);

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      startFadeOut();
    } else {
      window.addEventListener('DOMContentLoaded', startFadeOut, { once: true });
      window.addEventListener('load', startFadeOut, { once: true });
    }

    return () => {
      window.clearTimeout(maxTimer);
      window.removeEventListener('DOMContentLoaded', startFadeOut);
      window.removeEventListener('load', startFadeOut);
    };
  }, []);

  if (phase === 'hidden') return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
        opacity: phase === 'fading' ? 0 : 1,
        pointerEvents: 'none',
        transition: 'opacity 120ms ease',
      }}
    >
      <img
        src="/preloader.gif"
        alt="Loading"
        style={{
          width: '170px',
          maxWidth: '65vw',
          height: 'auto',
          display: 'block',
        }}
      />
    </div>
  );
}
