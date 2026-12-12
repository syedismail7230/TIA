import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Legal Governance & Regulatory Agreements Directory',
  description:
    'Complete legal repository of The Influencer’s Agency: Terms of Service, Privacy Policies, Milestone Payment Protection, Content IP Grants, and ASCI Advertising Compliance.',
  alternates: {
    canonical: 'https://www.theinfluencers.agency/legal',
  },
  openGraph: {
    title: 'Legal Governance & Agreements | The Influencer’s Agency',
    description:
      'Master contracts, compliance standards, and regulatory frameworks governing TIA platform transactions.',
    url: 'https://www.theinfluencers.agency/legal',
    images: [{ url: 'https://www.theinfluencers.agency/webview.png', width: 1920, height: 1080 }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['https://www.theinfluencers.agency/webview.png'],
  },
};

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
