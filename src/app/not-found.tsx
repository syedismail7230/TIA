import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Compass,
  HelpCircle,
  Home,
  Megaphone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export const metadata: Metadata = {
  title: '404 — Page Not Found',
  description:
    "The page you are looking for could not be found on The Influencer's Agency (TIA).",
  robots: {
    index: false,
    follow: true,
  },
};

const QUICK_LINKS = [
  {
    href: '/',
    title: 'TIA Homepage',
    description: 'Explore verified creators, brand briefs, and live campaigns.',
    icon: Home,
  },
  {
    href: '/brand-listing',
    title: 'List a Brand Campaign',
    description: 'Submit your brief to collaborate with verified Indian creators.',
    icon: Megaphone,
  },
  {
    href: '/pricing',
    title: 'Pricing & 5% Flat Fee',
    description: 'See transparent milestone protection & creator payout breakdowns.',
    icon: ShieldCheck,
  },
  {
    href: '/contact',
    title: 'Contact Support',
    description: 'Reach our support team for account, payout, or campaign help.',
    icon: HelpCircle,
  },
];

export default function NotFound() {
  return (
    <section
      style={{
        minHeight: 'calc(100vh - 88px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(36px, 5vw, 72px) clamp(16px, 4vw, 32px)',
        background:
          'radial-gradient(circle at 50% 0%, rgba(0, 82, 255, 0.08) 0%, rgba(248, 250, 252, 0.9) 42%, #FFFFFF 100%)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <style>{`
        .tia-404-primary {
          background-color: #0052FF;
          color: #FFFFFF;
          transition: background-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
        }
        .tia-404-primary:hover {
          background-color: #0043D1;
          transform: translateY(-1px);
          box-shadow: 0 10px 24px rgba(0, 82, 255, 0.28);
        }
        .tia-404-secondary {
          background-color: #FFFFFF;
          color: #0F172A;
          border: 1px solid #CBD5E1;
          transition: border-color 0.18s ease, background-color 0.18s ease, transform 0.18s ease;
        }
        .tia-404-secondary:hover {
          border-color: #0052FF;
          background-color: #F8FAFC;
          transform: translateY(-1px);
        }
        .tia-404-card {
          background-color: #FFFFFF;
          border: 1px solid #E2E8F0;
          transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
        }
        .tia-404-card:hover {
          border-color: #93C5FD;
          box-shadow: 0 10px 26px rgba(15, 23, 42, 0.06);
          transform: translateY(-2px);
        }
      `}</style>

      <div
        style={{
          width: '100%',
          maxWidth: '880px',
          margin: '0 auto',
          textAlign: 'center',
        }}
      >
        {/* Main Hero Error Card */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '24px',
            padding: 'clamp(28px, 5vw, 52px) clamp(20px, 4vw, 48px)',
            boxShadow: '0 20px 50px rgba(15, 23, 42, 0.06)',
            marginBottom: '24px',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '6px 14px',
              borderRadius: '9999px',
              backgroundColor: '#EFF6FF',
              border: '1px solid #BFDBFE',
              color: '#0052FF',
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              marginBottom: '20px',
            }}
          >
            <Compass size={14} />
            <span>Error 404 • Route Not Found</span>
          </div>

          <div
            aria-hidden="true"
            style={{
              fontSize: 'clamp(72px, 14vw, 124px)',
              fontWeight: 900,
              lineHeight: 0.95,
              letterSpacing: '-0.05em',
              background: 'linear-gradient(135deg, #0052FF 0%, #1E40AF 55%, #0F172A 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginBottom: '16px',
              userSelect: 'none',
            }}
          >
            404
          </div>

          <h1
            style={{
              fontSize: 'clamp(24px, 3.6vw, 36px)',
              fontWeight: 800,
              color: '#0F172A',
              letterSpacing: '-0.03em',
              lineHeight: 1.2,
              margin: '0 0 12px 0',
            }}
          >
            We couldn&apos;t find that page
          </h1>

          <p
            style={{
              fontSize: '15.5px',
              color: '#475569',
              lineHeight: 1.65,
              maxWidth: '560px',
              margin: '0 auto 28px auto',
            }}
          >
            The link may be outdated, misspelled, or the campaign or profile page may have moved. Head back home or jump directly to one of our core sections below.
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
            }}
          >
            <Link
              href="/"
              className="tia-404-primary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '12px 22px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 700,
                textDecoration: 'none',
                boxShadow: '0 6px 18px rgba(0, 82, 255, 0.22)',
              }}
            >
              <ArrowLeft size={16} />
              <span>Back to Homepage</span>
            </Link>

            <Link
              href="/contact"
              className="tia-404-secondary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '12px 22px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              <Sparkles size={16} color="#0052FF" />
              <span>Report Broken Link / Help</span>
            </Link>
          </div>
        </div>

        {/* Helpful Destinations Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '14px',
            textAlign: 'left',
          }}
        >
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="tia-404-card"
                style={{
                  borderRadius: '16px',
                  padding: '18px',
                  textDecoration: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '10px',
                      backgroundColor: '#EFF6FF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#0052FF',
                    }}
                  >
                    <Icon size={17} />
                  </div>
                  <ArrowUpRight size={16} color="#94A3B8" />
                </div>

                <div>
                  <div
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#0F172A',
                      marginBottom: '4px',
                    }}
                  >
                    {item.title}
                  </div>
                  <div
                    style={{
                      fontSize: '12.5px',
                      color: '#64748B',
                      lineHeight: 1.45,
                    }}
                  >
                    {item.description}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
