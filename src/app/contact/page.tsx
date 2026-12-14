import type { Metadata } from 'next';
import { ContactForm } from '@/components/contact/ContactForm';

export const metadata: Metadata = {
  title: "Contact Us | The Influencer's Agency",
  description:
    'Contact The Influencer’s Agency (TIA) for creator account help, brand campaign partnerships, payments & TDS support, or compliance inquiries.',
  alternates: {
    canonical: 'https://www.theinfluencers.agency/contact',
  },
};

export default function ContactPage() {
  return <ContactForm />;
}
