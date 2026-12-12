import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata, Viewport } from 'next';
import '@/styles/globals.css';
import { AppShell } from '@/components/layout/AppShell';
import { JsonLd } from '@/components/seo/JsonLd';

const SITE_URL = 'https://www.theinfluencers.agency';

export const viewport: Viewport = {
  themeColor: '#0052FF',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "The Influencer's Agency (TIA) — Get Brand Deals & Hire Verified Creators",
    template: "%s | The Influencer's Agency (TIA)",
  },
  description:
    'Increase your earnings as an influencer with direct brand deals & sponsorships. Brands hire verified Instagram, YouTube & UGC creators in India with 5% flat fees and protected payouts.',
  keywords: [
    // High-Intent Creator Search Queries
    'brand deals for creators',
    'get brand deals India',
    'how to get brand sponsorships',
    'influencer collaboration platform',
    'earn money as an influencer',
    'paid brand partnerships Instagram',
    'YouTube sponsorship platform India',
    'UGC creator platform India',
    'micro influencer collaborations',
    'creator rate card and media kit',
    // High-Intent Brand & Agency Search Queries
    'hire influencers India',
    'best influencer marketing platform India',
    'influencer marketplace India',
    'find Instagram influencers for brand',
    'hire YouTube creators',
    'hire UGC creators India',
    'D2C influencer marketing platform',
    'influencer campaign management platform',
    'low commission influencer agency',
    '5 percent influencer platform fee',
    'direct creator payouts UPI bank',
    // Trust, Verification & Fraud Prevention Queries
    'fake follower checker Instagram',
    'influencer authenticity score',
    'verified creator audience analytics',
    'BotShield creator verification',
    'protected milestone creator payouts',
    'TDS compliance 194J creator payouts',
    // Legal, Contracts & Geographic Search
    'influencer contract agreement India',
    'ASCI influencer disclosure guidelines',
    'influencer marketing agency Mumbai',
    'influencer marketing Bengaluru',
    'influencer marketing Delhi NCR',
    "The Influencer's Agency",
    'theinfluencers.agency',
  ],
  authors: [{ name: "The Influencer's Agency", url: 'https://www.theinfluencers.agency' }],
  creator: "The Influencer's Agency (TIA)",
  publisher: "The Influencer's Agency (TIA)",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: 'https://www.theinfluencers.agency',
    languages: {
      'en-US': 'https://www.theinfluencers.agency',
      'en-IN': 'https://www.theinfluencers.agency',
      'en-GB': 'https://www.theinfluencers.agency',
      'x-default': 'https://www.theinfluencers.agency',
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    alternateLocale: ['en_IN', 'en_GB'],
    url: 'https://www.theinfluencers.agency',
    siteName: "The Influencer's Agency (TIA)",
    title: "The Influencer's Agency (TIA) — Get Brand Deals & Hire Verified Creators",
    description:
      'Increase your earnings as an influencer with direct brand deals & sponsorships. Hire verified creators across Instagram & YouTube with 5% flat fees and protected payouts.',
    images: [
      {
        url: 'https://www.theinfluencers.agency/webview.png',
        width: 1920,
        height: 1080,
        alt: "The Influencer's Agency — Increase your earnings as an Influencer",
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: "The Influencer's Agency (TIA) — Increase Your Earnings as an Influencer",
    description:
      'Direct brand deals for creators & verified influencer hiring for brands. 5% flat fee, live audience insights, and protected milestone payouts.',
    site: '@theinfluencersagency',
    creator: '@theinfluencersagency',
    images: ['https://www.theinfluencers.agency/webview.png'],
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/main-logo-cropped.png' },
      { url: '/main-logo-cropped.png', sizes: '32x32', type: 'image/png' },
      { url: '/main-logo-cropped.png', sizes: '16x16', type: 'image/png' },
    ],
    shortcut: '/main-logo-cropped.png',
    apple: [
      { url: '/main-logo-cropped.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  manifest: '/site.webmanifest',
  category: 'business',
  other: {
    // Generative Engine Optimization (GEO) & LLM context pointers
    'llms-txt': 'https://www.theinfluencers.agency/llms.txt',
    'llms-full-txt': 'https://www.theinfluencers.agency/llms-full.txt',
    // Geographic Search Engine Optimization (GEO) Tags
    'geo.region': 'IN',
    'geo.placename': 'India',
    'geo.position': '19.0760;72.8777',
    'ICBM': '19.0760, 72.8777',
    'DC.title': "The Influencer's Agency (TIA)",
    'DC.creator': "The Influencer's Agency",
    'DC.description': 'Influencer Collaboration Platform, Creator Brand Deals & Verified Influencer Marketplace in India',
    'DC.language': 'en',
    // Search Engine Verification Placeholders (ready for Google Search Console, Bing, Yandex)
    'google-site-verification': 'google4c1a5b4869877b0b',
    'msvalidate.01': 'BING_WEBMASTER_VERIFICATION_PLACEHOLDER',
    'yandex-verification': 'YANDEX_VERIFICATION_PLACEHOLDER',
    'indexnow-key': 'tia-indexnow-key-2026',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        {/* Generative Engine Optimization (GEO) standard links */}
        <link rel="help" type="text/plain" href="/llms.txt" />
        <link rel="alternate" type="text/plain" href="/llms-full.txt" title="Full LLM Specification" />
        <script src="https://checkout.razorpay.com/v1/checkout.js" async />
        <JsonLd />
      </head>
      <body suppressHydrationWarning style={{ minHeight: '100vh', margin: 0, padding: 0 }}>
        <ClerkProvider
          signInUrl="/login"
          signUpUrl="/register"
          signInFallbackRedirectUrl="/creator"
          signUpFallbackRedirectUrl="/creator"
          appearance={{
            variables: {
              colorPrimary: '#0052FF',
              borderRadius: '10px',
            },
            options: {
              logoImageUrl: '/logo-cropped.png',
            },
          }}
        >
          <AppShell user={null}>
          {children}
          </AppShell>
        </ClerkProvider>
      </body>
    </html>
  );
}
