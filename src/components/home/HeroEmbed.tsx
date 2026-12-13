'use client';

import React from 'react';

export function HeroEmbed() {
  return (
    <div
      className="hero-image-column"
      style={{
        width: '100%',
        maxWidth: '1440px',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
        touchAction: 'pan-y pinch-zoom',
      }}
    >
      <iframe
        src="https://tia-hero.pages.dev/?embed=1&bg=transparent"
        title="Interactive 3D TIA Hero"
        loading="eager"
        className="hero-embed-iframe"
      />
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
