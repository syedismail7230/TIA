import React from 'react';
import { FeatureCardsSwiper } from '@/components/home/FeatureCardsSwiper';
import { BrandLogos } from '@/components/home/BrandLogos';
import { CreatorSpotlightSection } from '@/components/home/CreatorSpotlightSection';
import { BusinessBentoSection } from '@/components/home/BusinessBentoSection';
import { HomeFaqSection } from '@/components/home/HomeFaqSection';
import { HomeMobileStickyCta } from '@/components/home/HomeHeroCta';
import { HeroKoalaStage } from '@/components/home/HeroKoalaStage';

export default function HomePage() {
  return (
    <div style={{ backgroundColor: '#FFFFFF', minHeight: '100vh', overflowX: 'hidden', position: 'relative' }}>
      {/* Clean Pure-White Centered Hero Section */}
      <section
        className="hero-section"
        data-koala-zone="true"
        style={{
          position: 'relative',
          width: '100%',
          margin: '0 auto',
          padding: '28px clamp(20px, 4vw, 80px) 48px clamp(20px, 4vw, 80px)',
          minHeight: 'calc(100vh - 96px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#FFFFFF',
        }}
      >
        {/* Centered Character Stage */}
        <div
          style={{
            width: '100%',
            maxWidth: '960px',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <HeroKoalaStage />

          {/* Clean Subtle Feature Sub-Pill Underneath */}
          <div
            className="hero-feature-tags"
            style={{
              fontSize: '13.5px',
              fontWeight: 600,
              color: '#475569',
              backgroundColor: '#F8FAFC',
              border: '1px solid #F1F5F9',
              borderRadius: '8px',
              padding: '8px 18px',
              marginTop: '14px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '8px 14px',
              textAlign: 'center',
            }}
          >
            <span>Audience Authenticity</span>
            <span className="tag-separator" style={{ color: '#CBD5E1' }}>•</span>
            <span>Deterministic 5% Milestone Vault</span>
            <span className="tag-separator" style={{ color: '#CBD5E1' }}>•</span>
            <span>Instant Settlements</span>
          </div>
        </div>

        {/* Feature Cards Swiper Carousel */}
        <div style={{ maxWidth: '1440px', margin: '36px auto 0 auto', width: '100%' }}>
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
