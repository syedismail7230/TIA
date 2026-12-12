import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Milestone Payment Protection & Settlement Policy',
  description:
    'Definitive commercial rules governing upfront milestone budget protection, the deterministic 5.00% platform fee ledger, 72-hour review windows, and release protocols on TIA.',
  alternates: {
    canonical: 'https://www.theinfluencers.agency/payment-protection',
  },
};

export default function PolicyRedirectLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
