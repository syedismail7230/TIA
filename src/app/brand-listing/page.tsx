import type { Metadata } from 'next';
import { BrandListingForm } from '@/components/brand/BrandListingForm';

export const metadata: Metadata = {
  title: "List a Campaign for Brands | The Influencer's Agency",
  description:
    'Submit your brand campaign brief to get verified creators on The Influencer’s Agency. Our Campaign Desk will contact you within 24 hours to launch your listing.',
};

export default function BrandListingPage() {
  return <BrandListingForm />;
}
