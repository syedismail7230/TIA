import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pricing & Fee Calculator — 5% Transparent Fee vs 30% Agency Markup',
  description:
    'Calculate your campaign ROI with TIA’s transparent 5.00% platform fee. See how brands save up to 73% compared to traditional influencer talent agencies with upfront milestone payment protection.',
  alternates: {
    canonical: 'https://www.theinfluencers.agency/pricing',
  },
  openGraph: {
    title: 'Pricing & Fee Simulator — 5% Transparent Fee vs 30% Agency Markup',
    description:
      'Compare TIA’s 5% flat platform fee against 30% talent agency markups. Direct creator brand deals, automated contracts, and milestone payment protection.',
    url: 'https://www.theinfluencers.agency/pricing',
    images: [
      {
        url: 'https://www.theinfluencers.agency/webview.png',
        width: 1920,
        height: 1080,
        alt: "The Influencer's Agency — Transparent 5% Fee Calculator",
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pricing & Fee Simulator | The Influencer’s Agency',
    description: 'Compare TIA’s 5% flat fee vs 30% agency markups with milestone payment protection.',
    images: ['https://www.theinfluencers.agency/webview.png'],
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
