import React from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CreatorProfileView } from '@/components/creator-profile/creator-profile-view';
import { getPublicCreatorProfileByUsername } from '@/lib/creators/public-profile';
import { getCurrentUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

const RESERVED_CREATOR_SLUGS = new Set([
  'collaborations',
  'rate-card',
  'settings',
  'payments',
  'social-media',
]);

interface Props {
  params: {
    username: string;
  };
}

/**
 * Dynamic Per-Profile SEO & Social Graph Metadata Generation
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const cleanUsername = decodeURIComponent(params.username).replace(/^@/, '');
  if (RESERVED_CREATOR_SLUGS.has(cleanUsername.toLowerCase())) {
    notFound();
  }
  const isSarah = cleanUsername === 'creator.official' || cleanUsername === 'sarahjenkins';
  const displayName = isSarah
    ? 'Sarah Jenkins'
    : cleanUsername.replace(/[._-]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

  const pageTitle = `${displayName} (@${cleanUsername}) • TIA Verified Creator Profile & Commercial Rates`;
  const pageDescription = isSarah
    ? `Explore verified audience reach (615K+), YouTube & Instagram analytics, commercial rates, BotShield™ trust score, and portfolio for ${displayName} (@${cleanUsername}) on The Influencer’s Agency.`
    : `View the verified TIA creator profile, connected channels, and brand collaboration availability for ${displayName} (@${cleanUsername}) on The Influencer’s Agency.`;
  const canonicalUrl = `https://www.theinfluencers.agency/creator/${cleanUsername}`;

  return {
    title: pageTitle,
    description: pageDescription,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: pageTitle,
      description: pageDescription,
      url: canonicalUrl,
      siteName: "The Influencer's Agency",
      type: 'profile',
      images: [
        {
          url: 'https://www.theinfluencers.agency/webview.png',
          width: 1920,
          height: 1080,
          alt: `${displayName} (@${cleanUsername}) — The Influencer's Agency Creator Profile`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${displayName} (@${cleanUsername}) • TIA Creator`,
      description: pageDescription,
      images: ['https://www.theinfluencers.agency/webview.png'],
      creator: `@${cleanUsername}`,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
  };
}

export default async function DynamicCreatorProfilePage({ params }: Props) {
  const cleanUsername = decodeURIComponent(params.username).replace(/^@/, '');
  if (RESERVED_CREATOR_SLUGS.has(cleanUsername.toLowerCase())) {
    notFound();
  }
  const isSarah = cleanUsername === 'creator.official' || cleanUsername === 'sarahjenkins';

  const [{ profile }, sessionUser] = await Promise.all([
    getPublicCreatorProfileByUsername(cleanUsername),
    getCurrentUser().catch(() => null),
  ]);

  const normalizedTarget = cleanUsername.toLowerCase();
  const isCreatorAccount = Boolean(
    sessionUser &&
      (String(sessionUser.role || '').toUpperCase() === 'CREATOR' || Boolean(sessionUser.creatorProfile))
  );
  const ownerCandidates =
    isCreatorAccount && sessionUser
      ? [
          sessionUser.creatorProfile?.username,
          sessionUser.email?.split('@')[0],
        ]
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .map((v) => v.trim().toLowerCase())
      : [];
  const initialIsOwner = isCreatorAccount && ownerCandidates.includes(normalizedTarget);

  const displayName =
    profile?.displayName ||
    (isSarah
      ? 'Sarah Jenkins'
      : cleanUsername.replace(/[._-]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()));

  // Rich JSON-LD Structured Data for Google Search Engine indexing
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: displayName,
      alternateName: `@${cleanUsername}`,
      jobTitle: isSarah ? 'Content Creator & Tech Specialist' : 'Verified Content Creator',
      description: isSarah
        ? `Verified creator on The Influencer's Agency with 615K+ combined audience reach.`
        : `Verified creator profile on The Influencer's Agency.`,
      image: profile?.avatarUrl || 'https://www.theinfluencers.agency/main-logo-cropped.png',
      url: `https://www.theinfluencers.agency/creator/${cleanUsername}`,
      ...(isSarah
        ? {
            sameAs: [
              `https://www.youtube.com/@${cleanUsername}`,
              `https://www.instagram.com/${cleanUsername}`,
              `https://twitter.com/${cleanUsername}`,
              `https://www.linkedin.com/in/${cleanUsername}`,
            ],
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: '4.9',
              reviewCount: '48',
              bestRating: '5.0',
            },
          }
        : {}),
    },
  };

  return (
    <>
      {/* Inject Google SEO Structured Data Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Interactive Dual-Mode Profile Component */}
      <CreatorProfileView
        username={params.username}
        initialProfile={profile}
        initialIsOwner={initialIsOwner}
        initialOwnerUser={initialIsOwner ? sessionUser : null}
      />
    </>
  );
}
