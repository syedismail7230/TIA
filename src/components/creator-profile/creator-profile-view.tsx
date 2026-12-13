'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  AtSign,
  Briefcase,
  Check,
  ChevronRight,
  Copy,
  Eye,
  FileText,
  Globe,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Share2,
  ShieldCheck,
  Star,
  User,
  X,
} from 'lucide-react';
import { BlueCheckBadge } from '@/components/ui/blue-check-badge';
import { InfoHint } from '@/components/ui/InfoHint';
import { Preloader } from '@/components/ui/Preloader';
import { sanitizeAvatarUrl } from '@/lib/auth/avatar';
import {
  InstagramIcon,
  LinkedInIcon,
  XIcon,
  YouTubeIcon,
} from '../creator/CreatorIcons';

const FacebookBrandIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect width="24" height="24" rx="6" fill="#1877F2" />
    <path
      d="M15.1 13.5L15.6 10.3H12.5V8.2C12.5 7.3 12.9 6.5 14.3 6.5H15.7V3.8C15.7 3.8 14.4 3.6 13.2 3.6C10.7 3.6 9.1 5.1 9.1 7.9V10.3H6.3V13.5H9.1V21.2C9.7 21.3 10.2 21.3 10.8 21.3C11.4 21.3 11.9 21.3 12.5 21.2V13.5H15.1Z"
      fill="#FFFFFF"
    />
  </svg>
);

// ============================================================================
// THEMED SVG ICONS (NO RAW EMOJIS - STRICT BRAND SYSTEM)
// ============================================================================

const MapPinIcon: React.FC<{ size?: number; color?: string }> = ({ size = 14, color = '#64748B' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const VideoCameraIcon: React.FC<{ size?: number; color?: string }> = ({ size = 14, color = '#64748B' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="23 7 16 12 23 17 23 7" />
    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
  </svg>
);

const GlobeIcon: React.FC<{ size?: number; color?: string }> = ({ size = 14, color = '#64748B' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);

const IdBadgeIcon: React.FC<{ size?: number; color?: string }> = ({ size = 14, color = '#64748B' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="9" cy="10" r="2" />
    <line x1="15" y1="8" x2="17" y2="8" />
    <line x1="15" y1="12" x2="17" y2="12" />
    <line x1="7" y1="16" x2="17" y2="16" />
  </svg>
);

const StarIcon: React.FC<{ size?: number; color?: string; filled?: boolean }> = ({ size = 14, color = '#F59E0B', filled = true }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const ShieldCheckIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#059669' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <polyline points="9 12 11 14 15 10" />
  </svg>
);

const ClockIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#0052FF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const ScaleIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#16A34A' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1z" />
    <path d="M2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1z" />
    <path d="M7 21h10" />
    <path d="M12 3v18" />
    <path d="M3 7h18" />
  </svg>
);

const BarChartIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#0052FF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="20" x2="12" y2="10" />
    <line x1="18" y1="20" x2="18" y2="4" />
    <line x1="6" y1="20" x2="6" y2="16" />
  </svg>
);

const HeadphonesIcon: React.FC<{ size?: number; color?: string }> = ({ size = 15, color = '#0052FF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
    <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
  </svg>
);

const SmartphoneIcon: React.FC<{ size?: number; color?: string }> = ({ size = 15, color = '#0052FF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
    <line x1="12" y1="18" x2="12.01" y2="18" />
  </svg>
);

const BriefcaseIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#0052FF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
  </svg>
);

const LeafIcon: React.FC<{ size?: number; color?: string }> = ({ size = 15, color = '#059669' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </svg>
);

const SpeakerIcon: React.FC<{ size?: number; color?: string }> = ({ size = 15, color = '#0052FF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="2" width="16" height="20" rx="2" />
    <circle cx="12" cy="14" r="4" />
    <line x1="12" y1="6" x2="12.01" y2="6" />
  </svg>
);

const DumbbellIcon: React.FC<{ size?: number; color?: string }> = ({ size = 15, color = '#0052FF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m6.5 6.5 11 11" />
    <path d="m21 21-1-1a5 5 0 0 0-7.07 0l-.93.93a5 5 0 0 0 0 7.07l1 1" />
    <path d="m3 3 1 1a5 5 0 0 0 7.07 0l.93-.93a5 5 0 0 0 0-7.07l-1-1" />
    <path d="m18 22 4-4" />
    <path d="m2 6 4-4" />
  </svg>
);

const ActivityIcon: React.FC<{ size?: number; color?: string }> = ({ size = 15, color = '#0052FF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
  </svg>
);

interface CreatorProfileViewProps {
  username?: string;
  initialProfile?: any;
  initialIsOwner?: boolean;
  initialOwnerUser?: any;
}

export function CreatorProfileView({
  username = 'creator.official',
  initialProfile,
  initialIsOwner,
  initialOwnerUser,
}: CreatorProfileViewProps) {
  const router = useRouter();
  const cleanUsername = (username || 'creator.official').replace(/^@/, '');
  const hasServerSnapshot = initialProfile !== undefined;

  // Auth & Session State
  const [currentUser, setCurrentUser] = useState<any>(initialOwnerUser ?? null);
  const [publicProfileData, setPublicProfileData] = useState<any>(initialProfile ?? null);
  const [profileNotFound, setProfileNotFound] = useState<boolean>(
    hasServerSnapshot &&
      !initialProfile &&
      !initialIsOwner &&
      cleanUsername.toLowerCase() !== 'creator.official' &&
      cleanUsername.toLowerCase() !== 'sarahjenkins'
  );
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(
    !hasServerSnapshot &&
    cleanUsername.toLowerCase() !== 'creator.official' &&
    cleanUsername.toLowerCase() !== 'sarahjenkins'
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(Boolean(initialOwnerUser));
  const [isOwnerActual, setIsOwnerActual] = useState<boolean>(Boolean(initialIsOwner));
  // View Mode: 'OWNER' | 'PUBLIC' (Allows owner to preview what public/brands see)
  const [viewMode, setViewMode] = useState<'OWNER' | 'PUBLIC'>(initialIsOwner ? 'OWNER' : 'PUBLIC');

  const [copiedLink, setCopiedLink] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [activeProfileTab, setActiveProfileTab] = useState<'OVERVIEW' | 'ABOUT' | 'PORTFOLIO' | 'RATES' | 'CREDIBILITY' | 'REVIEWS'>('OVERVIEW');
  const [selectedPortfolioCategory, setSelectedPortfolioCategory] = useState<string>('ALL');
  const [showInquiryModal, setShowInquiryModal] = useState<boolean>(false);
  const [selectedPackageForInquiry, setSelectedPackageForInquiry] = useState<string>('Dedicated YouTube Review');
  const [inquirySentSuccess, setInquirySentSuccess] = useState<boolean>(false);
  const [showQuickEditModal, setShowQuickEditModal] = useState<boolean>(false);
  const [isSavingQuickEdit, setIsSavingQuickEdit] = useState<boolean>(false);
  const [quickEditError, setQuickEditError] = useState<string>('');
  const [quickEditForm, setQuickEditForm] = useState({
    displayName: '',
    phone: '',
    city: '',
    country: '',
    languages: '',
    bio: '',
    categories: [] as string[],
  });
  const [inquiryForm, setInquiryForm] = useState({
    brandName: '',
    contactEmail: '',
    budget: '50000',
    deliverableType: 'Dedicated YouTube Review',
    campaignGoals: '',
  });

  // Sync state when SSR props update (e.g., via router.refresh() after saving edits)
  useEffect(() => {
    if (initialProfile !== undefined) {
      setPublicProfileData(initialProfile);
      setIsLoadingProfile(false);
      if (initialProfile) {
        setProfileNotFound(false);
      }
    }
  }, [initialProfile]);

  useEffect(() => {
    if (initialOwnerUser !== undefined) {
      setCurrentUser(initialOwnerUser);
      setIsAuthenticated(Boolean(initialOwnerUser));
    }
    if (initialIsOwner !== undefined) {
      setIsOwnerActual(Boolean(initialIsOwner));
      setViewMode(initialIsOwner ? 'OWNER' : 'PUBLIC');
      if (initialIsOwner) {
        setProfileNotFound(false);
      }
    }
  }, [initialIsOwner, initialOwnerUser]);

  // Fetch session ownership and public creator profile data only if SSR snapshot was not already provided
  useEffect(() => {
    if (initialProfile !== undefined && initialOwnerUser !== undefined) {
      return;
    }

    let active = true;
    async function loadProfileAndSession() {
      const [authResult, publicResult] = await Promise.allSettled([
        initialOwnerUser !== undefined
          ? Promise.resolve(null)
          : fetch('/api/auth/me', { cache: 'no-store' }),
        initialProfile !== undefined
          ? Promise.resolve(null)
          : fetch(`/api/creators/${encodeURIComponent(cleanUsername)}`, { cache: 'no-store' }),
      ]);

      if (!active) return;

      setProfileNotFound(false);

      let fetchedPublicOk = Boolean(initialProfile);
      if (publicResult.status === 'fulfilled' && publicResult.value) {
        if (publicResult.value.ok) {
          try {
            const pubJson = await publicResult.value.json();
            if (pubJson?.profile && active) {
              setPublicProfileData(pubJson.profile);
              fetchedPublicOk = true;
            }
          } catch { }
        } else if (publicResult.value.status === 404 && active) {
          setProfileNotFound(true);
        }
      }

      if (authResult.status === 'fulfilled' && authResult.value && authResult.value.ok) {
        try {
          const data = await authResult.value.json();
          if (data?.authenticated && data?.user && active) {
            setIsAuthenticated(true);
            setCurrentUser(data.user);
            const isCreatorAccount =
              String(data.user.role || '').toUpperCase() === 'CREATOR' ||
              Boolean(data.user.creatorProfile);
            const normalizedTarget = cleanUsername.toLowerCase();
            const candidates = isCreatorAccount
              ? [
                data.user.creatorProfile?.username,
                data.user.username,
                data.user.email?.split('@')[0],
              ]
                .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                .map((v) => v.trim().toLowerCase())
              : [];
            const isSelf = isCreatorAccount && candidates.includes(normalizedTarget);
            if (isSelf) {
              setProfileNotFound(false);
            }
            setIsLoadingProfile(false);
            setIsOwnerActual(isSelf);
            setViewMode(isSelf ? 'OWNER' : 'PUBLIC');
            return;
          }
        } catch { }
      }

      if (!active) return;
      setIsLoadingProfile(false);
      if (!fetchedPublicOk && cleanUsername.toLowerCase() !== 'creator.official' && cleanUsername.toLowerCase() !== 'sarahjenkins') {
        setProfileNotFound(true);
      }
      if (initialOwnerUser === undefined) {
        setIsAuthenticated(false);
        setIsOwnerActual(false);
        setViewMode('PUBLIC');
      }
    }
    void loadProfileAndSession();
    return () => {
      active = false;
    };
  }, [cleanUsername, initialOwnerUser, initialProfile]);

  const isViewingAsOwner = isOwnerActual && viewMode === 'OWNER';
  const ownerName = currentUser?.name || currentUser?.creatorProfile?.displayName;
  const isSarah =
    !isViewingAsOwner &&
    (cleanUsername.toLowerCase() === 'creator.official' ||
      cleanUsername.toLowerCase() === 'sarahjenkins');
  const displayName =
    isViewingAsOwner && ownerName
      ? ownerName
      : publicProfileData?.displayName ||
      (isSarah
        ? 'Sarah Jenkins'
        : cleanUsername.replace(/[._-]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()));
  const handleTag =
    isViewingAsOwner && (currentUser?.creatorProfile?.username || currentUser?.email)
      ? `@${currentUser.creatorProfile?.username || currentUser.email.split('@')[0]}`
      : `@${publicProfileData?.username || cleanUsername}`;

  const resolvedLocation =
    (isOwnerActual
      ? [currentUser?.creatorProfile?.city, currentUser?.creatorProfile?.country || currentUser?.country]
        .filter(Boolean)
        .join(', ')
      : '') ||
    publicProfileData?.location ||
    (isSarah ? 'Mumbai, Maharashtra, India' : '');

  const resolvedLanguages: string[] = (() => {
    const rawLangs = isOwnerActual ? currentUser?.creatorProfile?.languages : null;
    if (Array.isArray(rawLangs) && rawLangs.length > 0) return rawLangs;
    if (typeof rawLangs === 'string' && rawLangs.trim()) {
      try {
        const parsed = JSON.parse(rawLangs);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        const split = rawLangs.split(',').map((s: string) => s.trim()).filter(Boolean);
        if (split.length > 0) return split;
      }
    }
    if (Array.isArray(publicProfileData?.languages) && publicProfileData.languages.length > 0) {
      return publicProfileData.languages;
    }
    return isSarah ? ['English', 'Hindi'] : [];
  })();

  const resolvedBio =
    (isOwnerActual && typeof currentUser?.creatorProfile?.bio === 'string' && currentUser.creatorProfile.bio.trim()
      ? currentUser.creatorProfile.bio.trim()
      : '') ||
    (typeof publicProfileData?.bio === 'string' && publicProfileData.bio.trim()
      ? publicProfileData.bio.trim()
      : '');

  const resolvedPhone =
    (isOwnerActual && (currentUser?.creatorProfile?.phone || currentUser?.phone)) ||
    '';
  const resolvedEmail =
    (isOwnerActual && currentUser?.email) || '';
  const resolvedCategories: string[] = (() => {
    const rawCats = isOwnerActual ? currentUser?.creatorProfile?.categories : null;
    if (Array.isArray(rawCats) && rawCats.length > 0) return rawCats;
    if (typeof rawCats === 'string' && rawCats.trim()) {
      try {
        const parsed = JSON.parse(rawCats);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        const split = rawCats.split(',').map((s: string) => s.trim()).filter(Boolean);
        if (split.length > 0) return split;
      }
    }
    if (Array.isArray(publicProfileData?.nicheTags) && publicProfileData.nicheTags.length > 0) {
      return publicProfileData.nicheTags;
    }
    return isSarah ? ['Consumer Tech', 'AI Hardware', 'Reviews', 'Audio', 'Lifestyle'] : [];
  })();

  const resolvedTagline = isSarah
    ? 'Tech Reviewer & AI Hardware Specialist'
    : publicProfileData?.tagline || `${displayName} · Verified TIA Creator`;

  const resolvedTrustMetric = isSarah
    ? '98%'
    : publicProfileData?.rating?.botShieldScore
      ? `${Math.round(Number(publicProfileData.rating.botShieldScore))}%`
      : '100%';

  const ownerAvatarSrc =
    sanitizeAvatarUrl(
      (isOwnerActual &&
        (currentUser?.avatarUrl || currentUser?.imageUrl || currentUser?.creatorProfile?.avatarUrl)) ||
      publicProfileData?.avatarUrl ||
      (isSarah ? '/profile.png' : '')
    ) || '';

  const openQuickEditModal = () => {
    setQuickEditError('');
    setQuickEditForm({
      displayName: displayName,
      phone: resolvedPhone || '',
      city: (isOwnerActual && currentUser?.creatorProfile?.city) || '',
      country:
        (isOwnerActual && (currentUser?.creatorProfile?.country || currentUser?.country)) ||
        'India',
      languages: resolvedLanguages.join(', '),
      bio: resolvedBio || '',
      categories: resolvedCategories,
    });
    setShowQuickEditModal(true);
  };

  const handleSaveQuickEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingQuickEdit(true);
    setQuickEditError('');
    try {
      const res = await fetch('/api/creators/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: quickEditForm.displayName.trim(),
          phone: quickEditForm.phone.trim(),
          city: quickEditForm.city.trim(),
          country: quickEditForm.country.trim(),
          languages: quickEditForm.languages
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          bio: quickEditForm.bio.trim(),
          categories: quickEditForm.categories,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setQuickEditError(data?.error || 'Failed to save profile changes.');
        return;
      }

      const langsArray = quickEditForm.languages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const nextDisplayName =
        data?.creator?.displayName || quickEditForm.displayName.trim();
      const nextLocation = [quickEditForm.city.trim(), quickEditForm.country.trim()]
        .filter(Boolean)
        .join(', ');

      setCurrentUser((prev: any) =>
        prev
          ? {
            ...prev,
            name: nextDisplayName || prev.name,
            phone: quickEditForm.phone.trim() || prev.phone,
            creatorProfile: {
              ...(prev.creatorProfile || {}),
              ...(data?.creator || {}),
              displayName: nextDisplayName || prev.creatorProfile?.displayName,
              phone: quickEditForm.phone.trim(),
              city: quickEditForm.city.trim(),
              country: quickEditForm.country.trim(),
              languages: langsArray,
              bio: quickEditForm.bio.trim(),
              categories: quickEditForm.categories,
            },
          }
          : prev
      );
      setPublicProfileData((prev: any) =>
        prev
          ? {
            ...prev,
            displayName: nextDisplayName || prev.displayName,
            location: nextLocation || prev.location,
            languages: langsArray,
            bio: quickEditForm.bio.trim(),
            nicheTags: quickEditForm.categories,
          }
          : prev
      );
      setShowQuickEditModal(false);
      router.refresh();
    } catch {
      setQuickEditError('Network error while saving profile changes.');
    } finally {
      setIsSavingQuickEdit(false);
    }
  };

  const realSocials: Array<{
    platform: string;
    handle?: string;
    followers: string;
    audienceSize?: number;
    engagementRate?: string | null;
  }> =
    Array.isArray(publicProfileData?.socials) && !publicProfileData?.isDemo
      ? publicProfileData.socials
      : [];

  const resolvedChannelCount = isSarah ? 4 : realSocials.length;

  const getSocialCardConfig = (platform: string) => {
    const key = String(platform || '').toUpperCase();
    if (key.includes('YOUTUBE')) {
      return {
        label: 'YouTube',
        metricLabel: 'Subscribers',
        headerBg: 'linear-gradient(135deg, #FFF1F2 0%, #FEE2E2 100%)',
        icon: <YouTubeIcon size={20} />,
      };
    }
    if (key.includes('INSTAGRAM')) {
      return {
        label: 'Instagram',
        metricLabel: 'Followers',
        headerBg: 'linear-gradient(135deg, #FDF2F8 0%, #FCE7F3 100%)',
        icon: <InstagramIcon size={20} />,
      };
    }
    if (key.includes('FACEBOOK')) {
      return {
        label: 'Facebook',
        metricLabel: 'Followers',
        headerBg: 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)',
        icon: <FacebookBrandIcon size={20} />,
      };
    }
    if (key.includes('LINKEDIN')) {
      return {
        label: 'LinkedIn',
        metricLabel: 'Followers',
        headerBg: 'linear-gradient(135deg, #EFF6FF 0%, #E0F2FE 100%)',
        icon: <LinkedInIcon size={20} />,
      };
    }
    return {
      label: 'X / Twitter',
      metricLabel: 'Followers',
      headerBg: 'linear-gradient(135deg, #F8FAFC 0%, #F1F5F9 100%)',
      icon: <XIcon size={20} />,
    };
  };

  const resolvedTotalReach = isSarah
    ? '615K+'
    : publicProfileData?.stats?.totalReach || '0';

  const initials = displayName
    .split(' ')
    .map((w: string) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'CR';
  const isBrandAuthenticated = isAuthenticated && (
    currentUser?.role === 'BRAND_ADMIN' ||
    currentUser?.role === 'BRAND_USER' ||
    currentUser?.role === 'BRAND'
  );

  const canonicalHandle = (
    publicProfileData?.username ||
    (isOwnerActual ? currentUser?.creatorProfile?.username : '') ||
    cleanUsername
  ).replace(/^@/, '');

  const handleCopyProfileLink = () => {
    if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && navigator.clipboard) {
      const shareUrl = `${window.location.origin}/creator/${encodeURIComponent(canonicalHandle)}`;
      void navigator.clipboard.writeText(shareUrl);
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSendInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryForm.brandName || !inquiryForm.contactEmail) return;
    setInquirySentSuccess(true);
    setTimeout(() => {
      setInquirySentSuccess(false);
      setShowInquiryModal(false);
      setInquiryForm({
        brandName: '',
        contactEmail: '',
        budget: '50000',
        deliverableType: 'Dedicated YouTube Review',
        campaignGoals: '',
      });
    }, 2000);
  };

  const portfolioProjects = isSarah ? [
    {
      id: 'proj-1',
      brand: 'Nike Lifestyle India',
      iconType: 'ACTIVITY',
      category: 'FITNESS',
      campaign: 'Air Zoom Running Series 2026',
      deliverable: '1x YouTube Dedicated Video + 2x IG Reels',
      reach: '142,500 Verified Views',
      engagement: '5.4% ER',
      payout: '₹65,000',
      status: 'Completed',
      thumbnail: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=700&auto=format&fit=crop&q=80',
      rating: '5.0',
      verifiedProof: 'Full Milestone Disbursed via TIA',
    },
    {
      id: 'proj-2',
      brand: 'Boat Lifestyle Audio',
      iconType: 'HEADPHONES',
      category: 'TECH',
      campaign: 'Airdopes Pro ANC Launch & Sound Test',
      deliverable: '3x Instagram Reels + Bio Link Placement',
      reach: '88,200 Verified Views',
      engagement: '4.9% ER',
      payout: '₹45,000',
      status: 'Completed',
      thumbnail: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700&auto=format&fit=crop&q=80',
      rating: '4.9',
      verifiedProof: 'Full Milestone Disbursed via TIA',
    },
    {
      id: 'proj-3',
      brand: 'OnePlus India',
      iconType: 'SMARTPHONE',
      category: 'TECH',
      campaign: 'Flagship 13 Pro Camera Benchmark Test',
      deliverable: '1x YouTube Dedicated Tech Review',
      reach: '96,400 Verified Views',
      engagement: '6.2% ER',
      payout: '₹75,000',
      status: 'Completed',
      thumbnail: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=700&auto=format&fit=crop&q=80',
      rating: '5.0',
      verifiedProof: 'Full Milestone Disbursed via TIA',
    },
    {
      id: 'proj-4',
      brand: 'Mamaearth Organics',
      iconType: 'LEAF',
      category: 'LIFESTYLE',
      campaign: 'Vitamin C Morning Routine & Skin Health',
      deliverable: '3x Instagram Story Trio + Direct Affiliate Link',
      reach: '32,400 Verified Views',
      engagement: '4.2% ER',
      payout: '₹18,000',
      status: 'Completed',
      thumbnail: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=700&auto=format&fit=crop&q=80',
      rating: '4.8',
      verifiedProof: 'Full Milestone Disbursed via TIA',
    },
    {
      id: 'proj-5',
      brand: 'Sony India Audio',
      iconType: 'SPEAKER',
      category: 'TECH',
      campaign: 'WH-1000XM5 Noise Cancellation Review',
      deliverable: '1x Long-Form Video + Community Post',
      reach: '118,000 Verified Views',
      engagement: '5.8% ER',
      payout: '₹80,000',
      status: 'Completed',
      thumbnail: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=700&auto=format&fit=crop&q=80',
      rating: '5.0',
      verifiedProof: 'Full Milestone Disbursed via TIA',
    },
    {
      id: 'proj-6',
      brand: 'Cult.fit Fitness',
      iconType: 'DUMBBELL',
      category: 'FITNESS',
      campaign: '30-Day Strength Transformation Series',
      deliverable: '4x IG Reels + Live Workout Session',
      reach: '94,600 Verified Views',
      engagement: '6.5% ER',
      payout: '₹55,000',
      status: 'Completed',
      thumbnail: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=700&auto=format&fit=crop&q=80',
      rating: '4.9',
      verifiedProof: 'Full Milestone Disbursed via TIA',
    },
  ] : [];

  const filteredProjects = selectedPortfolioCategory === 'ALL'
    ? portfolioProjects
    : portfolioProjects.filter((p) => p.category === selectedPortfolioCategory);

  const resolvedBioDisplay =
    resolvedBio ||
    (isSarah
      ? 'Creating deep-dive reviews, benchmark authenticity, and 550K+ community impact.'
      : isViewingAsOwner
        ? 'Add your creator bio so brands can match with you faster.'
        : 'Verified TIA creator.');

  const resolvedRateCardObj = (() => {
    const rc =
      (isOwnerActual && currentUser?.creatorProfile?.rateCard) ||
      publicProfileData?.rateCard ||
      null;
    if (!rc) return null;
    let deliverables: Record<string, any> = {};
    try {
      deliverables =
        typeof rc.deliverableRates === 'string'
          ? JSON.parse(rc.deliverableRates)
          : rc.deliverableRates || {};
    } catch { }
    return {
      startingPrice: typeof rc.startingPrice === 'number' ? Math.round(rc.startingPrice / 100) : null,
      deliverables,
    };
  })();

  const customRatePackages = (() => {
    if (isSarah || !resolvedRateCardObj?.deliverables) return [];
    const d = resolvedRateCardObj.deliverables;
    const defs = [
      { key: 'youtubeDedicated', title: 'YouTube Dedicated Review', platform: 'YouTube Long-Form', duration: '8-12 Min Video' },
      { key: 'youtubeIntegration', title: 'YouTube 60s Integration', platform: 'YouTube Mid-Roll', duration: '60-90 Seconds' },
      { key: 'instagramReel', title: 'Instagram Reel (60-90s)', platform: 'Instagram Reels', duration: '9:16 Vertical' },
      { key: 'instagramStory', title: 'Instagram Story Pack', platform: '3 Slides + Link', duration: '24h Story Spotlight' },
      { key: 'linkedinPost', title: 'LinkedIn Sponsored Post', platform: 'LinkedIn B2B', duration: 'Thought Leadership' },
      { key: 'twitterThread', title: 'X / Twitter Dedicated Thread', platform: 'X Thread', duration: 'Multi-Post Thread' },
    ];
    return defs
      .filter((item) => Number(d[item.key]) > 0)
      .map((item, idx) => ({
        id: `custom-${item.key}`,
        title: item.title,
        platform: item.platform,
        duration: item.duration,
        price: `₹${Number(d[item.key]).toLocaleString('en-IN')}`,
        deliveryTime: '3-5 Business Days',
        revisions: '1 Round Included',
        description: `Verified deliverable package backed by TIA Milestone Payment Protection.`,
        features: ['TIA Milestone Payment Protection', 'Verified Performance Reporting'],
        popular: idx === 0,
      }));
  })();

  const commercialPackages = isSarah ? [
    {
      id: 'pkg-1',
      title: 'Full Dedicated Video Review',
      platform: 'YouTube Long-Form',
      duration: '8-12 Minutes 4K',
      price: '₹45,000',
      deliveryTime: '5 Business Days',
      revisions: '2 Rounds Included',
      description: 'In-depth benchmark testing, cinematic product shots, high-retention storytelling, and permanent SEO indexing.',
      features: [
        'Cinematic 4K UHD Production',
        'Custom Benchmark Graph Integration',
        'Pinned Comment with Direct Attribution Link',
        'Full Commercial Licensing for 90 Days',
        '30-Day Exclusivity in Category',
      ],
      popular: true,
    },
    {
      id: 'pkg-2',
      title: 'Reel / Short + Story Blitz',
      platform: 'Instagram & Shorts',
      duration: '60-Sec High Paced',
      price: '₹25,000',
      deliveryTime: '3 Business Days',
      revisions: '1 Round Included',
      description: 'Fast-paced, hook-driven vertical video with viral audio pacing, tailored for rapid CTR and organic explore feed distribution.',
      features: [
        '9:16 Vertical Master Format',
        'Direct Link in Bio for 72 Hours',
        '2x Interactive Poll Stories included',
        'Paid Partnership Tag Support',
      ],
      popular: false,
    },
    {
      id: 'pkg-3',
      title: 'Integrated Video Segment',
      platform: 'YouTube Sponsor Slot',
      duration: '60-90 Seconds',
      price: '₹20,000',
      deliveryTime: '4 Business Days',
      revisions: '1 Round Included',
      description: 'High-converting organic product placement seamlessly woven into a trending organic benchmark topic.',
      features: [
        'Mid-Roll Organic Placement',
        'Verbal Call to Action & Promo Code',
        'Description Link Box Placement',
      ],
      popular: false,
    },
    {
      id: 'pkg-4',
      title: 'Cross-Platform Omni Launch',
      platform: 'YouTube + IG + X + LinkedIn',
      duration: 'Multi-Asset Campaign',
      price: '₹80,000',
      deliveryTime: '7 Business Days',
      revisions: '3 Rounds Included',
      description: 'Complete 360-degree product launch package across all 4 verified channels for maximum market saturation.',
      features: [
        '1x Dedicated YouTube Review',
        '1x Instagram Reel + 3x Stories',
        '1x Viral X (Twitter) Breakdown Thread',
        '1x LinkedIn Executive Deep-Dive Article',
        'Full Analytics Post-Mortem Report',
      ],
      popular: false,
    },
  ] : customRatePackages;

  if (isLoadingProfile && !publicProfileData && !isOwnerActual) {
    return <Preloader fullScreen label="Loading creator profile..." />;
  }

  if (profileNotFound && !isSarah && !isOwnerActual) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background:
            'radial-gradient(ellipse 90% 420px at 50% -60px, rgba(191, 219, 254, 0.55) 0%, #F8FAFC 68%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            maxWidth: '420px',
            width: '100%',
            backgroundColor: '#FFFFFF',
            borderRadius: '24px',
            border: '1px solid #E2E8F0',
            boxShadow: '0 10px 30px rgba(15, 23, 42, 0.05)',
            padding: '32px 24px',
          }}
        >
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#0F172A' }}>
            Creator Profile Not Found
          </div>
          <p style={{ fontSize: '13.5px', color: '#64748B', margin: '8px 0 20px 0', lineHeight: 1.5 }}>
            No public creator profile exists for @{cleanUsername}.
          </p>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '9px 20px',
              borderRadius: '9999px',
              backgroundColor: '#0052FF',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Go to Homepage
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        background:
          'radial-gradient(ellipse 90% 420px at 50% -60px, rgba(191, 219, 254, 0.55) 0%, #F8FAFC 68%)',
        minHeight: '100vh',
        paddingBottom: '88px',
      }}
    >

      {/* Design System Scoped CSS */}
      <style dangerouslySetInnerHTML={{
        __html: `
        .profile-container {
          max-width: 1080px;
          margin: 0 auto;
          padding: 0 20px;
        }
        .profile-tabs-pillbar {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px;
          background-color: rgba(241, 245, 249, 0.9);
          border: 1px solid #E2E8F0;
          border-radius: 9999px;
          max-width: 100%;
        }
        .profile-tab-pill-btn {
          padding: 8px 18px;
          font-size: 13px;
        }
        .profile-tab-label-mobile {
          display: none;
        }
        .profile-tab-label-desktop {
          display: inline;
        }
        .profile-hero-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 24px;
          flex-wrap: wrap;
        }
        .profile-hero-identity {
          display: flex;
          align-items: flex-start;
          gap: 20px;
          flex: 1;
          min-width: 280px;
        }
        .profile-hero-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .profile-socials-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(215px, 1fr));
          gap: 14px;
        }
        .profile-reel-strip {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
        }
        @media (max-width: 768px) {
          .profile-container {
            padding: 0 14px;
          }
          .profile-tabs-pillbar {
            display: grid !important;
            grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
            width: 100% !important;
            gap: 2px !important;
            padding: 4px !important;
            box-sizing: border-box !important;
          }
          .profile-tab-pill-btn {
            width: 100% !important;
            padding: 7px 4px !important;
            font-size: 11.5px !important;
            justify-content: center !important;
          }
          .profile-tab-label-desktop {
            display: none !important;
          }
          .profile-tab-label-mobile {
            display: inline !important;
          }
          .header-desktop-meta {
            display: none !important;
          }
          .profile-hero-card {
            padding: 22px 18px !important;
            border-radius: 20px !important;
          }
          .profile-hero-top {
            flex-direction: column !important;
            align-items: center !important;
            text-align: center !important;
            gap: 16px !important;
          }
          .profile-hero-identity {
            flex-direction: column !important;
            align-items: center !important;
            text-align: center !important;
            width: 100% !important;
            gap: 14px !important;
            min-width: 0 !important;
          }
          .profile-hero-meta {
            width: 100% !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
          }
          .profile-hero-name-row,
          .profile-hero-sub-row,
          .profile-hero-stats-row,
          .profile-hero-tags-row,
          .profile-hero-bio-row {
            justify-content: center !important;
            text-align: center !important;
          }
          .profile-avatar-circle {
            width: 82px !important;
            height: 82px !important;
          }
          .profile-hero-actions {
            width: 100% !important;
            justify-content: center !important;
          }
          .profile-socials-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 10px !important;
          }
          .profile-reel-strip {
            gap: 6px !important;
          }
        }
        @media (max-width: 480px) {
          .header-btn-label {
            display: none !important;
          }
          .header-action-btn {
            padding: 7px 10px !important;
          }
        }
      `}} />

      {/* ==================================================================== */}
      {/* HEADER NAVIGATION BAR (SLIM FROSTED GLASS, ZERO CLIPPING)            */}
      {/* ==================================================================== */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          backgroundColor: 'rgba(255, 255, 255, 0.82)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(226, 232, 240, 0.75)',
        }}
      >
        <div
          className="profile-container"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            height: '58px',
          }}
        >
          {/* Left Brand Mark + Desktop Single-Line Handle Pill */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <Link
              href={isOwnerActual ? '/creator' : '/'}
              style={{
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <img
                src="/logo-cropped.png"
                alt="The Influencer's Agency"
                style={{
                  height: '28px',
                  width: 'auto',
                  maxWidth: '148px',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            </Link>

            <div
              className="header-desktop-meta"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                paddingLeft: '12px',
                borderLeft: '1px solid #E2E8F0',
                fontSize: '13px',
                whiteSpace: 'nowrap',
              }}
            >
              <span style={{ fontWeight: 600, color: '#0F172A' }}>{displayName}</span>
              <span style={{ color: '#64748B', fontWeight: 500 }}>{handleTag}</span>
              <BlueCheckBadge size={14} title="Verified TIA Creator" />
            </div>
          </div>

          {/* Right Slim Pill Actions (No Mobile Wrapping / Clipping) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {isOwnerActual ? (
              <>
                <button
                  type="button"
                  onClick={handleCopyProfileLink}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 13px',
                    backgroundColor: copiedLink ? '#ECFDF5' : '#FFFFFF',
                    border: copiedLink ? '1px solid #10B981' : '1px solid #E2E8F0',
                    borderRadius: '9999px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: copiedLink ? '#059669' : '#334155',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {copiedLink ? <Check size={13} /> : <Share2 size={13} />}
                  <span>{copiedLink ? 'Copied' : 'Share'}</span>
                </button>

                <Link
                  href="/creator"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 14px',
                    backgroundColor: '#0052FF',
                    borderRadius: '9999px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: '#FFFFFF',
                    textDecoration: 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span>Dashboard</span>
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsBookmarked(!isBookmarked)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '7px 13px',
                    backgroundColor: isBookmarked ? '#FEF3C7' : '#FFFFFF',
                    border: isBookmarked ? '1px solid #F59E0B' : '1px solid #E2E8F0',
                    borderRadius: '9999px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: isBookmarked ? '#B45309' : '#334155',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <StarIcon size={13} color={isBookmarked ? '#F59E0B' : '#64748B'} filled={isBookmarked} />
                  <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPackageForInquiry('Custom Brand Campaign');
                    setShowInquiryModal(true);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 15px',
                    backgroundColor: '#0052FF',
                    border: 'none',
                    borderRadius: '9999px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: '#FFFFFF',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span>Book Creator</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Profile Canvas */}
      <main className="profile-container" style={{ marginTop: '22px', display: 'flex', flexDirection: 'column', gap: '20px' }}>

        {/* ==================================================================== */}
        {/* 1. CLEAN HORIZONTAL HERO CARD (INSPIRED BY DESKTOP & MOBILE REFS)    */}
        {/* ==================================================================== */}
        <section
          className="profile-hero-card"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderRadius: '24px',
            border: '1px solid rgba(226, 232, 240, 0.9)',
            boxShadow: '0 8px 32px rgba(15, 23, 42, 0.04)',
            padding: '26px 28px',
          }}
        >
          <div className="profile-hero-top">
            {/* Left + Middle Identity */}
            <div className="profile-hero-identity">
              {/* Circular Avatar + Optional Edit Trigger */}
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <div
                  className="profile-avatar-circle"
                  onClick={() => isViewingAsOwner && openQuickEditModal()}
                  style={{
                    width: '86px',
                    height: '86px',
                    borderRadius: '50%',
                    background: ownerAvatarSrc ? 'transparent' : '#0052FF',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: isViewingAsOwner ? 'pointer' : 'default',
                  }}
                  title={isViewingAsOwner ? 'Edit Profile' : displayName}
                >
                  {ownerAvatarSrc ? (
                    <img
                      src={ownerAvatarSrc}
                      alt={displayName}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <span style={{ fontSize: '28px', fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.02em' }}>
                      {initials}
                    </span>
                  )}
                </div>

                {isViewingAsOwner && (
                  <button
                    type="button"
                    onClick={openQuickEditModal}
                    aria-label="Edit creator profile"
                    style={{
                      position: 'absolute',
                      bottom: '-2px',
                      right: '-2px',
                      width: '26px',
                      height: '26px',
                      borderRadius: '50%',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 2px 8px rgba(15, 23, 42, 0.1)',
                      color: '#0F172A',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Pencil size={12} strokeWidth={2.2} />
                  </button>
                )}
              </div>

              {/* Name, Handle, Inline Metrics, Badges & Bio */}
              <div className="profile-hero-meta" style={{ minWidth: 0, flex: 1 }}>
                <div className="profile-hero-name-row" style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                  <h1 style={{ fontSize: '23px', fontWeight: 700, color: '#0F172A', margin: 0, letterSpacing: '-0.025em', lineHeight: 1.15 }}>
                    {displayName}
                  </h1>
                  <BlueCheckBadge size={17} title="Verified TIA Creator" />
                </div>

                <div className="profile-hero-sub-row" style={{ fontSize: '13px', color: '#64748B', fontWeight: 500, marginTop: '3px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span>{handleTag}</span>
                  <span>·</span>
                  <span>{resolvedLocation || 'India'}</span>
                </div>

                {/* Inline Stats Strip (Followers / Trust / Channels) */}
                <div className="profile-hero-stats-row" style={{ display: 'flex', alignItems: 'center', gap: '22px', marginTop: '14px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: '17px', fontWeight: 700, color: '#0F172A', fontVariantNumeric: 'tabular-nums', lineHeight: 1.15 }}>
                      {resolvedTotalReach}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <span>Verified Reach</span>
                      <InfoHint
                        title="Verified Reach"
                        description="Total audience summed directly from OAuth-linked social channels (YouTube, Instagram, and Facebook). Updates automatically as channels sync."
                        size={12}
                      />
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '17px', fontWeight: 700, color: '#0F172A', fontVariantNumeric: 'tabular-nums', lineHeight: 1.15 }}>
                      {resolvedTrustMetric}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <span>BotShield Trust</span>
                      <InfoHint
                        title="BotShield™ Trust Score"
                        description="Measures authentic human audience quality by analyzing OAuth engagement patterns and filtering out suspicious or bot-driven traffic."
                        size={12}
                      />
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '17px', fontWeight: 700, color: '#0F172A', fontVariantNumeric: 'tabular-nums', lineHeight: 1.15 }}>
                      {resolvedChannelCount}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 500 }}>Channels</div>
                  </div>
                </div>

                {/* Niche Pills */}
                <div className="profile-hero-tags-row" style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '14px', flexWrap: 'wrap' }}>
                  {(resolvedCategories.length > 0 ? resolvedCategories : ['Creator']).slice(0, 5).map((tag) => (
                    <span
                      key={tag}
                      style={{
                        padding: '4px 11px',
                        borderRadius: '9999px',
                        backgroundColor: '#F1F5F9',
                        color: '#334155',
                        fontSize: '11.5px',
                        fontWeight: 600,
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Bio Line */}
                <div className="profile-hero-bio-row" style={{ marginTop: '12px', display: 'flex', alignItems: 'flex-start', gap: '8px', maxWidth: '620px' }}>
                  <p style={{ margin: 0, fontSize: '13.5px', color: '#475569', lineHeight: 1.55 }}>
                    {resolvedBioDisplay}
                  </p>
                  {isViewingAsOwner && (
                    <button
                      type="button"
                      onClick={openQuickEditModal}
                      aria-label="Edit bio"
                      style={{
                        padding: '4px',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: 'transparent',
                        color: '#64748B',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right-Aligned Action Stack */}
            <div className="profile-hero-actions">
              {isOwnerActual && (
                <button
                  type="button"
                  onClick={() => setViewMode(viewMode === 'OWNER' ? 'PUBLIC' : 'OWNER')}
                  style={{
                    padding: '9px 15px',
                    borderRadius: '9999px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: viewMode === 'PUBLIC' ? '#EFF6FF' : '#FFFFFF',
                    color: viewMode === 'PUBLIC' ? '#0052FF' : '#0F172A',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Eye size={14} />
                  <span>{viewMode === 'OWNER' ? 'See public view' : 'Owner view'}</span>
                </button>
              )}

              {!isViewingAsOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPackageForInquiry('Custom Brand Campaign');
                    setShowInquiryModal(true);
                  }}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '9999px',
                    border: 'none',
                    backgroundColor: '#0052FF',
                    color: '#FFFFFF',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Book Collaboration
                </button>
              )}
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 2. PILL NAVIGATION TABS (OVERVIEW | ABOUT | PORTFOLIO | RATES | TRUST)*/}
        {/* ==================================================================== */}
        <div>
          <div className="profile-tabs-pillbar">
            {[
              { id: 'OVERVIEW', label: 'Overview', shortLabel: 'Overview' },
              { id: 'ABOUT', label: 'About', shortLabel: 'About' },
              { id: 'PORTFOLIO', label: isSarah ? 'Portfolio (6)' : 'Portfolio', shortLabel: 'Work' },
              { id: 'RATES', label: 'Rate cards', shortLabel: 'Rates' },
              { id: 'CREDIBILITY', label: 'Trust & SLA', shortLabel: 'Trust' },
            ].map((tab) => {
              const isActive = activeProfileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveProfileTab(tab.id as any)}
                  className="profile-tab-pill-btn"
                  style={{
                    borderRadius: '9999px',
                    border: 'none',
                    backgroundColor: isActive ? '#0052FF' : 'transparent',
                    color: isActive ? '#FFFFFF' : '#64748B',
                    fontWeight: isActive ? 700 : 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.16s ease',
                    boxShadow: isActive ? '0 2px 10px rgba(0, 82, 255, 0.22)' : 'none',
                  }}
                >
                  <span className="profile-tab-label-desktop">{tab.label}</span>
                  <span className="profile-tab-label-mobile">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ==================================================================== */}
        {/* 3. OVERVIEW TAB (SOCIAL CARDS GRID + CREATOR CENTER + REELS STRIP)   */}
        {/* ==================================================================== */}
        {activeProfileTab === 'OVERVIEW' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* A. Socials Platform Cards (Inspired by Desktop Reference) */}
            <section
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '22px',
                border: '1px solid #F1F5F9',
                boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
                padding: '20px 22px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0F172A' }}>
                  Socials
                </h2>
                {isViewingAsOwner && (
                  <Link
                    href="/creator?tab=social-media"
                    aria-label="Connect social account"
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#F8FAFC',
                      color: '#0F172A',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textDecoration: 'none',
                    }}
                  >
                    <Plus size={15} />
                  </Link>
                )}
              </div>

              {isSarah || realSocials.length > 0 ? (
                <div className="profile-socials-grid">
                  {(isSarah
                    ? [
                      { platform: 'YOUTUBE', handle: handleTag, followers: '185K', engagementRate: '5.8%' },
                      { platform: 'INSTAGRAM', handle: handleTag, followers: '320K', engagementRate: '4.2%' },
                      { platform: 'X_TWITTER', handle: handleTag, followers: '45K', engagementRate: '6.1%' },
                      { platform: 'LINKEDIN', handle: handleTag, followers: '65K', engagementRate: '7.4%' },
                    ]
                    : realSocials
                  ).map((sa, idx) => {
                    const cfg = getSocialCardConfig(sa.platform);
                    return (
                      <div
                        key={`${sa.platform}-${idx}`}
                        style={{
                          borderRadius: '16px',
                          border: '1px solid #E2E8F0',
                          backgroundColor: '#FFFFFF',
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                        }}
                      >
                        <div
                          style={{
                            background: cfg.headerBg,
                            padding: '11px 13px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                            {cfg.icon}
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: '12.5px',
                                  fontWeight: 600,
                                  color: '#0F172A',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {sa.handle || handleTag}
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{cfg.label}</div>
                            </div>
                          </div>
                          <ArrowUpRight size={14} color="#64748B" />
                        </div>

                        <div style={{ padding: '14px 13px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px' }}>
                          <div>
                            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 500 }}>{cfg.metricLabel}</div>
                            <div style={{ fontSize: '26px', fontWeight: 700, color: '#0F172A', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', lineHeight: 1.1, marginTop: '2px' }}>
                              {sa.followers || '0'}
                            </div>
                          </div>
                          {sa.engagementRate && (
                            <span style={{ fontSize: '11px', fontWeight: 700, color: '#0052FF', backgroundColor: '#EFF6FF', padding: '2px 7px', borderRadius: '999px' }}>
                              {sa.engagementRate} ER
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ padding: '24px 16px', borderRadius: '14px', border: '1px dashed #CBD5E1', textAlign: 'center', backgroundColor: '#F8FAFF' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0F172A' }}>No Social Accounts Linked Yet</div>
                  <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px' }}>
                    {isViewingAsOwner
                      ? 'Connect YouTube, Instagram, or Facebook to showcase live audience metrics.'
                      : 'Verified social channel stats will appear once connected.'}
                  </div>
                  {isViewingAsOwner && (
                    <Link
                      href="/creator?tab=social-media"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        marginTop: '12px',
                        padding: '8px 16px',
                        borderRadius: '9999px',
                        backgroundColor: '#0052FF',
                        color: '#FFFFFF',
                        fontSize: '12px',
                        fontWeight: 600,
                        textDecoration: 'none',
                      }}
                    >
                      <Plus size={13} />
                      <span>Connect Socials</span>
                    </Link>
                  )}
                </div>
              )}
            </section>

            {/* B. Creator Center Bento + Featured Visual Strip (Inspired by Mobile Reference) */}
            <section
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '22px',
                border: '1px solid #F1F5F9',
                boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
                padding: '20px 22px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0F172A' }}>
                  Creator Center
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveProfileTab('CREDIBILITY')}
                  style={{
                    border: 'none',
                    backgroundColor: 'transparent',
                    color: '#64748B',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    cursor: 'pointer',
                  }}
                >
                  <span>Full Trust</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              {/* 3-Column Bento Metrics */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                <div style={{ backgroundColor: '#F8FAFF', borderRadius: '14px', padding: '14px 12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#0F172A', fontVariantNumeric: 'tabular-nums' }}>
                    {resolvedTotalReach}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '3px' }}>Verified Reach</div>
                </div>
                <div style={{ backgroundColor: '#F8FAFF', borderRadius: '14px', padding: '14px 12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#0052FF', fontVariantNumeric: 'tabular-nums' }}>
                    {resolvedTrustMetric}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '3px' }}>BotShield Trust</div>
                </div>
                <div style={{ backgroundColor: '#F8FAFF', borderRadius: '14px', padding: '14px 12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#0F172A', fontVariantNumeric: 'tabular-nums' }}>
                    {resolvedRateCardObj?.startingPrice
                      ? `₹${(resolvedRateCardObj.startingPrice / 1000).toFixed(0)}K`
                      : isSarah
                        ? '₹20K'
                        : `${resolvedChannelCount}`}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '3px' }}>
                    {resolvedRateCardObj?.startingPrice || isSarah ? 'Min Budget' : 'Linked Apps'}
                  </div>
                </div>
              </div>

              {/* Clean Quick Info + Actions */}
              {isViewingAsOwner && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={openQuickEditModal}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '12px 14px',
                      borderRadius: '14px',
                      border: '1px solid #F1F5F9',
                      backgroundColor: '#F8FAFC',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ width: '32px', height: '32px', borderRadius: '9px', backgroundColor: '#EFF6FF', color: '#0052FF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Pencil size={15} />
                    </div>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>Quick Edit Info</div>
                      <div style={{ fontSize: '11.5px', color: '#64748B' }}>Update name, bio &amp; phone</div>
                    </div>
                  </button>

                  <Link
                    href="/creator?tab=social-media"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '12px 14px',
                      borderRadius: '14px',
                      border: '1px solid #F1F5F9',
                      backgroundColor: '#F8FAFC',
                      textAlign: 'left',
                      textDecoration: 'none',
                    }}
                  >
                    <div style={{ width: '32px', height: '32px', borderRadius: '9px', backgroundColor: '#EFF6FF', color: '#0052FF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Globe size={15} />
                    </div>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>Manage Channels</div>
                      <div style={{ fontSize: '11.5px', color: '#64748B' }}>Sync live reach &amp; metrics</div>
                    </div>
                  </Link>
                </div>
              )}

              {/* Featured Deliverables / Portfolio Media Strip */}
              {portfolioProjects.length > 0 && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>Featured Deliverables</span>
                    <button
                      type="button"
                      onClick={() => setActiveProfileTab('PORTFOLIO')}
                      style={{ border: 'none', backgroundColor: 'transparent', color: '#0052FF', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                    >
                      View all
                    </button>
                  </div>
                  <div className="profile-reel-strip">
                    {portfolioProjects.slice(0, 4).map((proj, idx) => (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => setActiveProfileTab('PORTFOLIO')}
                        style={{
                          position: 'relative',
                          aspectRatio: '3 / 4',
                          borderRadius: '14px',
                          overflow: 'hidden',
                          border: 'none',
                          padding: 0,
                          backgroundImage: `url(${proj.thumbnail})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            background: idx === 3 && portfolioProjects.length > 4
                              ? 'rgba(15, 23, 42, 0.55)'
                              : 'linear-gradient(180deg, transparent 55%, rgba(15, 23, 42, 0.72) 100%)',
                            display: 'flex',
                            alignItems: idx === 3 && portfolioProjects.length > 4 ? 'center' : 'flex-end',
                            justifyContent: idx === 3 && portfolioProjects.length > 4 ? 'center' : 'flex-start',
                            padding: '8px',
                          }}
                        >
                          {idx === 3 && portfolioProjects.length > 4 ? (
                            <span style={{ color: '#FFFFFF', fontSize: '16px', fontWeight: 700 }}>
                              +{portfolioProjects.length - 3}
                            </span>
                          ) : (
                            <span style={{ color: '#FFFFFF', fontSize: '11px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <Eye size={11} />
                              <span>{proj.reach.split(' ')[0]}</span>
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================================================================== */}
        {/* 4. ABOUT TAB (CLEAN WHITE GROUPED PROFILE DETAILS)                   */}
        {/* ==================================================================== */}
        {activeProfileTab === 'ABOUT' && (
          <section
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '22px',
              border: '1px solid #F1F5F9',
              boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 20px', borderBottom: '1px solid #F1F5F9' }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0F172A' }}>
                Detailed Information
              </h2>
              {isViewingAsOwner && (
                <button
                  type="button"
                  onClick={openQuickEditModal}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '9999px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    color: '#0052FF',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                  }}
                >
                  <Pencil size={12} />
                  <span>Edit</span>
                </button>
              )}
            </div>

            <div>
              {[
                { key: 'name', label: 'Full Name', value: displayName, icon: <User size={15} color="#0052FF" />, editable: isViewingAsOwner },
                { key: 'handle', label: 'Creator Handle', value: handleTag, icon: <AtSign size={15} color="#0052FF" />, copyable: true },
                ...(isViewingAsOwner
                  ? [
                    { key: 'phone', label: 'Phone Number', value: resolvedPhone || 'Add phone number', icon: <Phone size={15} color="#0052FF" />, editable: true },
                    { key: 'email', label: 'Email', value: resolvedEmail || 'Verified via TIA', icon: <Mail size={15} color="#0052FF" />, editable: false },
                  ]
                  : []),
                {
                  key: 'location',
                  label: 'Location & Languages',
                  value: [resolvedLocation || 'India', resolvedLanguages.join(', ')].filter(Boolean).join(' · '),
                  icon: <MapPin size={15} color="#0052FF" />,
                  editable: isViewingAsOwner,
                },
                { key: 'bio', label: 'Creator Bio', value: resolvedBioDisplay, icon: <FileText size={15} color="#0052FF" />, editable: isViewingAsOwner },
              ].map((row, idx, arr) => (
                <div
                  key={row.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '14px 20px',
                    borderBottom: idx < arr.length - 1 ? '1px solid #F1F5F9' : 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '10px',
                        backgroundColor: '#EFF6FF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {row.icon}
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: '11.5px', fontWeight: 500, color: '#64748B' }}>{row.label}</div>
                      <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#0F172A', marginTop: '2px', wordBreak: 'break-word' }}>
                        {row.value}
                      </div>
                    </div>
                  </div>
                  {row.editable && (
                    <button
                      type="button"
                      onClick={openQuickEditModal}
                      aria-label={`Edit ${row.label}`}
                      style={{ border: 'none', backgroundColor: 'transparent', color: '#64748B', cursor: 'pointer', padding: '6px' }}
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                  {row.copyable && (
                    <button
                      type="button"
                      onClick={handleCopyProfileLink}
                      aria-label="Copy profile link"
                      style={{ border: 'none', backgroundColor: 'transparent', color: copiedLink ? '#059669' : '#64748B', cursor: 'pointer', padding: '6px' }}
                    >
                      {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ==================================================================== */}
        {/* 3. SUB-TAB 1: PORTFOLIO & PAST COLLABORATIONS                        */}
        {/* ==================================================================== */}
        {activeProfileTab === 'PORTFOLIO' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Category Filter Pills */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {['ALL', 'TECH', 'FITNESS', 'LIFESTYLE'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedPortfolioCategory(cat)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '20px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: selectedPortfolioCategory === cat ? '1px solid #0052FF' : '1px solid #E2E8F0',
                      backgroundColor: selectedPortfolioCategory === cat ? '#0052FF' : '#FFFFFF',
                      color: selectedPortfolioCategory === cat ? '#FFFFFF' : '#475569',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {cat === 'ALL' ? 'All Deliverables' : cat}
                  </button>
                ))}
              </div>

              {isViewingAsOwner && (
                <Link
                  href="/creator?tab=portfolio"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    color: '#0052FF',
                    textDecoration: 'none',
                    padding: '6px 12px',
                    backgroundColor: '#EFF6FF',
                    borderRadius: '8px',
                  }}
                >
                  <span>+ Add Past Collaboration</span>
                </Link>
              )}
            </div>

            {/* Grid of Verified Project Cards */}
            {filteredProjects.length === 0 ? (
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1px dashed #CBD5E1',
                  padding: '48px 24px',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    backgroundColor: '#EFF6FF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 12px auto',
                    color: '#0052FF',
                  }}
                >
                  <BriefcaseIcon size={24} color="#0052FF" />
                </div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginBottom: '4px' }}>
                  No Past Collaborations Published Yet
                </div>
                <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '420px', margin: '0 auto 16px auto', lineHeight: 1.5 }}>
                  {isViewingAsOwner
                    ? 'Apply to campaigns in the marketplace to complete brand deals and showcase verified deliverables on your public portfolio.'
                    : 'This creator has not published any verified brand collaborations yet.'}
                </div>
                {isViewingAsOwner && (
                  <Link
                    href="/creator?tab=marketplace"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 18px',
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    <span>Explore Marketplace Briefs</span>
                    <span>→</span>
                  </Link>
                )}
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
                  gap: '20px',
                }}
              >
                {filteredProjects.map((project) => (
                  <div
                    key={project.id}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '16px',
                      border: '1px solid #E2E8F0',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      transition: 'all 0.2s ease',
                      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
                    }}
                  >
                    {/* Thumbnail Banner */}
                    <div
                      style={{
                        height: '160px',
                        width: '100%',
                        backgroundImage: `url(${project.thumbnail})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        position: 'relative',
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          top: '12px',
                          left: '12px',
                          backgroundColor: 'rgba(15, 23, 42, 0.85)',
                          backdropFilter: 'blur(8px)',
                          color: '#FFFFFF',
                          fontSize: '11px',
                          fontWeight: 800,
                          padding: '4px 8px',
                          borderRadius: '6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        <ShieldCheckIcon size={13} color="#10B981" />
                        <span>{project.verifiedProof}</span>
                      </div>

                      <div
                        style={{
                          position: 'absolute',
                          bottom: '12px',
                          right: '12px',
                          backgroundColor: '#FFFFFF',
                          color: '#0F172A',
                          fontSize: '11px',
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        <StarIcon size={12} color="#F59E0B" />
                        <span>{project.rating}</span>
                      </div>
                    </div>

                    {/* Content Body */}
                    <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', flex: 1, gap: '12px' }}>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#0052FF', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          {project.brand}
                        </div>
                        <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', margin: '4px 0 0 0', lineHeight: 1.3 }}>
                          {project.campaign}
                        </h3>
                      </div>

                      <div style={{ fontSize: '12.5px', color: '#475569', backgroundColor: '#F8FAFC', padding: '8px 10px', borderRadius: '8px' }}>
                        <span style={{ fontWeight: 700, color: '#334155' }}>Deliverable:</span> {project.deliverable}
                      </div>

                      {/* Stats Metric Strip */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', paddingTop: '8px', borderTop: '1px solid #F1F5F9' }}>
                        <div>
                          <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>Total Verified Reach</div>
                          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>{project.reach}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>Engagement Rate</div>
                          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#059669', marginTop: '2px' }}>{project.engagement}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* 4. SUB-TAB 2: BOTSHIELD & TRUST CREDIBILITY MATRIX                    */}
        {/* ==================================================================== */}
        {activeProfileTab === 'CREDIBILITY' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Top Score Summary Banner */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '16px',
                border: '1px solid #E2E8F0',
                padding: '28px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '24px',
                alignItems: 'center',
              }}
            >
              <div>
                <span style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span>TIA BotShield™ Score</span>
                  <InfoHint
                    title="TIA BotShield™ Score"
                    description="Audits follower and engagement signals from connected channels to verify real human reach before brands book campaigns."
                    size={13}
                  />
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px' }}>
                  <span style={{ fontSize: '36px', fontWeight: 900, color: isSarah || publicProfileData?.rating?.botShieldScore ? '#059669' : '#64748B', letterSpacing: '-0.02em', lineHeight: 1 }}>
                    {isSarah
                      ? '98.4%'
                      : publicProfileData?.rating?.botShieldScore
                        ? `${publicProfileData.rating.botShieldScore}%`
                        : '—'}
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: isSarah || publicProfileData?.rating?.botShieldScore ? '#059669' : '#64748B' }}>
                    {isSarah || publicProfileData?.rating?.botShieldScore ? 'Authentic Human Traffic' : 'Pending Channel Link'}
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '6px' }}>
                  {isSarah || realSocials.length > 0
                    ? 'Audited weekly using multi-platform algorithmic verification.'
                    : 'Connect social channels to run audience authenticity verification.'}
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span>Milestone Payment SLA</span>
                  <InfoHint
                    title="Milestone Payment SLA"
                    description="Tracks on-time delivery and dispute-free approval across payment-protected campaign milestones."
                    size={13}
                  />
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px' }}>
                  <span style={{ fontSize: '36px', fontWeight: 900, color: isSarah || publicProfileData?.stats?.completedCampaigns ? '#0052FF' : '#64748B', letterSpacing: '-0.02em', lineHeight: 1 }}>
                    {isSarah
                      ? '100%'
                      : publicProfileData?.stats?.completedCampaigns
                        ? '100%'
                        : '—'}
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: isSarah || publicProfileData?.stats?.completedCampaigns ? '#0052FF' : '#64748B' }}>
                    {isSarah || publicProfileData?.stats?.completedCampaigns ? 'On-Time Completion' : 'No Deals Completed Yet'}
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '6px' }}>
                  {isSarah
                    ? '48 out of 48 brand deliverables approved without dispute.'
                    : 'Verified SLA score updates as milestone deliverables are approved.'}
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Repeat Sponsor Rate
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px' }}>
                  <span style={{ fontSize: '36px', fontWeight: 900, color: isSarah ? '#0F172A' : '#64748B', letterSpacing: '-0.02em', lineHeight: 1 }}>
                    {isSarah ? '94%' : publicProfileData?.stats?.repeatBrandRate || '—'}
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
                    {isSarah ? 'Multi-Campaign Renewals' : 'Pending Brand History'}
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '6px' }}>
                  {isSarah
                    ? 'Brands consistently re-book within 90 days.'
                    : 'Tracked automatically from repeat brand collaborations.'}
                </div>
              </div>
            </div>

            {/* Factual Account & Workflow Summary Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
              <div style={{ backgroundColor: '#FFFFFF', padding: '20px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                  <ShieldCheckIcon size={18} color="#0052FF" />
                  <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: '#0F172A' }}>
                    Synced Channel Metrics
                  </h4>
                </div>
                <p style={{ margin: 0, fontSize: '13px', color: '#64748B', lineHeight: 1.55 }}>
                  {isSarah || realSocials.length > 0
                    ? `${resolvedChannelCount} social channel${resolvedChannelCount === 1 ? '' : 's'} connected to display live audience size and engagement metrics.`
                    : 'No social channels connected yet. Metrics update automatically once a creator links YouTube, Instagram, Facebook, or X.'}
                </p>
              </div>

              <div style={{ backgroundColor: '#FFFFFF', padding: '20px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                  <Briefcase size={17} color="#0052FF" />
                  <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: '#0F172A' }}>
                    Milestone Workflow
                  </h4>
                </div>
                <p style={{ margin: 0, fontSize: '13px', color: '#64748B', lineHeight: 1.55 }}>
                  Campaign briefs, deliverables, and Razorpay milestone payouts are managed inside the TIA collaboration workspace upon brand approval.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* 5. SUB-TAB 3: COMMERCIAL RATES & PACKAGES                            */}
        {/* ==================================================================== */}
        {activeProfileTab === 'RATES' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0F172A', display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  <span>Standard Commercial Packages</span>
                  <InfoHint
                    title="Commercial Packages & Payment Protection"
                    description="Pre-set deliverable packages shown to brands. Bookings reserve funds upfront via authorized payment gateway protection and settle to your linked bank upon approval (less 5% TIA fee & 1% TDS under Sec 194J)."
                    size={14}
                  />
                </h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748B' }}>
                  Transparent rates backed by verified milestone protection and guaranteed SLA turnaround.
                </p>
              </div>

              {isViewingAsOwner && (
                <Link
                  href="/creator?tab=rate-card"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    color: '#0052FF',
                    textDecoration: 'none',
                    padding: '6px 12px',
                    backgroundColor: '#EFF6FF',
                    borderRadius: '8px',
                  }}
                >
                  <span>Manage Commercial Rates</span>
                </Link>
              )}
            </div>

            {commercialPackages.length === 0 ? (
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1px dashed #CBD5E1',
                  padding: '48px 24px',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    backgroundColor: '#EFF6FF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 12px auto',
                    color: '#0052FF',
                  }}
                >
                  <BriefcaseIcon size={24} color="#0052FF" />
                </div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginBottom: '4px' }}>
                  No Commercial Packages Published Yet
                </div>
                <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '420px', margin: '0 auto 16px auto', lineHeight: 1.5 }}>
                  {isViewingAsOwner
                    ? 'Configure your rate card in Settings to showcase standardized deliverables to prospective brands.'
                    : 'This creator has not published standard commercial packages yet.'}
                </div>
                {isViewingAsOwner && (
                  <Link
                    href="/creator?tab=settings"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 18px',
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    <span>Configure Commercial Rates</span>
                    <span>→</span>
                  </Link>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '20px' }}>
                {commercialPackages.map((pkg) => (
                  <div
                    key={pkg.id}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '16px',
                      border: pkg.popular ? '2px solid #0052FF' : '1px solid #E2E8F0',
                      padding: '24px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      position: 'relative',
                      boxShadow: pkg.popular ? '0 8px 24px rgba(0, 82, 255, 0.08)' : '0 1px 3px rgba(0, 0, 0, 0.02)',
                    }}
                  >
                    {pkg.popular && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '-11px',
                          left: '20px',
                          backgroundColor: '#0052FF',
                          color: '#FFFFFF',
                          fontSize: '10.5px',
                          fontWeight: 800,
                          padding: '2px 10px',
                          borderRadius: '20px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                        }}
                      >
                        Most Booked
                      </div>
                    )}

                    <div>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748B' }}>{pkg.platform}</div>
                      <h4 style={{ margin: '4px 0 0 0', fontSize: '16px', fontWeight: 800, color: '#0F172A' }}>
                        {pkg.title}
                      </h4>
                      <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>{pkg.duration}</div>

                      <div style={{ margin: '16px 0', display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                        <span style={{ fontSize: '26px', fontWeight: 900, color: '#0F172A' }}>{pkg.price}</span>
                        <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 600 }}>+ GST</span>
                      </div>

                      <p style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.5, margin: 0 }}>
                        {pkg.description}
                      </p>

                      <div style={{ margin: '16px 0', borderTop: '1px solid #F1F5F9', paddingTop: '14px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Includes:
                        </span>
                        <ul style={{ margin: '8px 0 0 0', paddingLeft: '18px', fontSize: '12px', color: '#334155', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {pkg.features.map((f, idx) => (
                            <li key={idx}>{f}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '14px', marginTop: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11.5px', color: '#64748B', marginBottom: '12px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <ClockIcon size={12} color="#0052FF" />
                          <span>{pkg.deliveryTime}</span>
                        </span>
                        <span>{pkg.revisions}</span>
                      </div>

                      {!isViewingAsOwner ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPackageForInquiry(pkg.title);
                            setShowInquiryModal(true);
                          }}
                          style={{
                            width: '100%',
                            padding: '10px 0',
                            backgroundColor: pkg.popular ? '#0052FF' : '#F1F5F9',
                            color: pkg.popular ? '#FFFFFF' : '#0F172A',
                            border: 'none',
                            borderRadius: '8px',
                            fontSize: '13px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          Book {pkg.title.split(' ')[0]}
                        </button>
                      ) : (
                        <Link
                          href="/creator?tab=rate-card"
                          style={{
                            display: 'block',
                            textAlign: 'center',
                            padding: '8px 0',
                            backgroundColor: '#F8FAFC',
                            color: '#475569',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: 700,
                            textDecoration: 'none',
                            border: '1px solid #E2E8F0',
                          }}
                        >
                          Edit Package
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* 6. SUB-TAB 4: SPONSOR ENDORSEMENTS & REVIEWS                          */}
        {/* ==================================================================== */}
        {activeProfileTab === 'REVIEWS' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0F172A' }}>
                  Verified Brand Reviews & Endorsements
                </h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748B' }}>
                  Feedback left exclusively by verified brands upon successful campaign delivery.
                </p>
              </div>
            </div>

            {!isSarah ? (
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1px dashed #CBD5E1',
                  padding: '48px 24px',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    backgroundColor: '#EFF6FF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 12px auto',
                    color: '#0052FF',
                  }}
                >
                  <StarIcon size={24} color="#0052FF" />
                </div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginBottom: '4px' }}>
                  No Verified Brand Endorsements Yet
                </div>
                <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '420px', margin: '0 auto', lineHeight: 1.5 }}>
                  {isViewingAsOwner
                    ? 'When brand partners disburse funded milestones for your completed campaigns, their verified ratings and reviews will appear here.'
                    : 'This creator has not completed verified brand campaigns on TIA yet.'}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {[
                  {
                    brand: 'Head of Growth • Boat Lifestyle Audio',
                    text: 'Sarah delivered exceptionally polished benchmark videos. The audio graphs were crystal clear and drove an immediate 28% spike in Amazon store traffic during our launch weekend. 100% on-time milestone delivery.',
                    rating: 5,
                    date: 'August 2026',
                    deliverable: 'Airdopes Pro ANC Launch',
                  },
                  {
                    brand: 'Senior Brand Manager • OnePlus India',
                    text: 'Hands down one of the most reliable and thorough tech creators in India. The raw benchmark accuracy builds tremendous trust with consumers. Our marketing team has already re-booked for Q4 flagship launch.',
                    rating: 5,
                    date: 'July 2026',
                    deliverable: '13 Pro Camera Tech Review',
                  },
                  {
                    brand: 'Marketing Lead • Cult.fit',
                    text: 'High energy, authentic lifestyle framing, and stellar audience engagement. Community comments were organically asking for our app discount codes. Great collaborator.',
                    rating: 5,
                    date: 'June 2026',
                    deliverable: 'Transformation Series Reels',
                  },
                ].map((rev, idx) => (
                  <div
                    key={idx}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '14px',
                      border: '1px solid #E2E8F0',
                      padding: '20px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                          {[...Array(rev.rating)].map((_, i) => (
                            <StarIcon key={i} size={14} color="#F59E0B" />
                          ))}
                        </div>
                        <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>{rev.brand}</span>
                      </div>
                      <span style={{ fontSize: '12px', color: '#64748B' }}>{rev.date}</span>
                    </div>

                    <p style={{ margin: 0, fontSize: '13.5px', color: '#475569', lineHeight: 1.6 }}>
                      &ldquo;{rev.text}&rdquo;
                    </p>

                    <div style={{ fontSize: '12px', color: '#0052FF', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <ShieldCheckIcon size={13} color="#0052FF" />
                      <span>Verified Milestone: {rev.deliverable}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </main>

      {/* ==================================================================== */}
      {/* 7. DIRECT BRAND INQUIRY & BOOKING MODAL                               */}
      {/* ==================================================================== */}
      {showInquiryModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(8px)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '24px',
              maxWidth: '540px',
              width: '100%',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              border: '1px solid #E2E8F0',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '22px 26px',
                borderBottom: '1px solid #F1F5F9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#FFFFFF',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '12px',
                    backgroundColor: '#EFF6FF',
                    color: '#0052FF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '18px',
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0052FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                  </svg>
                </div>
                <div>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#0052FF', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Direct Brand Collaboration
                  </div>
                  <h3 style={{ margin: '2px 0 0 0', fontSize: '18px', fontWeight: 800, color: '#0F172A' }}>
                    Book Collaboration with {displayName}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowInquiryModal(false)}
                style={{
                  backgroundColor: '#F1F5F9',
                  border: 'none',
                  borderRadius: '10px',
                  width: '32px',
                  height: '32px',
                  cursor: 'pointer',
                  fontSize: '15px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748B',
                  transition: 'all 0.15s ease',
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* CASE 1: USER NOT AUTHENTICATED AS BRAND -> REGISTRATION REQUIREMENT GATE */}
              {!isBrandAuthenticated ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {/* Explanatory Intro */}
                  <p style={{ margin: 0, fontSize: '13.5px', color: '#475569', lineHeight: 1.55 }}>
                    To protect creators and guarantee secure milestone payouts, all brand partners must register or sign in with a verified Brand profile on TIA before transmitting deliverables.
                  </p>

                  {/* 3 Core Trust Pillars Grid */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {/* Feature 1: Milestone Protection */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '12px',
                        padding: '12px 14px',
                        backgroundColor: '#F8FAFC',
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                      }}
                    >
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          backgroundColor: '#EFF6FF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: '2px',
                        }}
                      >
                        <ShieldCheckIcon size={18} color="#0052FF" />
                      </div>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>
                          100% Secure Milestone Protection
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px', lineHeight: 1.4 }}>
                          Campaign payments remain securely protected and are only released upon your deliverable review & approval.
                        </div>
                      </div>
                    </div>

                    {/* Feature 2: Verified Analytics */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '12px',
                        padding: '12px 14px',
                        backgroundColor: '#F8FAFC',
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                      }}
                    >
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          backgroundColor: '#ECFDF5',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: '2px',
                        }}
                      >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                        </svg>
                      </div>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>
                          Verified Social Intelligence & Live Analytics
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px', lineHeight: 1.4 }}>
                          Real-time tracking of verified views, impressions, engagement rates, and certified audience demographics.
                        </div>
                      </div>
                    </div>

                    {/* Feature 3: Contracts & SLA */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '12px',
                        padding: '12px 14px',
                        backgroundColor: '#F8FAFC',
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                      }}
                    >
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          backgroundColor: '#EEF2FF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: '2px',
                        }}
                      >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#4F46E5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                          <line x1="16" y1="13" x2="8" y2="13" />
                          <line x1="16" y1="17" x2="8" y2="17" />
                          <polyline points="10 9 9 9 8 9" />
                        </svg>
                      </div>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>
                          Automated SLA Contracts & GST Invoicing
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px', lineHeight: 1.4 }}>
                          Legally binding digital commercial contracts with automated GST tax invoicing and guaranteed turnaround timelines.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                    <Link
                      href={`/register?role=BRAND_ADMIN&redirect=${encodeURIComponent(`/creator/${cleanUsername}`)}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        height: '46px',
                        backgroundColor: '#0052FF',
                        color: '#FFFFFF',
                        borderRadius: '12px',
                        fontSize: '14px',
                        fontWeight: 700,
                        textDecoration: 'none',
                        boxShadow: '0 4px 14px rgba(0, 82, 255, 0.25)',
                        transition: 'transform 0.15s ease, background-color 0.15s ease',
                      }}
                    >
                      <span>Register as a Brand →</span>
                    </Link>

                    <Link
                      href={`/login?redirect=${encodeURIComponent(`/creator/${cleanUsername}`)}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        height: '42px',
                        backgroundColor: '#FFFFFF',
                        color: '#334155',
                        border: '1px solid #CBD5E1',
                        borderRadius: '12px',
                        fontSize: '13.5px',
                        fontWeight: 600,
                        textDecoration: 'none',
                        transition: 'background-color 0.15s ease',
                      }}
                    >
                      <span>Already have a Brand Account? Sign In</span>
                    </Link>
                  </div>

                  {/* Trust Footer */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      fontSize: '11.5px',
                      color: '#64748B',
                      textAlign: 'center',
                    }}
                  >
                    <Lock size={13} />
                    <span>TIA Trust &amp; Payment Shield • Zero upfront platform fees for brand accounts</span>
                  </div>
                </div>
              ) : inquirySentSuccess ? (
                /* CASE 2: INQUIRY TRANSMITTED SUCCESS */
                <div style={{ padding: '36px 12px', textAlign: 'center' }}>
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '50%',
                      backgroundColor: '#ECFDF5',
                      color: '#059669',
                      fontSize: '24px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 16px auto',
                    }}
                  >
                    <Check size={24} strokeWidth={2.5} />
                  </div>
                  <h4 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0F172A' }}>
                    Collaboration Request Transmitted!
                  </h4>
                  <p style={{ margin: '8px 0 0 0', fontSize: '13px', color: '#64748B' }}>
                    Your campaign brief has been routed directly to {displayName}&apos;s verified creator management workspace on TIA.
                  </p>
                </div>
              ) : (
                /* CASE 3: AUTHENTICATED BRAND FORM */
                <form onSubmit={handleSendInquiry} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                      Brand / Company Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sony India, Nike, OnePlus"
                      value={inquiryForm.brandName || currentUser?.name || ''}
                      onChange={(e) => setInquiryForm({ ...inquiryForm, brandName: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '13.5px',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                      Business Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="marketing@yourbrand.com"
                      value={inquiryForm.contactEmail || currentUser?.email || ''}
                      onChange={(e) => setInquiryForm({ ...inquiryForm, contactEmail: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '13.5px',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                      Package Deliverable
                    </label>
                    <select
                      value={inquiryForm.deliverableType}
                      onChange={(e) => setInquiryForm({ ...inquiryForm, deliverableType: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '13.5px',
                        backgroundColor: '#FFFFFF',
                      }}
                    >
                      <option value="Dedicated YouTube Review">Full Dedicated YouTube Video (₹45,000)</option>
                      <option value="Instagram Reel + Stories">Instagram Reel + Story Blitz (₹25,000)</option>
                      <option value="YouTube Mid-Roll Integration">YouTube Mid-Roll Segment (₹20,000)</option>
                      <option value="Cross-Platform Omni Launch">360° Omni Launch Blitz (₹80,000)</option>
                      <option value="Custom Campaign">Custom Campaign / Retainer</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                      Campaign Objectives / Brief
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Briefly describe your launch dates, product details, and deliverable expectations..."
                      value={inquiryForm.campaignGoals}
                      onChange={(e) => setInquiryForm({ ...inquiryForm, campaignGoals: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '13.5px',
                        fontFamily: 'inherit',
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#059669', fontWeight: 700 }}>
                    <ShieldCheckIcon size={14} color="#059669" />
                    <span>Protected by TIA Secure Milestone & SLA Guarantee</span>
                  </div>

                  <button
                    type="submit"
                    style={{
                      marginTop: '8px',
                      padding: '12px 0',
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    Transmit Collaboration Brief →
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Profile Edit Modal (triggered from Detailed Information pencil icons) */}
      {showQuickEditModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.52)',
            backdropFilter: 'blur(4px)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setShowQuickEditModal(false)}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '480px',
              padding: '22px',
              boxShadow: '0 24px 48px rgba(15, 23, 42, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0F172A' }}>
                Edit Profile Information
              </h3>
              <button
                type="button"
                onClick={() => setShowQuickEditModal(false)}
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  backgroundColor: '#F1F5F9',
                  border: 'none',
                  color: '#475569',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSaveQuickEdit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {quickEditError && (
                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: '10px',
                    backgroundColor: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#B91C1C',
                    fontSize: '12.5px',
                    fontWeight: 600,
                  }}
                >
                  {quickEditError}
                </div>
              )}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Full Name
                </label>
                <input
                  type="text"
                  value={quickEditForm.displayName}
                  onChange={(e) => setQuickEditForm({ ...quickEditForm, displayName: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Phone Number
                </label>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={quickEditForm.phone}
                  onChange={(e) => setQuickEditForm({ ...quickEditForm, phone: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    City
                  </label>
                  <input
                    type="text"
                    placeholder="Mumbai"
                    value={quickEditForm.city}
                    onChange={(e) => setQuickEditForm({ ...quickEditForm, city: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    Country
                  </label>
                  <input
                    type="text"
                    placeholder="India"
                    value={quickEditForm.country}
                    onChange={(e) => setQuickEditForm({ ...quickEditForm, country: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Languages
                </label>
                <input
                  type="text"
                  placeholder="English, Hindi"
                  value={quickEditForm.languages}
                  onChange={(e) => setQuickEditForm({ ...quickEditForm, languages: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Content Niches
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {['Technology', 'Fashion', 'Beauty', 'Food', 'Fitness', 'Lifestyle', 'Travel', 'Gaming', 'Finance', 'Music'].map((niche) => {
                    const active = quickEditForm.categories.some((c) => c.toLowerCase() === niche.toLowerCase());
                    return (
                      <button
                        key={niche}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? quickEditForm.categories.filter((c) => c.toLowerCase() !== niche.toLowerCase())
                            : [...quickEditForm.categories, niche];
                          setQuickEditForm({ ...quickEditForm, categories: next });
                        }}
                        style={{
                          padding: '5px 11px',
                          borderRadius: '9999px',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: active ? '1px solid #0052FF' : '1px solid #E2E8F0',
                          backgroundColor: active ? '#EFF6FF' : '#FFFFFF',
                          color: active ? '#0052FF' : '#475569',
                        }}
                      >
                        {niche}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Creator Bio
                </label>
                <textarea
                  rows={3}
                  value={quickEditForm.bio}
                  onChange={(e) => setQuickEditForm({ ...quickEditForm, bio: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => setShowQuickEditModal(false)}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '9999px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFFFF',
                    color: '#475569',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingQuickEdit}
                  style={{
                    padding: '9px 20px',
                    borderRadius: '9999px',
                    border: 'none',
                    backgroundColor: '#0052FF',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: isSavingQuickEdit ? 'not-allowed' : 'pointer',
                  }}
                >
                  {isSavingQuickEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
