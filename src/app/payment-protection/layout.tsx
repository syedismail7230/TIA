import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Milestone Payment Protection & Settlement Policy',
  description:
    'Definitive commercial rules governing upfront milestone budget protection, the deterministic 5.00% platform fee ledger, 72-hour review windows, and settlement protocols on TIA.',
  alternates: {
    canonical: 'https://www.theinfluencers.agency/payment-protection',
  },
  openGraph: {
    title: 'Milestone Payment Protection & Settlement Policy | The Influencer’s Agency',
    description:
      'Guaranteed milestone budget protection and irrevocable payout release protocols safeguarding brands and creators from payment asymmetry.',
    url: 'https://www.theinfluencers.agency/payment-protection',
  },
};

export default function PaymentProtectionLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
