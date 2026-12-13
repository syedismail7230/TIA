import React from 'react';
import { FeatureCardsSwiper } from '@/components/home/FeatureCardsSwiper';
import { BrandLogos } from '@/components/home/BrandLogos';
import { CreatorSpotlightSection } from '@/components/home/CreatorSpotlightSection';
import { BusinessBentoSection } from '@/components/home/BusinessBentoSection';
import { HomeFaqSection } from '@/components/home/HomeFaqSection';
import { HomeMobileStickyCta } from '@/components/home/HomeHeroCta';

export default function HomePage() {
  return (
    <div style={{ backgroundColor: '#FFFFFF', minHeight: '100vh', overflowX: 'hidden', position: 'relative' }}>
      {/* Clean Centered Pure-White Hero with Interactive 3D Embed */}
      <section
        className="hero-section"
        style={{
          position: 'relative',
          width: '100%',
          margin: '0 auto',
          padding: '28px clamp(20px, 4vw, 80px) 48px clamp(20px, 4vw, 80px)',
          minHeight: 'calc(100vh - 88px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          backgroundColor: '#FFFFFF',
        }}
      >
        <div
          className="hero-container"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '18px',
            maxWidth: '1440px',
            margin: '0 auto',
            width: '100%',
            flex: '1 0 auto',
          }}
        >
          <div
            className="hero-image-column"
            style={{
              width: 'min(100%, calc(100vw - 32px), 680px)',
              height: 'min(66vh, 600px)',
              minHeight: '480px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              position: 'relative',
            }}
          >
            <iframe
              src="https://ais-pre-izigney3wdi5qnfki3ovcl-110062327323.asia-southeast1.run.app/?embed=1&bg=transparent"
              title="Interactive 3D TIA Hero"
              loading="eager"
              style={{
                width: '100%',
                height: '100%',
                minHeight: '480px',
                border: 0,
                display: 'block',
                background: 'transparent',
              }}
            />
          </div>

          <div
            className="hero-feature-tags"
            style={{
              fontSize: '13px',
              fontWeight: 500,
              color: '#475569',
              backgroundColor: '#F8FAFC',
              borderRadius: '10px',
              padding: '8px 18px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '6px 12px',
              textAlign: 'center',
              maxWidth: 'min(100%, calc(100vw - 32px))',
              marginBottom: '12px',
            }}
          >
            <span>Audience Authenticity</span>
            <span className="tag-separator" style={{ color: '#94A3B8' }}>•</span>
            <span>Deterministic 5% Milestone Vault</span>
            <span className="tag-separator" style={{ color: '#94A3B8' }}>•</span>
            <span>Instant Settlements</span>
          </div>
        </div>

        {/* Feature Cards Swiper Carousel */}
        <div style={{ maxWidth: '1440px', margin: '12px auto 0 auto', width: '100%' }}>
          <FeatureCardsSwiper />
        </div>
      </section>

      {/* Real Vector SVG Brand Logos Bar */}
      <BrandLogos />

      {/* Creator Spotlight Section */}
      <CreatorSpotlightSection />

      {/* Business Bento Grid Section */}
      <BusinessBentoSection />

      {/* SEO & Frequently Asked Questions Authority Section */}
      <HomeFaqSection />

      {/* Sticky Mobile Bottom Bar */}
      <HomeMobileStickyCta />
    </div>
  );
}
