import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "About The Influencer's Agency (TIA) — Brand Deals, Creator Earnings & Transparent 5% Fees",
  description:
    'Learn how The Influencer’s Agency (TIA) helps creators increase brand deal earnings and lets brands hire verified Instagram & YouTube influencers with 5% flat fees and protected payouts.',
  alternates: {
    canonical: 'https://www.theinfluencers.agency/about',
  },
  openGraph: {
    title: "About The Influencer's Agency (TIA)",
    description:
      'Direct creator brand deals & verified influencer hiring replacing 30% agency markups with a 5% flat fee and milestone payment protection.',
    url: 'https://www.theinfluencers.agency/about',
    images: [
      {
        url: 'https://www.theinfluencers.agency/webview.png',
        width: 1920,
        height: 1080,
        alt: "The Influencer's Agency — Increase your earnings as an Influencer",
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: "About The Influencer's Agency (TIA)",
    description:
      'Increase your earnings as an influencer with direct brand deals and protected payouts.',
    images: ['https://www.theinfluencers.agency/webview.png'],
  },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
