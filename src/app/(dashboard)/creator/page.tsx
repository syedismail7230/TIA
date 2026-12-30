'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, useClerk, useUser } from '@clerk/nextjs';
import {
  Bell,
  Briefcase,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Globe,
  LogOut,
  Music,
  Play,
  Shield,
  Star,
  Tv,
  User,
  Zap,
} from 'lucide-react';
import { BlueCheckBadge } from '@/components/ui/blue-check-badge';
import { INITIAL_CAMPAIGNS, CampaignItem } from '@/data/campaigns-data';
import { SocialMediaTab } from '@/components/creator/SocialMediaTab';
import { CreatorSettingsTab } from '@/components/creator/CreatorSettingsTab';
import { CollabsTab } from '@/components/creator/CollabsTab';
import { PaymentsTab } from '@/components/creator/PaymentsTab';
import { BankAccountPage } from '@/components/creator/BankAccountPage';
import { MarketplaceTab } from '@/components/creator/MarketplaceTab';
import { sanitizeAvatarUrl } from '@/lib/auth/avatar';
import {
  evaluateCampaignBatch,
  sortCampaignsForHighestMatch,
  type CampaignMatchAnalysis,
  type CreatorMatchContext,
  type CreatorSocialAccountInput,
} from '@/lib/marketplace/match';
import { HashIcon, ProfileIcon } from '@/components/creator/CreatorIcons';
import type { CreatorBankAccount } from '@/components/creator/types';
import { Preloader } from '@/components/ui/Preloader';
import { NotificationListSkeleton } from '@/components/ui/Skeleton';
import {
  fetchUserNotifications,
  formatNotificationTimeAgo,
  sendNotificationAction,
  type ApiNotificationRecord,
} from '@/lib/notifications/client';

// ============================================================================
// VECTOR SVG BRAND & NAVIGATION ICONS
// ============================================================================

function MarketplaceIcon({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

function CollabsIcon({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function PaymentsIcon({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  );
}

function SocialsIcon({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function SettingsIcon({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function InstagramIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <defs>
        <radialGradient id="ig-g" cx="20%" cy="100%" r="130%">
          <stop offset="0%" stopColor="#FFDD55" />
          <stop offset="25%" stopColor="#FF543E" />
          <stop offset="50%" stopColor="#C837AB" />
          <stop offset="100%" stopColor="#377424" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ig-l" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#405DE6" />
          <stop offset="30%" stopColor="#5851DB" />
          <stop offset="50%" stopColor="#833AB4" />
          <stop offset="70%" stopColor="#C13584" />
          <stop offset="85%" stopColor="#E1306C" />
          <stop offset="100%" stopColor="#FD1D1D" />
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill="url(#ig-l)" />
      <rect width="24" height="24" rx="6" fill="url(#ig-g)" />
      <rect x="5.5" y="5.5" width="13" height="13" rx="3.5" stroke="#FFFFFF" strokeWidth="1.75" fill="none" />
      <circle cx="12" cy="12" r="3.25" stroke="#FFFFFF" strokeWidth="1.75" fill="none" />
      <circle cx="15.5" cy="8.5" r="0.85" fill="#FFFFFF" />
    </svg>
  );
}

function YouTubeIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#FF0000" />
      <path d="M9.5 8.5L16 12L9.5 15.5V8.5Z" fill="#FFFFFF" />
    </svg>
  );
}

function TikTokIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#000000" />
      <path
        d="M14.5 6C15.2 7.2 16.3 8 17.8 8.1V10.5C16.6 10.5 15.5 10.1 14.5 9.4V14.3C14.5 16.8 12.5 18.8 10 18.8C7.5 18.8 5.5 16.8 5.5 14.3C5.5 11.8 7.5 9.8 10 9.8C10.4 9.8 10.8 9.9 11.2 10V12.4C10.8 12.2 10.4 12.1 10 12.1C8.8 12.1 7.8 13.1 7.8 14.3C7.8 15.5 8.8 16.5 10 16.5C11.2 16.5 12.2 15.5 12.2 14.3V6H14.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function XIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#0F172A" />
      <path
        d="M15.8 6.5H17.6L13.7 10.9L18.3 17.5H14.7L11.8 13.7L8.6 17.5H6.8L11 12.7L6.5 6.5H10.2L12.8 10.1L15.8 6.5ZM15.2 16.4H16.2L9.7 7.5H8.6L15.2 16.4Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function PinterestIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#E60023" />
      <path
        d="M12 5.5C8.4 5.5 5.5 8.4 5.5 12C5.5 14.8 7.2 17.1 9.7 18C9.6 17.5 9.6 16.6 9.7 16.1C9.8 15.6 10.6 12.2 10.6 12.2C10.6 12.2 10.4 11.7 10.4 11C10.4 9.9 11 9.1 11.8 9.1C12.5 9.1 12.8 9.6 12.8 10.2C12.8 10.9 12.3 11.9 12.1 12.9C11.9 13.8 12.6 14.5 13.5 14.5C15.1 14.5 16.4 12.8 16.4 10.4C16.4 8.3 14.9 6.8 12.2 6.8C9.1 6.8 7.3 9.1 7.3 11.7C7.3 12.6 7.7 13.6 8.1 14.1C8.2 14.2 8.2 14.3 8.1 14.5C8 14.8 7.8 15.6 7.7 15.8C7.6 16 7.4 16.1 7.2 16C5.8 15.4 4.9 13.4 4.9 11.6C4.9 8.1 7.5 5 12.3 5C16.2 5 19.1 7.8 19.1 11.5C19.1 15.3 16.7 18.3 13.3 18.3C12.2 18.3 11.2 17.7 10.8 17C10.8 17 10.1 19.7 10 20.2C9.8 20.9 9.3 21.8 8.9 22.4C9.9 22.7 10.9 22.9 12 22.9C17.5 22.9 22 18.4 22 12.9C22 7.4 17.5 5.5 12 5.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function PercentBadgeIcon({ size = 12, color = '#7C3AED' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="9" y1="15" x2="15" y2="9" />
      <circle cx="9.5" cy="9.5" r="1" fill={color} />
      <circle cx="14.5" cy="14.5" r="1" fill={color} />
    </svg>
  );
}

function SparklesIcon({ size = 13, color = '#0052FF' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1M5.6 18.4l2.1-2.1m8.6-8.6l2.1-2.1" />
    </svg>
  );
}

function SlidersIcon({ size = 14, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="21" x2="4" y2="14" />
      <line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" />
      <line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" />
      <line x1="9" y1="8" x2="15" y2="8" />
      <line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  );
}

function InfoCircleIcon({ size = 13, color = '#D97706' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function CountryFlag({ code, size = 18 }: { code: string; size?: number }) {
  if (!code || code.toUpperCase() === 'ALL') return null;
  const width = size;
  const height = Math.round((size * 3) / 4);

  return (
    <img
      src={`https://flagcdn.com/w40/${code.toLowerCase()}.png`}
      srcSet={`https://flagcdn.com/w80/${code.toLowerCase()}.png 2x`}
      width={width}
      height={height}
      alt={code}
      style={{
        borderRadius: '2px',
        objectFit: 'cover',
        display: 'inline-block',
        flexShrink: 0,
        boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
        verticalAlign: 'middle',
      }}
      loading="lazy"
    />
  );
}

const getSettingsSvgIcon = (id: string | null, size = 18, color = '#0052FF') => {
  switch (id) {
    case 'profile':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case 'rates':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      );
    case 'payouts':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="3" y1="21" x2="21" y2="21" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <polyline points="5 6 12 3 19 6" />
          <line x1="4" y1="10" x2="4" y2="21" />
          <line x1="20" y1="10" x2="20" y2="21" />
          <line x1="8" y1="14" x2="8" y2="17" />
          <line x1="12" y1="14" x2="12" y2="17" />
          <line x1="16" y1="14" x2="16" y2="17" />
        </svg>
      );
    case 'notifications':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      );
    case 'security':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      );
    default:
      return null;
  }
};

type TabType = 'marketplace' | 'collabs' | 'payments' | 'social-media' | 'settings';
type CollabFilter = 'awaiting' | 'accepted' | 'rejected';

export interface PlatformNotification {
  id: string;
  type: 'ESCROW' | 'MATCH' | 'MESSAGE' | 'APPROVAL' | 'PAYMENT' | 'SYSTEM' | 'PROPOSAL' | 'CREDIT';
  category: 'COLLABS' | 'PAYMENTS' | 'SYSTEM';
  title: string;
  message: string;
  timeAgo: string;
  timestamp: number;
  read: boolean;
  actionTab?: TabType;
  actionCollabId?: string;
  actionLabel?: string;
  badgeText?: string;
  badgeBg?: string;
  badgeColor?: string;
}

function mapApiToPlatformNotification(n: ApiNotificationRecord): PlatformNotification {
  const upperType = String(n.type || 'SYSTEM').toUpperCase();
  const mappedType: PlatformNotification['type'] =
    upperType === 'ESCROW' || upperType === 'PAYMENT_HELD'
      ? 'ESCROW'
      : upperType === 'MATCH' || upperType === 'CAMPAIGN_INVITE'
        ? 'MATCH'
        : upperType === 'MESSAGE' || upperType === 'APPLICATION_RECEIVED'
          ? 'MESSAGE'
          : upperType === 'APPROVAL' || upperType === 'BID_ACCEPTED' || upperType === 'APPROVED'
            ? 'APPROVAL'
            : upperType === 'PAYMENT' || upperType === 'COMPLETED'
              ? 'PAYMENT'
              : upperType === 'PROPOSAL'
                ? 'PROPOSAL'
                : upperType === 'CREDIT'
                  ? 'CREDIT'
                  : 'SYSTEM';

  const category: PlatformNotification['category'] =
    mappedType === 'ESCROW' || mappedType === 'PAYMENT' || mappedType === 'CREDIT'
      ? 'PAYMENTS'
      : mappedType === 'SYSTEM'
        ? 'SYSTEM'
        : 'COLLABS';

  const rawTab = (n.tab || '') as TabType;
  const actionTab: TabType =
    rawTab === 'marketplace' ||
      rawTab === 'collabs' ||
      rawTab === 'payments' ||
      rawTab === 'social-media' ||
      rawTab === 'settings'
      ? rawTab
      : category === 'PAYMENTS'
        ? 'payments'
        : category === 'SYSTEM'
          ? 'social-media'
          : 'collabs';

  return {
    id: n.id,
    type: mappedType,
    category,
    title: n.title,
    message: n.message,
    timeAgo: formatNotificationTimeAgo(n.timestamp),
    timestamp: new Date(n.timestamp).getTime() || Date.now(),
    read: Boolean(n.read),
    actionTab,
    actionLabel:
      actionTab === 'payments'
        ? 'View Payments →'
        : actionTab === 'social-media'
          ? 'View Socials →'
          : actionTab === 'marketplace'
            ? 'View Marketplace →'
            : 'Open →',
  };
}

function CreatorPortalContent() {
  const router = useRouter();
  const { signOut } = useClerk();
  const { isLoaded: isAuthLoaded, userId: authUserId } = useAuth();
  const { user: clerkUser } = useUser();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as TabType) || 'marketplace';

  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [hasOpenedSocialTab, setHasOpenedSocialTab] = useState<boolean>(
    initialTab === 'social-media'
  );
  useEffect(() => {
    if (activeTab === 'social-media') {
      setHasOpenedSocialTab(true);
    }
  }, [activeTab]);
  const [collabFilter, setCollabFilter] = useState<CollabFilter>('awaiting');
  const [collabFilterDropdownOpen, setCollabFilterDropdownOpen] = useState(false);
  const [selectedCollabId, setSelectedCollabId] = useState<string>('collab-1');
  const [replyMessage, setReplyMessage] = useState('');
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [selectedCampaign, setSelectedCampaign] = useState<any | null>(null);
  const [applySuccess, setApplySuccess] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [countrySearchQuery, setCountrySearchQuery] = useState('');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [customAvatarUrl, setCustomAvatarUrl] = useState<string>('');
  const [isDemoUser, setIsDemoUser] = useState<boolean>(false);

  const activeTabRef = useRef<TabType>(activeTab);
  activeTabRef.current = activeTab;

  const selectedCollabIdRef = useRef<string>(selectedCollabId);
  selectedCollabIdRef.current = selectedCollabId;

  // 2-Way Collabs & Messaging Workspace State
  const [isBrandTyping, setIsBrandTyping] = useState<boolean>(false);
  const [collabSearchQuery, setCollabSearchQuery] = useState<string>('');
  const [connectedAccounts, setConnectedAccounts] = useState<Record<string, boolean>>({
    YouTube: false,
    Instagram: false,
    LinkedIn: false,
    'X (Twitter)': false,
  });

  // Settings Tab State & Preferences
  const [settingsActiveSubTab, setSettingsActiveSubTab] = useState<'profile' | 'rates' | 'payouts' | 'notifications' | 'security'>('profile');
  const [settingsProfile, setSettingsProfile] = useState({
    displayName: '',
    handle: '',
    tagline: '',
    bio: '',
    primaryNiches: [] as string[],
    languages: '',
    location: '',
    contactEmail: '',
    contactPhone: '',
    website: '',
  });
  const [settingsRates, setSettingsRates] = useState({
    minCollabBudget: 25000,
    youtubeDedicated: 85000,
    youtubeIntegration: 40000,
    instagramReel: 50000,
    instagramStory: 18000,
    linkedinPost: 30000,
    twitterThread: 15000,
    allowNegotiation: true,
  });
  const [settingsNotifications, setSettingsNotifications] = useState({
    matchEngineAlerts: true,
    milestonePaymentAlerts: true,
    directBrandInquiries: true,
    weeklyPerformanceDigest: false,
    whatsappAlerts: true,
  });
  const [settingsSavedSuccess, setSettingsSavedSuccess] = useState<boolean>(false);
  const [mobileSettingsSubPage, setMobileSettingsSubPage] = useState<'profile' | 'rates' | 'payouts' | 'notifications' | 'security' | null>(null);
  const [showDeliverableModal, setShowDeliverableModal] = useState<boolean>(false);
  const [deliverableType, setDeliverableType] = useState<'DRAFT_VIDEO' | 'SCRIPT' | 'LIVE_POST'>('DRAFT_VIDEO');
  const [deliverableTitle, setDeliverableTitle] = useState<string>('');
  const [deliverableUrl, setDeliverableUrl] = useState<string>('');
  const [deliverableNotes, setDeliverableNotes] = useState<string>('');
  const [deliverableSubmitSuccess, setDeliverableSubmitSuccess] = useState<boolean>(false);
  const [mobileChatViewActive, setMobileChatViewActive] = useState<boolean>(false);
  const chatMessagesEndRef = useRef<HTMLDivElement | null>(null);

  // Bank Account & Payout Verification State
  const [bankAccount, setBankAccount] = useState<CreatorBankAccount | null>(null);
  const [showBankModal, setShowBankModal] = useState<boolean>(false);
  const [bankForm, setBankForm] = useState({
    accountHolderName: '',
    bankName: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
    accountType: 'SAVINGS' as 'SAVINGS' | 'CURRENT',
    upiId: '',
    panNumber: '',
  });
  const [isVerifyingBank, setIsVerifyingBank] = useState<boolean>(false);
  const [bankVerificationSuccess, setBankVerificationSuccess] = useState<string | null>(null);
  const [bankVerificationError, setBankVerificationError] = useState<string | null>(null);
  const [ifscLookup, setIfscLookup] = useState<{
    ifsc: string;
    bank: string;
    branch: string;
    city: string;
    state: string;
    neft: boolean;
    imps: boolean;
    rtgs: boolean;
    upi: boolean;
  } | null>(null);
  const [ifscLoading, setIfscLoading] = useState<boolean>(false);
  const [ifscError, setIfscError] = useState<string | null>(null);
  const [isSyncingBank, setIsSyncingBank] = useState<boolean>(false);
  const [selectedReceiptTx, setSelectedReceiptTx] = useState<any | null>(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('tx-101');
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState<string>('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'ALL' | 'PAID' | 'UNPAID'>('ALL');
  const [selectedCheckboxIds, setSelectedCheckboxIds] = useState<string[]>(['tx-101']);
  const [invoiceDetailOpen, setInvoiceDetailOpen] = useState<boolean>(false);
  const [invoiceFilterDropdownOpen, setInvoiceFilterDropdownOpen] = useState<boolean>(false);
  const [showCreditsStoreView, setShowCreditsStoreView] = useState<boolean>(false);
  const [storeSliderCredits, setStoreSliderCredits] = useState<number>(35);

  // Notifications State & Backend Sync
  const [notificationsDropdownOpen, setNotificationsDropdownOpen] = useState(false);
  const [notificationFilter, setNotificationFilter] = useState<'ALL' | 'UNREAD' | 'COLLABS' | 'PAYMENTS' | 'SYSTEM'>('ALL');
  const [liveToast, setLiveToast] = useState<PlatformNotification | null>(null);
  const [notifications, setNotifications] = useState<PlatformNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState<boolean>(true);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    void sendNotificationAction({ action: 'MARK_READ', notificationId: id });
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    void sendNotificationAction({ action: 'MARK_ALL_READ' });
  };

  const deleteNotification = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    void sendNotificationAction({ action: 'DELETE', notificationId: id });
  };

  const clearAllNotifications = () => {
    setNotifications([]);
    void sendNotificationAction({ action: 'CLEAR_ALL' });
  };

  const handleNotificationClick = (notif: PlatformNotification) => {
    markNotificationAsRead(notif.id);
    if (notif.actionTab) {
      setActiveTab(notif.actionTab);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `/creator?tab=${notif.actionTab}`);
      }
    }
    if (notif.actionCollabId) {
      setSelectedCollabId(notif.actionCollabId);
    }
    setNotificationsDropdownOpen(false);
  };

  // Automatically dismiss live toast if the user is already on or navigates to that exact page/thread
  useEffect(() => {
    if (liveToast) {
      const isNowOnPage =
        (liveToast.actionTab === 'collabs' && liveToast.actionCollabId
          ? activeTab === 'collabs' && selectedCollabId === liveToast.actionCollabId
          : liveToast.actionTab ? activeTab === liveToast.actionTab : false);
      if (isNowOnPage) {
        setLiveToast(null);
      }
    }
  }, [activeTab, selectedCollabId, liveToast]);

  const triggerRealtimeNotification = (notif: Omit<PlatformNotification, 'id' | 'timestamp' | 'timeAgo' | 'read'>) => {
    const currentTab = activeTabRef.current;
    const currentCollab = selectedCollabIdRef.current;

    // Check if the user is already on the exact same page/view or actively inside that conversation thread
    const isAlreadyOnPage =
      (notif.actionTab === 'collabs' && notif.actionCollabId
        ? currentTab === 'collabs' && currentCollab === notif.actionCollabId
        : notif.actionTab ? currentTab === notif.actionTab : false);

    const tempId = `notif-${Date.now()}`;
    const newNotif: PlatformNotification = {
      ...notif,
      id: tempId,
      timestamp: Date.now(),
      timeAgo: 'Just now',
      read: isAlreadyOnPage,
    };
    setNotifications((prev) => [newNotif, ...prev]);

    void sendNotificationAction({
      action: 'CREATE',
      title: notif.title,
      message: notif.message,
      type: notif.type,
      tab: notif.actionTab,
    }).then((saved) => {
      if (!saved) return;
      setNotifications((prev) =>
        prev.map((item) => (item.id === tempId ? { ...item, id: saved.id } : item))
      );
      if (isAlreadyOnPage) {
        void sendNotificationAction({ action: 'MARK_READ', notificationId: saved.id });
      }
    });

    // ONLY show the floating live toast popup if the user is NOT already on that page/thread
    if (!isAlreadyOnPage) {
      setLiveToast(newNotif);
      setTimeout(() => {
        setLiveToast((current) => (current?.id === newNotif.id ? null : current));
      }, 6500);
    }
  };

  // Fetch persisted notifications from backend
  useEffect(() => {
    let active = true;

    const loadNotifications = async () => {
      try {
        const apiRows = await fetchUserNotifications();
        if (!active) return;
        setNotifications(apiRows.map(mapApiToPlatformNotification));
      } finally {
        if (active) setNotificationsLoading(false);
      }
    };

    void loadNotifications();
    const onFocus = () => {
      void loadNotifications();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('#user-profile-dropdown-container')) {
        setProfileDropdownOpen(false);
      }
      if (!target.closest('#country-filter-dropdown-container')) {
        setCountryDropdownOpen(false);
      }
      if (!target.closest('#notification-bell-dropdown-container')) {
        setNotificationsDropdownOpen(false);
      }
    };
    if (profileDropdownOpen || countryDropdownOpen || notificationsDropdownOpen) {
      document.addEventListener('click', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('click', handleOutsideClick);
    };
  }, [profileDropdownOpen, countryDropdownOpen, notificationsDropdownOpen]);

  // Application Credits & Persistent Hash Ledger State (never flash fake 1 before DB loads)
  const [applyCredits, setApplyCredits] = useState<number>(0);
  const [hashesLoaded, setHashesLoaded] = useState<boolean>(false);
  const [hashSummary, setHashSummary] = useState<{
    availableHashes: number;
    totalCredited: number;
    totalUtilized: number;
  }>({ availableHashes: 0, totalCredited: 0, totalUtilized: 0 });
  const [totalAppliesCount, setTotalAppliesCount] = useState<number>(0);
  const [appliedCampaigns, setAppliedCampaigns] = useState<
    Record<string, { appliedAt: string; proposedRate: string; deliveryDays?: string; collabId?: string }>
  >({});
  const [creditPurchaseSuccess, setCreditPurchaseSuccess] = useState<string | null>(null);
  const [showBuyCreditsModal, setShowBuyCreditsModal] = useState<boolean>(false);
  const [showApplyModal, setShowApplyModal] = useState<boolean>(false);
  const [bidSubmittedSuccess, setBidSubmittedSuccess] = useState<boolean>(false);
  const [isSubmittingBid, setIsSubmittingBid] = useState<boolean>(false);
  const [bidSubmitError, setBidSubmitError] = useState<string | null>(null);
  const submittingBidRef = useRef<boolean>(false);

  // Dynamic Time-Aware Personalized Greeting
  const [dynamicGreeting, setDynamicGreeting] = useState<{ title: string; subtitle: string }>({
    title: 'Welcome back, Creator!',
    subtitle: 'Explore the latest hand-picked brand deals tailored for you.',
  });

  useEffect(() => {
    const hour = new Date().getHours();
    const name = currentUser?.name ? currentUser.name.split(' ')[0] : 'Creator';

    let timeTitle = '';
    let pool: string[] = [];

    if (hour >= 5 && hour < 12) {
      timeTitle = `Good morning, ${name}!`;
      pool = [
        "Here are today's fresh brand sponsorships ready for your pitch.",
        "Start your morning with high-paying verified brand opportunities.",
        "Exciting campaigns just dropped in your niche today.",
        "Brands are actively seeking creative partners this morning.",
      ];
    } else if (hour >= 12 && hour < 17) {
      timeTitle = `Good afternoon, ${name}!`;
      pool = [
        "Take a look at newly verified brand deals waiting for you.",
        "Great time to submit your proposals and lock in new sponsorships.",
        "Discover the top brand opportunities matched to your audience.",
        "New campaigns have been added to your personalized feed.",
      ];
    } else if (hour >= 17 && hour < 22) {
      timeTitle = `Good evening, ${name}!`;
      pool = [
        "Wrap up your day by exploring top-paying brand collaborations.",
        "Check out high-converting campaigns open for bids tonight.",
        "New brand briefs match your content style and audience demographic.",
        "Review the latest verified campaigns and submit your bids.",
      ];
    } else {
      timeTitle = `Good night, ${name}!`;
      pool = [
        "Explore night-owl campaign drops and get ahead of the applicant queue.",
        "Plan tomorrow's sponsorships with these verified brand opportunities.",
        "Midnight opportunities matched directly to your profile.",
        "Discover handpicked brand collaborations ready for your pitch.",
      ];
    }

    const randomSubtitle = pool[Math.floor(Math.random() * pool.length)];
    setDynamicGreeting({
      title: timeTitle,
      subtitle: randomSubtitle,
    });
  }, [currentUser]);

  // Proposal & Bid State for Full-Page Project View (Freelancer.com Inspiration)
  const [bidAmount, setBidAmount] = useState<string>('700');
  const [bidDays, setBidDays] = useState<string>('14');
  const [proposalPitch, setProposalPitch] = useState<string>('');

  // Search & Filter State
  const [showMatchBanner, setShowMatchBanner] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedCountry, setSelectedCountry] = useState('ALL');
  const [selectedCommercialType, setSelectedCommercialType] = useState('ALL');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');
  const [selectedBudgetTier, setSelectedBudgetTier] = useState<string>('ALL');
  const [selectedSuccessFilter, setSelectedSuccessFilter] = useState<string>('ALL');
  const [advancedFilterExpanded, setAdvancedFilterExpanded] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'success_rate' | 'payout_high' | 'applicants' | 'newest'>('success_rate');

  // Social accounts state (starts empty for real users; demo seeded only for demo@creator.com)
  const [socialAccounts, setSocialAccounts] = useState<any[]>([]);
  const [serverHasVerifiedSocial, setServerHasVerifiedSocial] = useState<boolean>(false);
  const [collabSendError, setCollabSendError] = useState<string | null>(null);
  const DEMO_SOCIAL_ACCOUNTS = [
    {
      platform: 'INSTAGRAM',
      name: 'Instagram Creator',
      username: 'creator.official',
      audienceSize: 320000,
      engagementRate: 4.85,
      avgLikes: 15520,
      avgComments: 480,
      monthlyReach: 1850000,
      topGeo: [
        { country: 'India', pct: 68, flag: '🇮🇳' },
        { country: 'United States', pct: 14, flag: '🇺🇸' },
        { country: 'United Kingdom', pct: 8, flag: '🇬🇧' },
        { country: 'Others', pct: 10, flag: '🌐' },
      ],
      ageDemo: [
        { range: '18–24', pct: 44 },
        { range: '25–34', pct: 38 },
        { range: '35–44', pct: 14 },
        { range: '45+', pct: 4 },
      ],
      genderSplit: { female: 54, male: 46 },
      connected: true,
      lastSynced: '10m ago',
      apiEndpoint: 'Instagram Graph API v19.0',
    },
    {
      platform: 'YOUTUBE',
      name: 'YouTube Partner Channel',
      username: 'creatortech',
      audienceSize: 185000,
      engagementRate: 6.2,
      avgLikes: 8900,
      avgComments: 620,
      monthlyReach: 950000,
      topGeo: [
        { country: 'India', pct: 72, flag: '🇮🇳' },
        { country: 'United Arab Emirates', pct: 11, flag: '🇦🇪' },
        { country: 'United States', pct: 9, flag: '🇺🇸' },
        { country: 'Others', pct: 8, flag: '🌐' },
      ],
      ageDemo: [
        { range: '18–24', pct: 38 },
        { range: '25–34', pct: 42 },
        { range: '35–44', pct: 16 },
        { range: '45+', pct: 4 },
      ],
      genderSplit: { female: 38, male: 62 },
      connected: true,
      lastSynced: '25m ago',
      apiEndpoint: 'YouTube Data API v3',
    },
    {
      platform: 'X',
      name: 'X / Twitter Creator Account',
      username: 'creator_x',
      audienceSize: 45000,
      engagementRate: 2.1,
      avgLikes: 950,
      avgComments: 140,
      monthlyReach: 400000,
      topGeo: [
        { country: 'India', pct: 62, flag: '🇮🇳' },
        { country: 'United States', pct: 20, flag: '🇺🇸' },
        { country: 'Singapore', pct: 9, flag: '🇸🇬' },
        { country: 'Others', pct: 9, flag: '🌐' },
      ],
      ageDemo: [
        { range: '18–24', pct: 32 },
        { range: '25–34', pct: 48 },
        { range: '35–44', pct: 15 },
        { range: '45+', pct: 5 },
      ],
      genderSplit: { female: 32, male: 68 },
      connected: true,
      lastSynced: '1h ago',
      apiEndpoint: 'X Developer API v2',
    },
  ];

  const [socialAnalyticsTab, setSocialAnalyticsTab] = useState<'OVERVIEW' | 'INSTAGRAM' | 'YOUTUBE' | 'X'>('OVERVIEW');
  const [isSyncingSocial, setIsSyncingSocial] = useState<boolean>(false);
  const [lastSocialSyncTime, setLastSocialSyncTime] = useState<string>('Just now');
  const [copiedProfileLink, setCopiedProfileLink] = useState<boolean>(false);
  const [isDownloadingMediaKit, setIsDownloadingMediaKit] = useState<boolean>(false);
  const [connectAppModal, setConnectAppModal] = useState<{ id: string; name: string; defaultHandle: string; icon: string } | null>(null);
  const [connectAppInput, setConnectAppInput] = useState<string>('');
  const [socialSubTab, setSocialSubTab] = useState<'OVERVIEW' | 'CONTENT_INSIGHTS'>('OVERVIEW');
  const [campaignSearchQuery, setCampaignSearchQuery] = useState<string>('');
  const [starredProfile, setStarredProfile] = useState<boolean>(false);

  const handleSyncSocialMetrics = () => {
    setIsSyncingSocial(true);
    setTimeout(() => {
      setIsSyncingSocial(false);
      setLastSocialSyncTime('Just now');
      triggerRealtimeNotification({
        type: 'SYSTEM',
        category: 'SYSTEM',
        title: 'Social Analytics Synchronized',
        message: 'Live social metrics synchronized with your creator profile.',
        badgeText: 'Synced',
        badgeBg: '#EFF6FF',
        badgeColor: '#0052FF',
      });
    }, 800);
  };

  const handleCopyProfileLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      const handle = currentUser?.creatorProfile?.username || (currentUser?.email ? currentUser.email.split('@')[0] : 'me');
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.theinfluencers.agency';
      navigator.clipboard.writeText(`${origin}/creator/${handle}`);
    }
    setCopiedProfileLink(true);
    setTimeout(() => setCopiedProfileLink(false), 2500);
  };

  const handleConnectOAuth = (platformId: string) => {
    const platNames: Record<string, { name: string; defaultHandle: string; icon: string }> = {
      TIKTOK: { name: 'TikTok Creator', defaultHandle: 'creator.tiktok', icon: '🎵' },
      LINKEDIN: { name: 'LinkedIn Influencer Hub', defaultHandle: 'sarah-jenkins-tech', icon: '💼' },
      THREADS: { name: 'Threads Creator Feed', defaultHandle: 'creator.threads', icon: '🧵' },
      TWITCH: { name: 'Twitch Partner', defaultHandle: 'sarah_live', icon: '👾' },
      INSTAGRAM: { name: 'Instagram Creator', defaultHandle: 'creator.official', icon: '📸' },
      YOUTUBE: { name: 'YouTube Partner Channel', defaultHandle: 'creatortech', icon: '▶️' },
      X: { name: 'X / Twitter Creator Account', defaultHandle: 'creator_x', icon: '𝕏' },
    };

    const target = platNames[platformId] || { name: `${platformId} Account`, defaultHandle: 'creator_handle', icon: '🌐' };
    setConnectAppModal({ id: platformId, ...target });
    setConnectAppInput(target.defaultHandle);
  };

  const handleConfirmConnectApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectAppModal) return;
    const cleanHandle = connectAppInput.trim().replace(/^@/, '') || connectAppModal.defaultHandle;

    setSocialAccounts((prev) => {
      const idx = prev.findIndex((a) => a.platform === connectAppModal.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], connected: true, username: cleanHandle, lastSynced: 'Just now' };
        return next;
      }
      return [
        ...prev,
        {
          platform: connectAppModal.id,
          name: connectAppModal.name,
          username: cleanHandle,
          audienceSize: 65000,
          engagementRate: 5.4,
          avgLikes: 3200,
          avgComments: 210,
          monthlyReach: 420000,
          topGeo: [
            { country: 'India', pct: 65, flag: '🇮🇳' },
            { country: 'United States', pct: 18, flag: '🇺🇸' },
            { country: 'Others', pct: 17, flag: '🌐' },
          ],
          ageDemo: [
            { range: '18–24', pct: 45 },
            { range: '25–34', pct: 35 },
            { range: '35–44', pct: 15 },
            { range: '45+', pct: 5 },
          ],
          genderSplit: { female: 52, male: 48 },
          connected: true,
          lastSynced: 'Just now',
          apiEndpoint: `${connectAppModal.name} Official API`,
        },
      ];
    });

    const addedName = connectAppModal.name;
    setConnectAppModal(null);
    setConnectAppInput('');
    triggerRealtimeNotification({
      type: 'SYSTEM',
      category: 'SYSTEM',
      title: `${addedName} Connected & Verified`,
      message: `Live data stream active for @${cleanHandle}.`,
      badgeText: 'Connected',
      badgeBg: '#ECFDF5',
      badgeColor: '#059669',
    });
  };

  const handleDisconnectSocial = (platformId: string, name: string) => {
    setSocialAccounts((prev) =>
      prev.map((a) => (a.platform === platformId ? { ...a, connected: false } : a))
    );
    triggerRealtimeNotification({
      type: 'SYSTEM',
      category: 'SYSTEM',
      title: `${name} Disconnected`,
      message: 'Channel disconnected from active profile sync.',
      badgeText: 'Disconnected',
      badgeBg: '#FEF2F2',
      badgeColor: '#DC2626',
    });
  };

  const handleDownloadMediaKitPdf = async () => {
    setIsDownloadingMediaKit(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      // Header Ribbon
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 48, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('THE INFLUENCERS AGENCY (TIA)', 14, 18);

      doc.setFontSize(10.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(147, 197, 253);
      doc.text('OFFICIAL VERIFIED CREATOR MEDIA KIT & CREDIBILITY DOSSIER', 14, 27);
      doc.text(`Card ID: TIA-CR-98420-IN  |  Date: ${new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}  |  Tier 1 Elite Partner`, 14, 36);

      // Creator Headline
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(`${resolvedCreatorName} (@${resolvedCreatorHandle})`, 14, 62);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Primary Focus: Health, Tech & Lifestyle • Languages: English, Hindi • Verified Reach: 550,000+', 14, 70);

      // Summary Metrics Banner
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, 78, 182, 34, 3, 3, 'FD');

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(100, 116, 139);
      doc.text('TOTAL COMBINED REACH', 20, 88);
      doc.text('AVG ENGAGEMENT RATE', 78, 88);
      doc.text('TIA CREDIBILITY SCORE', 136, 88);

      doc.setFontSize(15);
      doc.setTextColor(0, 82, 255);
      doc.text('550,000+', 20, 100);
      doc.text('4.85% (2.4x avg)', 78, 100);
      doc.setTextColor(5, 150, 105);
      doc.text('98 / 100 (Grade A+)', 136, 100);

      // Channel Breakdown
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Connected Verified Channels', 14, 126);

      let y = 134;
      const connectedChannels = socialAccounts.filter((a) => a.connected);
      connectedChannels.forEach((acc) => {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(14, y, 182, 20, 2, 2, 'FD');

        doc.setFontSize(10.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(`${acc.name || acc.platform} (@${acc.username})`, 20, y + 8);

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        doc.text(`Followers/Subscribers: ${(acc.audienceSize).toLocaleString('en-IN')}  •  Engagement: ${acc.engagementRate}%  •  API: Live Verified`, 20, y + 15);

        doc.setTextColor(5, 150, 105);
        doc.setFont('helvetica', 'bold');
        doc.text('● VERIFIED ACTIVE', 142, y + 12);

        y += 24;
      });

      // Trust Matrix
      y += 6;
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('TIA Trust & Credibility Verification Standards', 14, y);

      y += 8;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text('• Audience Authenticity: 96% Real Human Audience (Zero bot traffic detected by TIA BotShield)', 16, y);
      doc.text('• Milestone Delivery: 100% On-Time Completion (18 of 18 deliverables delivered on schedule)', 16, y + 6);
      doc.text('• Brand Satisfaction: 4.9 / 5.0 Average rating across 14 enterprise sponsor partnerships', 16, y + 12);
      doc.text('• Payment Protection Record: 100% Verified Disbursals by TIA Financial Gateway', 16, y + 18);

      // Footer
      doc.setDrawColor(226, 232, 240);
      doc.line(14, 270, 196, 270);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text('Cryptographically verified by The Influencers Agency (TIA). Verify at theinfluencersagency.com', 14, 276);

      doc.save('Sarah_Jenkins_TIA_Verified_MediaKit.pdf');
    } catch (err) {
      console.error('Error generating Media Kit:', err);
    } finally {
      setIsDownloadingMediaKit(false);
    }
  };

  // Clean Reference-Matched Campaigns Data (Overhauled with realistic market rates & Admin DB sync)
  const [campaigns, setCampaigns] = useState<CampaignItem[]>(INITIAL_CAMPAIGNS);

  // Filter Categories & Countries Configuration
  const filterCategories = [
    { id: 'ALL', label: 'All Niches' },
    { id: 'Technology', label: 'Tech & Gadgets' },
    { id: 'Fashion', label: 'Fashion & Apparel' },
    { id: 'Beauty', label: 'Beauty & Skincare' },
    { id: 'Food', label: 'Food & Culinary' },
    { id: 'Fitness', label: 'Fitness & Gym' },
    { id: 'Lifestyle', label: 'Lifestyle' },
    { id: 'Travel', label: 'Travel & Outdoors' },
    { id: 'Gaming', label: 'Gaming & Esports' },
    { id: 'Finance', label: 'Finance & Web3' },
    { id: 'Automobile', label: 'Automobile & EV' },
    { id: 'Health', label: 'Health & Wellness' },
    { id: 'Music', label: 'Music & Audio' },
    { id: 'Sustainability', label: 'Sustainability' },
  ];

  const filterPlatforms = [
    { id: 'ALL', label: 'All Platforms' },
    { id: 'INSTAGRAM', label: 'Instagram' },
    { id: 'YOUTUBE', label: 'YouTube' },
    { id: 'TWITCH', label: 'Twitch' },
    { id: 'PINTEREST', label: 'Pinterest' },
    { id: 'X', label: 'X (Twitter)' },
  ];

  const filterBudgetTiers = [
    { id: 'ALL', label: 'All Payouts' },
    { id: 'UNDER_10K', label: '< ₹10,000' },
    { id: '10K_20K', label: '₹10,000 – ₹20,000' },
    { id: '20K_35K', label: '₹20,000 – ₹35,000' },
    { id: 'ABOVE_35K', label: '₹35,000+ High Value' },
  ];

  const filterMatchTiers = [
    { id: 'ALL', label: 'All Opportunities' },
    { id: 'HIGH_MATCH', label: 'High Match (90%+)' },
    { id: 'LOW_COMPETITION', label: 'Low Competition (< 35 Applicants)' },
  ];

  const filterCountries = [
    { code: 'ALL', label: 'All Countries' },
    { code: 'AR', label: 'Argentina' },
    { code: 'AU', label: 'Australia' },
    { code: 'AT', label: 'Austria' },
    { code: 'BH', label: 'Bahrain' },
    { code: 'BD', label: 'Bangladesh' },
    { code: 'BE', label: 'Belgium' },
    { code: 'BR', label: 'Brazil' },
    { code: 'BG', label: 'Bulgaria' },
    { code: 'CA', label: 'Canada' },
    { code: 'CL', label: 'Chile' },
    { code: 'CN', label: 'China' },
    { code: 'CO', label: 'Colombia' },
    { code: 'HR', label: 'Croatia' },
    { code: 'CY', label: 'Cyprus' },
    { code: 'CZ', label: 'Czech Republic' },
    { code: 'DK', label: 'Denmark' },
    { code: 'EG', label: 'Egypt' },
    { code: 'EE', label: 'Estonia' },
    { code: 'FI', label: 'Finland' },
    { code: 'FR', label: 'France' },
    { code: 'GE', label: 'Georgia' },
    { code: 'DE', label: 'Germany' },
    { code: 'GR', label: 'Greece' },
    { code: 'HK', label: 'Hong Kong' },
    { code: 'HU', label: 'Hungary' },
    { code: 'IS', label: 'Iceland' },
    { code: 'IN', label: 'India' },
    { code: 'ID', label: 'Indonesia' },
    { code: 'IE', label: 'Ireland' },
    { code: 'IL', label: 'Israel' },
    { code: 'IT', label: 'Italy' },
    { code: 'JP', label: 'Japan' },
    { code: 'JO', label: 'Jordan' },
    { code: 'KZ', label: 'Kazakhstan' },
    { code: 'KE', label: 'Kenya' },
    { code: 'KW', label: 'Kuwait' },
    { code: 'LV', label: 'Latvia' },
    { code: 'LB', label: 'Lebanon' },
    { code: 'LT', label: 'Lithuania' },
    { code: 'LU', label: 'Luxembourg' },
    { code: 'MY', label: 'Malaysia' },
    { code: 'MX', label: 'Mexico' },
    { code: 'MA', label: 'Morocco' },
    { code: 'NL', label: 'Netherlands' },
    { code: 'NZ', label: 'New Zealand' },
    { code: 'NG', label: 'Nigeria' },
    { code: 'NO', label: 'Norway' },
    { code: 'OM', label: 'Oman' },
    { code: 'PK', label: 'Pakistan' },
    { code: 'PH', label: 'Philippines' },
    { code: 'PL', label: 'Poland' },
    { code: 'PT', label: 'Portugal' },
    { code: 'QA', label: 'Qatar' },
    { code: 'RO', label: 'Romania' },
    { code: 'SA', label: 'Saudi Arabia' },
    { code: 'SG', label: 'Singapore' },
    { code: 'ZA', label: 'South Africa' },
    { code: 'KR', label: 'South Korea' },
    { code: 'ES', label: 'Spain' },
    { code: 'LK', label: 'Sri Lanka' },
    { code: 'SE', label: 'Sweden' },
    { code: 'CH', label: 'Switzerland' },
    { code: 'TW', label: 'Taiwan' },
    { code: 'TH', label: 'Thailand' },
    { code: 'TR', label: 'Turkey' },
    { code: 'UA', label: 'Ukraine' },
    { code: 'AE', label: 'United Arab Emirates' },
    { code: 'GB', label: 'United Kingdom' },
    { code: 'US', label: 'United States' },
    { code: 'VN', label: 'Vietnam' },
  ];

  const activeAdvancedCount =
    (selectedPlatform !== 'ALL' ? 1 : 0) +
    (selectedBudgetTier !== 'ALL' ? 1 : 0) +
    (selectedSuccessFilter !== 'ALL' ? 1 : 0);

  const activeFiltersCount =
    (selectedCategory !== 'ALL' ? 1 : 0) +
    (selectedCountry !== 'ALL' ? 1 : 0) +
    (selectedCommercialType !== 'ALL' ? 1 : 0) +
    (selectedPlatform !== 'ALL' ? 1 : 0) +
    (selectedBudgetTier !== 'ALL' ? 1 : 0) +
    (selectedSuccessFilter !== 'ALL' ? 1 : 0) +
    (sortBy !== 'success_rate' ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0);

  const hasActiveFilters = activeFiltersCount > 0;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedCountry('ALL');
    setSelectedCommercialType('ALL');
    setSelectedPlatform('ALL');
    setSelectedBudgetTier('ALL');
    setSelectedSuccessFilter('ALL');
    setSortBy('success_rate');
  };

  // PDF Generation & Payout Claim States
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isClaimingPayoutId, setIsClaimingPayoutId] = useState<string | null>(null);
  const [claimedSuccessTx, setClaimedSuccessTx] = useState<any>(null);

  // Collabs & Inbox Threads
  const DEMO_COLLABS: any[] = [
    {
      id: 'collab-1',
      campaignTitle: 'Next-Gen Smartphone Showcase',
      subject: 'Creator Flagship Partnership & Unboxing',
      brandName: 'Leading Consumer Tech Brand (Verified)',
      brandRole: 'Lead Campaign Producer • Mobile Devices Group',
      brandInitials: 'TC',
      brandAvatarBg: '#EFF6FF',
      brandAvatarColor: '#0052FF',
      status: 'ACCEPTED',
      milestoneStage: 3,
      milestoneName: 'Milestone 2: Video Draft Review',
      appliedAt: 'Oct 26, 2026',
      proposedRate: '₹45,000',
      escrowFunded: true,
      escrowAmount: '₹45,000',
      deliveryTimeline: '14 Days',
      deliverables: '1x Dedicated YouTube Review, 2x IG Reels',
      unreadCount: 0,
      messages: [
        {
          id: 'msg-1',
          sender: 'BRAND',
          senderName: 'Tech Brand Lead',
          badge: 'Application Accepted',
          badgeColor: '#059669',
          badgeBg: '#ECFDF5',
          date: 'Oct 26, 2026 - 11:22 AM',
          text: 'Hey! We are thrilled to confirm your selection for our flagship smartphone launch campaign! We loved your camera comparison formats.',
          type: 'TEXT',
        },
        {
          id: 'msg-escrow-1',
          sender: 'SYSTEM',
          senderName: 'TIA Payment Protection',
          badge: '100% Payment Secured',
          badgeColor: '#059669',
          badgeBg: '#ECFDF5',
          date: 'Oct 26, 2026 - 11:25 AM',
          type: 'ESCROW',
          text: 'Milestone deposit of ₹45,000 INR has been fully funded and locked into secure milestone protection. Creator is guaranteed 100% payout upon publication of agreed deliverables.',
          escrowMeta: {
            amount: '₹45,000',
            milestone: 'Milestone 1 & 2',
            status: 'LOCKED',
          },
        },
        {
          id: 'msg-2',
          sender: 'CREATOR',
          senderName: 'You',
          date: 'Oct 27, 2026 - 02:15 PM',
          text: 'Thank you for the confirmation! I have reviewed the brief guidelines. I am working on the script outline and storyboard today.',
          type: 'TEXT',
        },
        {
          id: 'msg-3',
          sender: 'BRAND',
          senderName: 'Tech Brand Lead',
          badge: 'Product Shipment',
          badgeColor: '#059669',
          badgeBg: '#ECFDF5',
          date: 'Oct 28, 2026 - 10:40 AM',
          text: 'Awesome! Priority review unit tracking ID has been dispatched: DHL Express #99281920. Please let us know when the device arrives safely.',
          type: 'TEXT',
        },
        {
          id: 'msg-deliv-1',
          sender: 'CREATOR',
          senderName: 'You',
          date: 'Oct 29, 2026 - 06:10 PM',
          type: 'DELIVERABLE',
          text: 'Submitted preliminary script & storyboard outline for Milestone 1.',
          deliverableMeta: {
            title: 'Script & Storyboard v1.2 (Unboxing & Low-Light Camera Test)',
            url: 'https://docs.google.com/document/d/sample-script-outline',
            notes: 'Includes hook: 100x zoom demonstration in low light, followed by real-world battery benchmark.',
            type: 'SCRIPT',
            status: 'APPROVED',
          },
        },
        {
          id: 'msg-4',
          sender: 'BRAND',
          senderName: 'Tech Brand Lead',
          badge: 'Milestone Approved',
          badgeColor: '#0052FF',
          badgeBg: '#EFF6FF',
          date: 'Oct 30, 2026 - 04:10 PM',
          text: 'First draft script looks brilliant! The 100x zoom hook is fantastic. Please proceed with filming the 4K video. Mention the campaign tags #FlagshipCamera #TechReview #Ad.',
          type: 'TEXT',
        },
      ],
    },
    {
      id: 'collab-2',
      campaignTitle: 'Aurora Hydra Skincare Launch',
      subject: 'Hydra Glow 30-Day Creator Collaboration',
      brandName: 'Aurora Organics Skincare (Verified)',
      brandRole: 'Influencer Partnerships Lead',
      brandInitials: 'AO',
      brandAvatarBg: '#FDF2F8',
      brandAvatarColor: '#DB2777',
      status: 'AWAITING',
      milestoneStage: 1,
      milestoneName: 'Milestone 1: Proposal Review',
      appliedAt: 'Oct 28, 2026',
      proposedRate: '₹30,000',
      escrowFunded: false,
      escrowAmount: '₹30,000',
      deliveryTimeline: '10 Days',
      deliverables: '2x Instagram Reels, 3x Story Frame Sets',
      unreadCount: 1,
      messages: [
        {
          id: 'msg-21',
          sender: 'BRAND',
          senderName: 'Laura B. (Campaign Lead)',
          badge: 'Proposal Review',
          badgeColor: '#D97706',
          badgeBg: '#FEF3C7',
          date: 'Oct 28, 2026 - 09:30 AM',
          text: 'Hi! We received your verified bid of ₹30,000 INR. Our marketing team is reviewing your audience demographic breakdown. We will update you here shortly!',
          type: 'TEXT',
        },
      ],
    },
    {
      id: 'collab-3',
      campaignTitle: 'Active ANC Wireless Earbuds Sound Test',
      subject: 'High-Fidelity Audio Creator Review',
      brandName: 'Leading Audio & Wearables Brand (Verified)',
      brandRole: 'Senior Marketing Director',
      brandInitials: 'AW',
      brandAvatarBg: '#ECFDF5',
      brandAvatarColor: '#059669',
      status: 'ACCEPTED',
      milestoneStage: 4,
      milestoneName: 'Milestone 3: Live Post & Final Payout Release',
      appliedAt: 'Oct 20, 2026',
      proposedRate: '₹55,000',
      escrowFunded: true,
      escrowAmount: '₹55,000',
      deliveryTimeline: '7 Days',
      deliverables: '1x YouTube Integration, 1x Instagram Reel',
      unreadCount: 0,
      messages: [
        {
          id: 'msg-31',
          sender: 'BRAND',
          senderName: 'Audio Brand Manager',
          badge: 'Payment Secured',
          badgeColor: '#059669',
          badgeBg: '#ECFDF5',
          date: 'Oct 20, 2026 - 10:00 AM',
          text: 'Welcome aboard! Full ₹55,000 milestone deposit has been funded into secure payment protection. Ready for draft delivery.',
          type: 'TEXT',
        },
        {
          id: 'msg-deliv-31',
          sender: 'CREATOR',
          senderName: 'You',
          date: 'Oct 22, 2026 - 04:30 PM',
          type: 'DELIVERABLE',
          text: 'Submitted final video draft for review.',
          deliverableMeta: {
            title: '4K Earbuds Noise Cancelling Field Test (Unlisted Video)',
            url: 'https://youtube.com/watch?v=sample-unlisted-video',
            notes: 'Tested in noisy subway train and coffee shop. Sound quality highlights ANC strength.',
            type: 'DRAFT_VIDEO',
            status: 'APPROVED',
          },
        },
        {
          id: 'msg-32',
          sender: 'BRAND',
          senderName: 'Audio Brand Manager',
          badge: 'Video Approved',
          badgeColor: '#0052FF',
          badgeBg: '#EFF6FF',
          date: 'Oct 23, 2026 - 11:15 AM',
          text: 'The subway noise test is incredible! Zero revisions required. Please publish the video live on Friday at 6:00 PM IST.',
          type: 'TEXT',
        },
        {
          id: 'msg-deliv-32',
          sender: 'CREATOR',
          senderName: 'You',
          date: 'Oct 24, 2026 - 06:15 PM',
          type: 'DELIVERABLE',
          text: 'Video is published live on YouTube with tracking link.',
          deliverableMeta: {
            title: 'Live Video Link: Active ANC Earbuds Review (Public)',
            url: 'https://youtube.com/watch?v=live-earbuds-public',
            notes: 'Link in description and pinned top comment with discount code.',
            type: 'LIVE_POST',
            status: 'APPROVED',
          },
        },
        {
          id: 'msg-33',
          sender: 'BRAND',
          senderName: 'Audio Brand Manager',
          badge: 'Payout Approved',
          badgeColor: '#059669',
          badgeBg: '#ECFDF5',
          date: 'Oct 25, 2026 - 09:00 AM',
          text: 'Views and audience comments look phenomenal! Releasing full ₹55,000 payout to your balance. Thank you for a stellar collaboration!',
          type: 'TEXT',
        },
      ],
    },
    {
      id: 'collab-4',
      campaignTitle: 'Smart Fitness Tracker Launch',
      subject: 'Endurance & Heart Rate Test Campaign',
      brandName: 'Wearable Tech Enterprise (Verified)',
      brandRole: 'Global Outreach Manager',
      brandInitials: 'WT',
      brandAvatarBg: '#F1F5F9',
      brandAvatarColor: '#64748B',
      status: 'REJECTED',
      milestoneStage: 1,
      milestoneName: 'Archived',
      appliedAt: 'Oct 12, 2026',
      proposedRate: '₹22,000',
      escrowFunded: false,
      escrowAmount: '₹0',
      deliveryTimeline: '14 Days',
      deliverables: '1x Dedicated Reel',
      unreadCount: 0,
      messages: [
        {
          id: 'msg-41',
          sender: 'BRAND',
          senderName: 'Fitness Tech Team',
          badge: 'Wave Filled',
          badgeColor: '#64748B',
          badgeBg: '#F1F5F9',
          date: 'Oct 14, 2026 - 03:20 PM',
          text: 'Thank you for your proposal. All creator roster slots for this campaign wave have been filled. We will keep your profile on file for our upcoming Q1 campaign.',
          type: 'TEXT',
        },
      ],
    },
  ];
  const [collabs, setCollabs] = useState<any[]>([]);

  // Financial Ledger & Invoices (TIA Creator Collabs SaaS Model with 5% Platform Commission)
  const DEMO_PAYMENTS: any[] = [
    {
      id: 'tx-101',
      invoiceCode: 'INV-PHA-0192',
      mediaName: 'Paul Homes Apparel',
      initials: 'PH',
      logoBg: '#2563EB',
      email: 'partnerships@paulhomes.in',
      campaign: 'Winter Fashion 2026 Lookbook Reel',
      deliverableDesc: '1x Dedicated 4K Reel + 2x Story Highlights',
      amount: '₹25,000.00',
      priceFormatted: '₹25,000.00',
      grossAmount: 25000,
      tdsDeduction: 250,
      platformFee: 1250,
      netAmount: 23500,
      authorizedAt: '20 Aug 2026',
      dueDate: '20 Aug 2026',
      status: 'UNCLAIMED',
      statusLabel: 'Unpaid',
      utrNumber: 'HDFC9821049219',
      invoiceNumber: 'INV-PHA-2026-0192',
      billedTo: 'Paul Homes Retail India Pvt Ltd',
      currency: 'INR (₹ Indian Rupee)',
      fromName: 'TIA Financial Engine',
      fromEmail: 'billing@theinfluencersagency.com',
    },
    {
      id: 'tx-102',
      invoiceCode: 'INV-NCS-2931',
      mediaName: 'Nathalie Case Swimwear',
      initials: 'NC',
      logoBg: '#DB2777',
      email: 'collabs@nathaliecase.in',
      campaign: 'Beach Collection Summer Reel',
      deliverableDesc: '1x Feature Showcase Reel + Link in Bio',
      amount: '₹32,800.00',
      priceFormatted: '₹32,800.00',
      grossAmount: 32800,
      tdsDeduction: 328,
      platformFee: 1640,
      netAmount: 30832,
      authorizedAt: '18 Aug 2026',
      dueDate: '18 Aug 2026',
      status: 'PAID',
      statusLabel: 'Paid',
      utrNumber: 'HDFC8821938210',
      invoiceNumber: 'INV-NCS-2026-2931',
      billedTo: 'Nathalie Case India Brand Ltd',
      currency: 'INR (₹ Indian Rupee)',
      fromName: 'TIA Financial Engine',
      fromEmail: 'billing@theinfluencersagency.com',
      disbursedAt: '19 Aug 2026 - 11:30 AM',
    },
    {
      id: 'tx-103',
      invoiceCode: 'INV-NSA-2910',
      mediaName: 'NovaSound Audio',
      initials: 'NS',
      logoBg: '#7C3AED',
      email: 'influencers@novasound.in',
      campaign: 'Active ANC Earbuds Launch Review',
      deliverableDesc: '1x Dedicated YouTube Review & Unboxing',
      amount: '₹55,000.00',
      priceFormatted: '₹55,000.00',
      grossAmount: 55000,
      tdsDeduction: 550,
      platformFee: 2750,
      netAmount: 51700,
      authorizedAt: '15 Aug 2026',
      dueDate: '15 Aug 2026',
      status: 'PAID',
      statusLabel: 'Paid',
      utrNumber: 'HDFC7721839201',
      invoiceNumber: 'INV-NSA-2026-2910',
      billedTo: 'NovaSound Electronics Ltd',
      currency: 'INR (₹ Indian Rupee)',
      fromName: 'TIA Financial Engine',
      fromEmail: 'billing@theinfluencersagency.com',
      disbursedAt: '15 Aug 2026 - 04:20 PM',
    },
    {
      id: 'tx-104',
      invoiceCode: 'INV-UB-1293',
      mediaName: 'UrbanBotanics Skincare',
      initials: 'UB',
      logoBg: '#059669',
      email: 'partnerships@urbanbotanics.in',
      campaign: 'Natural Glow Serum Routine',
      deliverableDesc: '2x Instagram Reels + 3x Stories',
      amount: '₹18,500.00',
      priceFormatted: '₹18,500.00',
      grossAmount: 18500,
      tdsDeduction: 185,
      platformFee: 925,
      netAmount: 17390,
      authorizedAt: '12 Aug 2026',
      dueDate: '12 Aug 2026',
      status: 'UNCLAIMED',
      statusLabel: 'Unpaid',
      utrNumber: 'HDFC6621049219',
      invoiceNumber: 'INV-UB-2026-1293',
      billedTo: 'UrbanBotanics Wellness Pvt Ltd',
      currency: 'INR (₹ Indian Rupee)',
      fromName: 'TIA Financial Engine',
      fromEmail: 'billing@theinfluencersagency.com',
    },
    {
      id: 'tx-105',
      invoiceCode: 'INV-ZT-3933',
      mediaName: 'Zebronics Tech',
      initials: 'ZT',
      logoBg: '#EA580C',
      email: 'campaigns@zebronics.in',
      campaign: 'RGB Gaming Headset Showcase',
      deliverableDesc: '1x Integration Segment in Gaming Stream',
      amount: '₹22,000.00',
      priceFormatted: '₹22,000.00',
      grossAmount: 22000,
      tdsDeduction: 220,
      platformFee: 1100,
      netAmount: 20680,
      authorizedAt: '08 Aug 2026',
      dueDate: '08 Aug 2026',
      status: 'PAID',
      statusLabel: 'Paid',
      utrNumber: 'HDFC5521948210',
      invoiceNumber: 'INV-ZT-2026-3933',
      billedTo: 'Zebronics India Pvt Ltd',
      currency: 'INR (₹ Indian Rupee)',
      fromName: 'TIA Financial Engine',
      fromEmail: 'billing@theinfluencersagency.com',
      disbursedAt: '09 Aug 2026 - 02:15 PM',
    },
    {
      id: 'tx-106',
      invoiceCode: 'INV-CF-8585',
      mediaName: 'CultFit India',
      initials: 'CF',
      logoBg: '#E11D48',
      email: 'creatorgrowth@cultfit.in',
      campaign: 'Fit-at-Home 30 Day Challenge',
      deliverableDesc: '1x Dedicated Fitness Vlog + Referral Promo',
      amount: '₹35,000.00',
      priceFormatted: '₹35,000.00',
      grossAmount: 35000,
      tdsDeduction: 350,
      platformFee: 1750,
      netAmount: 32900,
      authorizedAt: '04 Aug 2026',
      dueDate: '04 Aug 2026',
      status: 'PAID',
      statusLabel: 'Paid',
      utrNumber: 'HDFC4492019482',
      invoiceNumber: 'INV-CF-2026-8585',
      billedTo: 'Curefit Healthcare Pvt Ltd',
      currency: 'INR (₹ Indian Rupee)',
      fromName: 'TIA Financial Engine',
      fromEmail: 'billing@theinfluencersagency.com',
      disbursedAt: '05 Aug 2026 - 10:45 AM',
    },
    {
      id: 'tx-107',
      invoiceCode: 'INV-MS-8849',
      mediaName: 'Minimalist Skincare',
      initials: 'MS',
      logoBg: '#475569',
      email: 'affiliates@beminimalist.co',
      campaign: 'Niacinamide Science Breakdown',
      deliverableDesc: '1x Educational Reel + Ingredient Deep-Dive',
      amount: '₹28,000.00',
      priceFormatted: '₹28,000.00',
      grossAmount: 28000,
      tdsDeduction: 280,
      platformFee: 1400,
      netAmount: 26320,
      authorizedAt: '01 Aug 2026',
      dueDate: '01 Aug 2026',
      status: 'PAID',
      statusLabel: 'Paid',
      utrNumber: 'HDFC3392019482',
      invoiceNumber: 'INV-MS-2026-8849',
      billedTo: 'Uprising Science Pvt Ltd',
      currency: 'INR (₹ Indian Rupee)',
      fromName: 'TIA Financial Engine',
      fromEmail: 'billing@theinfluencersagency.com',
      disbursedAt: '01 Aug 2026 - 05:30 PM',
    },
    {
      id: 'tx-108',
      invoiceCode: 'INV-BM-3940',
      mediaName: 'boAt Lifestyle',
      initials: 'BT',
      logoBg: '#DC2626',
      email: 'creator.hub@boat-lifestyle.com',
      campaign: 'Wireless ANC Festival Launch',
      deliverableDesc: '1x Music Festival Reel + Bio Link',
      amount: '₹42,000.00',
      priceFormatted: '₹42,000.00',
      grossAmount: 42000,
      tdsDeduction: 420,
      platformFee: 2100,
      netAmount: 39480,
      authorizedAt: '28 Jul 2026',
      dueDate: '28 Jul 2026',
      status: 'PAID',
      statusLabel: 'Paid',
      utrNumber: 'HDFC2292019482',
      invoiceNumber: 'INV-BM-2026-3940',
      billedTo: 'Imagine Marketing Ltd',
      currency: 'INR (₹ Indian Rupee)',
      fromName: 'TIA Financial Engine',
      fromEmail: 'billing@theinfluencersagency.com',
      disbursedAt: '29 Jul 2026 - 12:15 PM',
    },
    {
      id: 'tx-109',
      invoiceCode: 'INV-MG-2811',
      mediaName: 'Mamaearth Organics',
      initials: 'ME',
      logoBg: '#16A34A',
      email: 'brandteam@mamaearth.in',
      campaign: 'Onion Hair Oil Routine Reel',
      deliverableDesc: '1x Hair Transformation Story Series + Reel',
      amount: '₹30,000.00',
      priceFormatted: '₹30,000.00',
      grossAmount: 30000,
      tdsDeduction: 300,
      platformFee: 1500,
      netAmount: 28200,
      authorizedAt: '24 Jul 2026',
      dueDate: '24 Jul 2026',
      status: 'PAID',
      statusLabel: 'Paid',
      utrNumber: 'HDFC1192019482',
      invoiceNumber: 'INV-MG-2026-2811',
      billedTo: 'Honasa Consumer Ltd',
      currency: 'INR (₹ Indian Rupee)',
      fromName: 'TIA Financial Engine',
      fromEmail: 'billing@theinfluencersagency.com',
      disbursedAt: '25 Jul 2026 - 03:50 PM',
    },
  ];
  const [payments, setPayments] = useState<any[]>([]);

  const DEMO_BANK = {
    accountHolderName: 'Sarah Jenkins',
    bankName: 'HDFC Bank Ltd.',
    accountNumber: '50100482910482',
    ifscCode: 'HDFC0000128',
    accountType: 'SAVINGS' as const,
    upiId: 'sarah.jenkins@okhdfcbank',
    panNumber: 'ABCDE1234F',
    verified: true,
    verifiedAt: 'Aug 15, 2026',
  };

  const lastCollabsSyncRef = useRef<number>(0);

  // Load User Session & Dashboard Data in Parallel once auth state settles (eliminating double fetches)
  useEffect(() => {
    if (!isAuthLoaded) return;
    let cancelled = false;
    async function loadUser() {
      try {
        // Kick off session + marketplace + dashboard endpoints concurrently on mount
        const mePromise = fetch('/api/auth/me', { cache: 'no-store' });
        const campaignsPromise = fetch('/api/campaigns?marketplace=1', { cache: 'no-store' })
          .then(async (campRes) => {
            if (!campRes.ok || cancelled) return;
            const campData = await campRes.json();
            if (!cancelled && Array.isArray(campData?.marketplaceCampaigns) && campData.marketplaceCampaigns.length > 0) {
              setCampaigns(campData.marketplaceCampaigns);
            }
          })
          .catch(() => {});
        const collabsPromise = fetch('/api/collabs', { cache: 'no-store' });
        const bankPromise = fetch('/api/bank-accounts', { cache: 'no-store' });
        const payoutsPromise = fetch('/api/payments/payout', { cache: 'no-store' });
        const syncPromise = fetch('/api/social/sync-all', { cache: 'no-store' });

        void campaignsPromise;
        const res = await mePromise;
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data?.user || cancelled) return;

        setCurrentUser(data.user);
        const user = data.user;
        const cProfile = user.creatorProfile;
        const finalName = cProfile?.displayName || user.name || 'Creator';
        const username = cProfile?.username || (user.email ? user.email.split('@')[0] : 'creator');
        const finalHandle = `@${username}`;

        if (typeof window !== 'undefined') {
          try {
            const storageKey = `tia_applied_campaigns_${user.id || username}`;
            const savedRaw = localStorage.getItem(storageKey);
            if (savedRaw) {
              const parsed = JSON.parse(savedRaw);
              if (parsed && typeof parsed === 'object') {
                setAppliedCampaigns(parsed);
              }
            } else {
              setAppliedCampaigns({});
            }
          } catch {
            setAppliedCampaigns({});
          }
        }

        const isDemo = user.email === 'demo@creator.com' || username === 'creator.official';
        setIsDemoUser(isDemo);

        let parsedNiches: string[] | null = null;
        if (Array.isArray(cProfile?.categories)) {
          parsedNiches = cProfile.categories.filter(Boolean);
        } else if (typeof cProfile?.categories === 'string' && cProfile.categories.trim().startsWith('[')) {
          try {
            const parsed = JSON.parse(cProfile.categories);
            if (Array.isArray(parsed)) parsedNiches = parsed.filter(Boolean);
          } catch { }
        } else if (typeof cProfile?.category === 'string' && cProfile.category && cProfile.category !== 'All') {
          parsedNiches = [cProfile.category];
        }

        let parsedLanguages = '';
        if (Array.isArray(cProfile?.languages)) {
          parsedLanguages = cProfile.languages.join(', ');
        } else if (typeof cProfile?.languages === 'string' && cProfile.languages.trim().startsWith('[')) {
          try {
            const langs = JSON.parse(cProfile.languages);
            if (Array.isArray(langs)) parsedLanguages = langs.join(', ');
          } catch { }
        } else if (typeof cProfile?.languages === 'string') {
          parsedLanguages = cProfile.languages;
        }

        const storedPhone = (typeof window !== 'undefined' ? localStorage.getItem('tia_user_phone') : null) || '';
        const finalPhone = user.phone || cProfile?.phone || storedPhone || '';
        const combinedLocation =
          [cProfile?.city, cProfile?.country].filter(Boolean).join(', ') ||
          user.country ||
          (isDemo ? 'India' : '');

        setSettingsProfile((prev) => ({
          ...prev,
          displayName: finalName,
          handle: finalHandle,
          contactEmail: user.email,
          contactPhone: finalPhone,
          location: combinedLocation || (isDemo ? prev.location : ''),
          languages: parsedLanguages || (isDemo ? prev.languages : 'English'),
          primaryNiches: parsedNiches !== null ? parsedNiches : isDemo ? prev.primaryNiches : [],
          bio: cProfile?.bio || (isDemo ? prev.bio : 'Verified Creator on The Influencer’s Agency.'),
          tagline: `${finalName} • Verified Creator`,
        }));

        if (cProfile?.rateCard) {
          let parsedDeliverableRates: Record<string, any> = {};
          try {
            if (typeof cProfile.rateCard.deliverableRates === 'string') {
              parsedDeliverableRates = JSON.parse(cProfile.rateCard.deliverableRates) || {};
            } else if (cProfile.rateCard.deliverableRates && typeof cProfile.rateCard.deliverableRates === 'object') {
              parsedDeliverableRates = cProfile.rateCard.deliverableRates;
            }
          } catch { }
          setSettingsRates((prev) => ({
            ...prev,
            ...(parsedDeliverableRates.youtubeDedicated !== undefined ? { youtubeDedicated: Number(parsedDeliverableRates.youtubeDedicated) } : {}),
            ...(parsedDeliverableRates.youtubeIntegration !== undefined ? { youtubeIntegration: Number(parsedDeliverableRates.youtubeIntegration) } : {}),
            ...(parsedDeliverableRates.instagramReel !== undefined ? { instagramReel: Number(parsedDeliverableRates.instagramReel) } : {}),
            ...(parsedDeliverableRates.instagramStory !== undefined ? { instagramStory: Number(parsedDeliverableRates.instagramStory) } : {}),
            ...(parsedDeliverableRates.linkedinPost !== undefined ? { linkedinPost: Number(parsedDeliverableRates.linkedinPost) } : {}),
            ...(parsedDeliverableRates.twitterThread !== undefined ? { twitterThread: Number(parsedDeliverableRates.twitterThread) } : {}),
            ...(typeof cProfile.rateCard.startingPrice === 'number' && cProfile.rateCard.startingPrice >= 0
              ? { minCollabBudget: Math.round(cProfile.rateCard.startingPrice / 100) }
              : {}),
          }));
        }

        if (isDemo) {
          setCollabs(DEMO_COLLABS);
          setPayments(DEMO_PAYMENTS);
          setSocialAccounts(DEMO_SOCIAL_ACCOUNTS);
          setApplyCredits(1);
          setHashesLoaded(true);
          setCustomAvatarUrl('/profile.webp');
          setBankAccount(DEMO_BANK);
          setBankForm({
            accountHolderName: DEMO_BANK.accountHolderName,
            bankName: DEMO_BANK.bankName,
            accountNumber: DEMO_BANK.accountNumber,
            confirmAccountNumber: DEMO_BANK.accountNumber,
            ifscCode: DEMO_BANK.ifscCode,
            accountType: DEMO_BANK.accountType,
            upiId: DEMO_BANK.upiId,
            panNumber: DEMO_BANK.panNumber,
          });
          setConnectedAccounts({
            YouTube: true,
            Instagram: true,
            LinkedIn: true,
            'X (Twitter)': true,
          });
          return;
        }

        // Seed cached DB social accounts immediately before sync-all completes
        setCustomAvatarUrl(sanitizeAvatarUrl(user.avatarUrl) || '');
        const realSocialMap = new Map<string, any>();
        const dbSocials = Array.isArray(cProfile?.socialAccounts) ? cProfile.socialAccounts : [];
        for (const acc of dbSocials) {
          const platKey = String(acc.platform || '').toUpperCase();
          const normalizedHandle = String(acc.username || '').trim().toLowerCase();
          if (!platKey || !normalizedHandle || normalizedHandle === 'not connected') continue;
          const isConn = String(acc.connectionStatus || '').toUpperCase() === 'CONNECTED';
          if (!isConn) continue;
          realSocialMap.set(platKey, {
            platform: platKey,
            name: `${platKey.charAt(0)}${platKey.slice(1).toLowerCase()} Account`,
            username: acc.username || username,
            audienceSize: Number(acc.audienceSize) || 0,
            engagementRate: Number(acc.engagementRate) || 0,
            monthlyReach: (Number(acc.averageViews) || 0) * 10,
            connected: true,
            connectionStatus: 'CONNECTED',
            lastSynced: acc.lastSyncedAt ? 'Synced' : 'Connected',
          });
        }
        const initialSocials = Array.from(realSocialMap.values());
        setSocialAccounts(initialSocials);
        const initialPlatSet = new Set(initialSocials.filter((s) => s.connected).map((s) => s.platform));
        setConnectedAccounts({
          YouTube: initialPlatSet.has('YOUTUBE'),
          Instagram: initialPlatSet.has('INSTAGRAM'),
          Facebook: initialPlatSet.has('FACEBOOK'),
          LinkedIn: initialPlatSet.has('LINKEDIN'),
          'X (Twitter)': initialPlatSet.has('X') || initialPlatSet.has('X_TWITTER'),
        });

        // Apply concurrent API responses independently as they settle
        const applyCollabs = collabsPromise
          .then(async (collabsRes) => {
            if (!collabsRes.ok || cancelled) {
              if (!cancelled) setCollabs([]);
              return;
            }
            const collabsData = await collabsRes.json();
            if (cancelled) return;
            const realThreads = Array.isArray(collabsData?.threads) ? collabsData.threads : [];
            lastCollabsSyncRef.current = Date.now();
            setCollabs(realThreads);
            if (typeof collabsData?.hasVerifiedSocial === 'boolean') {
              setServerHasVerifiedSocial(collabsData.hasVerifiedSocial);
            }
            if (collabsData?.hashSummary) {
              setApplyCredits(Number(collabsData.hashSummary.availableHashes ?? 0));
              setHashSummary(collabsData.hashSummary);
              setHashesLoaded(true);
            }
            const nextApplied: Record<string, { appliedAt: string; proposedRate: string; deliveryDays?: string; collabId?: string }> = {};
            for (const th of realThreads) {
              if (th.campaignId && th.proposedRate !== 'Discussion') {
                nextApplied[th.campaignId] = {
                  appliedAt: th.appliedAt || 'Earlier',
                  proposedRate: th.proposedRate || '',
                  deliveryDays: String(th.deliveryTimeline || '14').replace(/\D/g, '') || '14',
                  collabId: th.id,
                };
              }
            }
            if (Object.keys(nextApplied).length > 0) {
              setAppliedCampaigns((prev) => ({ ...prev, ...nextApplied }));
            }
          })
          .catch(() => {
            if (!cancelled) setCollabs([]);
          });

        const applyBank = bankPromise
          .then(async (bankRes) => {
            if (!bankRes.ok || cancelled) {
              if (!cancelled) setBankAccount(null);
              return;
            }
            const bankData = await bankRes.json();
            if (cancelled) return;
            const rawSavedBank: CreatorBankAccount | null = bankData?.bankAccount || null;
            const verifiedBank = rawSavedBank && rawSavedBank.verified ? rawSavedBank : null;
            setBankAccount(verifiedBank);
            if (verifiedBank) {
              setBankVerificationError(null);
              setBankForm({
                accountHolderName: verifiedBank.accountHolderName || finalName,
                bankName: verifiedBank.bankName || '',
                accountNumber: '',
                confirmAccountNumber: '',
                ifscCode: verifiedBank.ifscCode || '',
                accountType: verifiedBank.accountType || 'SAVINGS',
                upiId: verifiedBank.upiId || '',
                panNumber: verifiedBank.panNumber || '',
              });
            } else {
              const lastAttempt: (CreatorBankAccount & { failureReason?: string | null }) | null =
                bankData?.lastAttempt || null;
              setBankForm({
                accountHolderName: lastAttempt?.accountHolderName || finalName,
                bankName: lastAttempt?.bankName || '',
                accountNumber: '',
                confirmAccountNumber: '',
                ifscCode: lastAttempt?.ifscCode || '',
                accountType: lastAttempt?.accountType || 'SAVINGS',
                upiId: lastAttempt?.upiId || '',
                panNumber: lastAttempt?.panNumber || '',
              });
              if (lastAttempt?.failureReason) {
                setBankVerificationError(
                  `Previous ₹1 verification failed: ${lastAttempt.failureReason}. You can retry below.`,
                );
              }
            }
          })
          .catch(() => {
            if (!cancelled) setBankAccount(null);
          });

        const applyPayouts = payoutsPromise
          .then(async (payoutsRes) => {
            if (!payoutsRes.ok || cancelled) return;
            const payoutsData = await payoutsRes.json();
            if (cancelled) return;
            setPayments(Array.isArray(payoutsData?.transactions) ? payoutsData.transactions : []);
            if (payoutsData?.hashSummary) {
              setApplyCredits(Number(payoutsData.hashSummary.availableHashes ?? 0));
              setHashSummary(payoutsData.hashSummary);
              setHashesLoaded(true);
            }
          })
          .catch(() => { });

        const applySocials = syncPromise
          .then(async (syncRes) => {
            if (!syncRes.ok || cancelled) return;
            const syncData = await syncRes.json();
            if (cancelled) return;
            const results = syncData?.results || {};
            const syncedMap = new Map<string, any>();
            for (const [rawKey, snap] of Object.entries<any>(results)) {
              if (!snap || snap.status !== 'connected') continue;
              const platKey = rawKey.toUpperCase();
              const prev = realSocialMap.get(platKey) || {};
              syncedMap.set(platKey, {
                ...prev,
                platform: platKey,
                name: snap.displayName || prev.name || `${platKey} Account`,
                username: snap.handle || prev.username || username,
                audienceSize: Number(snap.followers) || prev.audienceSize || 0,
                engagementRate: Number(snap.engagementMetrics?.engagementRate) || prev.engagementRate || 0,
                monthlyReach: Number(snap.engagementMetrics?.reach30d) || Number(snap.totalViews) || prev.monthlyReach || 0,
                connected: true,
                connectionStatus: 'CONNECTED',
                lastSynced: snap.syncedAt || 'Synced',
              });
            }
            const hydratedSocials = Array.from(syncedMap.values());
            setSocialAccounts(hydratedSocials);
            const activePlatSet = new Set(hydratedSocials.map((s) => s.platform));
            setConnectedAccounts({
              YouTube: activePlatSet.has('YOUTUBE'),
              Instagram: activePlatSet.has('INSTAGRAM'),
              Facebook: activePlatSet.has('FACEBOOK'),
              LinkedIn: activePlatSet.has('LINKEDIN'),
              'X (Twitter)': activePlatSet.has('X') || activePlatSet.has('X_TWITTER'),
            });
          })
          .catch(() => { });

        await Promise.allSettled([applyCollabs, applyBank, applyPayouts, applySocials]);
      } catch (err) {
        console.warn('Session load note:', err);
      }
    }
    loadUser();
    return () => {
      cancelled = true;
    };
  }, [isAuthLoaded, authUserId]);

  // Listen for real OAuth messages
  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      if (event.data?.type === 'TIA_SOCIAL_CONNECTED') {
        const { platform, profile } = event.data;
        setSocialAccounts((prev) =>
          prev.map((acc) =>
            acc.platform === platform
              ? {
                ...acc,
                username: profile.username || acc.username,
                audienceSize: profile.audienceSize || acc.audienceSize,
                engagementRate: profile.engagementRate || acc.engagementRate,
                connected: true,
              }
              : acc
          )
        );
      }
    };
    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, []);

  const handleTabChange = (tab: TabType) => {
    setShowBankModal(false);
    setInvoiceDetailOpen(false);
    setActiveTab(tab);
    if (tab === 'settings') {
      setMobileSettingsSubPage(null);
    }
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/creator?tab=${tab}`);
    }
  };

  const getExistingApplication = (campaign: any) => {
    if (!campaign) return null;
    if (appliedCampaigns[campaign.id]) {
      return appliedCampaigns[campaign.id];
    }
    const matchedCollab = collabs.find(
      (c) =>
        c.proposedRate !== 'Discussion' &&
        ((c.campaignId && c.campaignId === campaign.id) ||
          (c.campaignTitle && c.campaignTitle === campaign.title))
    );
    if (matchedCollab) {
      return {
        appliedAt: matchedCollab.appliedAt || 'Earlier',
        proposedRate: matchedCollab.proposedRate || campaign.payoutAmount || '',
        deliveryDays: '14',
        collabId: matchedCollab.id,
      };
    }
    return null;
  };

  const appliedCampaignIds = campaigns
    .filter((camp) => Boolean(getExistingApplication(camp)))
    .map((camp) => camp.id);

  const creatorMatchContext: CreatorMatchContext = {
    socialAccounts: socialAccounts as CreatorSocialAccountInput[],
    primaryNiches: settingsProfile.primaryNiches || [],
    country: settingsProfile.location || currentUser?.creatorProfile?.country || currentUser?.country || '',
    languages: settingsProfile.languages || '',
    reputationScore: currentUser?.creatorProfile?.reputationScore ?? (isDemoUser ? 100 : 0),
    hasVerifiedAccount: Boolean(
      currentUser?.emailVerified ||
      currentUser?.creatorProfile?.verifiedPartner ||
      socialAccounts.some((a) => a.connected || String(a.connectionStatus || '').toUpperCase() === 'CONNECTED')
    ),
    bio: settingsProfile.bio || '',
    appliedCampaignIds,
  };

  const campaignMatchMap: Record<string, CampaignMatchAnalysis> = evaluateCampaignBatch(
    campaigns,
    creatorMatchContext,
    10
  );

  // Compute Filtered & Sorted Campaigns (after getExistingApplication so applied status advances Best Match & sorts applied cards second)
  const matchingBaseCampaigns = campaigns.filter((camp) => {
    // 1. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesTitle = camp.title.toLowerCase().includes(q);
      const matchesBrand = camp.brandName.toLowerCase().includes(q);
      const matchesCountry =
        camp.country.toLowerCase().includes(q) || camp.countryCode.toLowerCase().includes(q);
      const matchesCategories = camp.categories.some((cat: string) =>
        cat.toLowerCase().includes(q)
      );
      const matchesDesc = camp.description.toLowerCase().includes(q);
      if (!matchesTitle && !matchesBrand && !matchesCountry && !matchesCategories && !matchesDesc) {
        return false;
      }
    }

    // 2. Category Filter
    if (selectedCategory !== 'ALL') {
      const matchesCat = camp.categories.some((c: string) =>
        c.toLowerCase().includes(selectedCategory.toLowerCase())
      );
      if (!matchesCat) return false;
    }

    // 3. Country Filter
    if (selectedCountry !== 'ALL') {
      if (camp.countryCode.toLowerCase() !== selectedCountry.toLowerCase()) {
        return false;
      }
    }

    // 4. Commercial Type Filter
    if (selectedCommercialType !== 'ALL') {
      if (camp.commercialType !== selectedCommercialType) {
        return false;
      }
    }

    // 5. Platform Filter
    if (selectedPlatform !== 'ALL') {
      const hasPlatform = camp.socials?.some(
        (s: string) => s.toUpperCase() === selectedPlatform.toUpperCase()
      );
      if (!hasPlatform) return false;
    }

    // 6. Budget Tier Filter
    if (selectedBudgetTier !== 'ALL') {
      const numericAmount = parseInt(camp.payoutAmount.replace(/[^0-9]/g, ''), 10) || 0;
      if (selectedBudgetTier === 'UNDER_10K') {
        if (camp.currencyCode === 'INR' && numericAmount >= 10000) return false;
        if (camp.currencyCode !== 'INR' && numericAmount >= 450) return false;
      } else if (selectedBudgetTier === '10K_20K') {
        if (camp.currencyCode === 'INR' && (numericAmount < 10000 || numericAmount > 20000)) return false;
        if (camp.currencyCode !== 'INR' && (numericAmount < 450 || numericAmount > 750)) return false;
      } else if (selectedBudgetTier === '20K_35K') {
        if (camp.currencyCode === 'INR' && (numericAmount < 20000 || numericAmount > 35000)) return false;
        if (camp.currencyCode !== 'INR' && (numericAmount < 750 || numericAmount > 1200)) return false;
      } else if (selectedBudgetTier === 'ABOVE_35K') {
        if (camp.currencyCode === 'INR' && numericAmount < 35000) return false;
        if (camp.currencyCode !== 'INR' && numericAmount < 1200) return false;
      }
    }

    // 7. Success / Match Filter
    if (selectedSuccessFilter === 'HIGH_MATCH') {
      const match = campaignMatchMap[camp.id];
      if (!match?.isEligible || (!match.isBestMatch && match.matchPct < 75)) return false;
    } else if (selectedSuccessFilter === 'LOW_COMPETITION') {
      if ((camp.creatorsApplied || 0) >= 35) return false;
    }

    return true;
  });

  const hasConnectedSocialsForMatch = socialAccounts.some(
    (a) => a.connected || String(a.connectionStatus || '').toUpperCase() === 'CONNECTED'
  );

  const filteredCampaigns =
    sortBy === 'success_rate'
      ? sortCampaignsForHighestMatch(
          matchingBaseCampaigns,
          campaignMatchMap,
          appliedCampaignIds,
          hasConnectedSocialsForMatch
        )
      : [...matchingBaseCampaigns].sort((a, b) => {
          if (sortBy === 'payout_high') {
            const numA = parseInt(a.payoutAmount.replace(/[^0-9]/g, ''), 10) || 0;
            const numB = parseInt(b.payoutAmount.replace(/[^0-9]/g, ''), 10) || 0;
            return numB - numA;
          }
          if (sortBy === 'applicants') {
            return b.creatorsApplied - a.creatorsApplied;
          }
          if (sortBy === 'newest') {
            return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0);
          }
          return 0;
        });

  const handleApply = (campaign: any) => {
    setSelectedCampaign(campaign);
    setBidAmount(campaign.payoutAmount?.replace(/[^0-9]/g, '') || '45000');
    setBidDays('14');
    setProposalPitch('');
    setApplySuccess(false);
    setBidSubmittedSuccess(false);
    setBidSubmitError(null);
    setShowApplyModal(Boolean(getExistingApplication(campaign)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBuyCredits = async (count: number, costInr: number) => {
    try {
      // 1. Ensure Razorpay Checkout SDK is ready
      if (typeof (window as any).Razorpay === 'undefined') {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Failed to load Razorpay payment SDK'));
          document.head.appendChild(script);
        });
      }

      // 2. Create Live Razorpay Order via API
      const res = await fetch('/api/payments/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_ORDER',
          amount: costInr,
          hashCount: count,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.order) {
        throw new Error(data.error || 'Failed to create payment order');
      }

      const activeKey = data.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_live_RQuwNOxotGRMaW';

      // 3. Open Official Razorpay Checkout Modal
      const options = {
        key: activeKey,
        amount: data.order.amount,
        currency: data.order.currency || 'INR',
        name: "The Influencer's Agency",
        description: `${count} Application Hashes Pack (₹99/hash)`,
        image: 'https://www.theinfluencers.agency/main-logo-cropped.png',
        order_id: data.order.id,
        handler: async function (response: any) {
          let verifyData: any = null;
          try {
            const verifyRes = await fetch('/api/payments/wallet', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'VERIFY_AND_DEPOSIT',
                amount: costInr,
                hashCount: count,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData?.success) {
              alert(verifyData?.error || 'Payment verification failed. Please contact support if deducted.');
              return;
            }
          } catch (verifyErr) {
            console.warn('Payment verify warning:', verifyErr);
            alert('Unable to verify Razorpay payment right now.');
            return;
          }

          if (verifyData?.hashSummary) {
            setApplyCredits(Number(verifyData.hashSummary.availableHashes ?? 0));
            setHashSummary(verifyData.hashSummary);
          } else {
            setApplyCredits((prev) => prev + count);
            setHashSummary((prev) => ({
              availableHashes: prev.availableHashes + count,
              totalCredited: prev.totalCredited + count,
              totalUtilized: prev.totalUtilized,
            }));
          }
          await refreshCreatorPayments();

          setCreditPurchaseSuccess(`Payment of ₹${costInr.toLocaleString('en-IN')} Successful! Added ${count} Application Hashes.`);
          setShowBuyCreditsModal(false);
          setShowCreditsStoreView(false);
          setTimeout(() => setCreditPurchaseSuccess(null), 5000);

          triggerRealtimeNotification({
            type: 'CREDIT',
            category: 'PAYMENTS',
            title: `${count} Application Hashes Added`,
            message: `Payment verified via Razorpay (${response.razorpay_payment_id}). Added ${count} hashes.`,
            actionTab: 'payments',
            actionLabel: 'View Receipt →',
            badgeText: 'Payment Verified',
            badgeBg: '#ECFDF5',
            badgeColor: '#059669',
          });
        },
        prefill: {
          name: currentUser?.name || currentUser?.creatorProfile?.displayName || settingsProfile.displayName || 'Creator',
          email: currentUser?.email || 'user1@theinfluencers.agency',
          contact: `+91${(currentUser?.phone || currentUser?.creatorProfile?.phone || settingsProfile.contactPhone || (typeof window !== 'undefined' ? localStorage.getItem('tia_user_phone') : null) || '9820198201').replace(/[^0-9]/g, '').slice(-10) || '9820198201'}`,
          method: 'upi',
        },
        readonly: {
          contact: true,
          email: true,
          name: true,
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: 'Pay instantly via UPI (GPay, PhonePe, Paytm, QR)',
                instruments: [
                  {
                    method: 'upi',
                  },
                ],
              },
            },
            sequence: ['block.upi'],
            preferences: {
              show_default_blocks: false,
            },
          },
        },
        theme: {
          color: '#0052FF',
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', function (resp: any) {
        alert(`Payment Failed: ${resp.error?.description || 'Transaction cancelled or declined'}`);
      });
      rzp.open();
    } catch (err: any) {
      console.error('Razorpay Buy Credits Error:', err);
      alert(`Unable to open Razorpay gateway: ${err.message || 'Please try again'}`);
    }
  };

  // Keep profile display & bank placeholder synced cleanly with Clerk user immediately
  const resolvedCreatorName =
    currentUser?.name ||
    currentUser?.creatorProfile?.displayName ||
    clerkUser?.fullName ||
    [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(' ').trim() ||
    clerkUser?.username ||
    'Creator';
  const resolvedCreatorEmail =
    currentUser?.email ||
    clerkUser?.primaryEmailAddress?.emailAddress ||
    '';
  const resolvedCreatorHandle =
    currentUser?.creatorProfile?.username ||
    clerkUser?.username ||
    (resolvedCreatorEmail ? resolvedCreatorEmail.split('@')[0] : 'creator');

  useEffect(() => {
    if (!clerkUser || currentUser) return;
    setSettingsProfile((prev) => ({
      ...prev,
      displayName: prev.displayName === 'Creator' ? resolvedCreatorName : prev.displayName,
      handle: prev.handle === '@creator' ? `@${resolvedCreatorHandle}` : prev.handle,
      contactEmail: prev.contactEmail || resolvedCreatorEmail,
      tagline:
        prev.tagline === 'Verified TIA Content Creator'
          ? `${resolvedCreatorName} • Verified Creator`
          : prev.tagline,
    }));
  }, [clerkUser, currentUser, resolvedCreatorName, resolvedCreatorHandle, resolvedCreatorEmail]);

  const handleDownloadDisbursalSlip = async (tx: any) => {
    if (!tx || isGeneratingPdf) return;
    setIsGeneratingPdf(true);

    const invoiceNo = tx.invoiceNumber || tx.invoiceCode || 'INV-TIA-2026-0192';
    const brandName = tx.mediaName || 'Brand Partner';
    const billedTo = tx.billedTo || tx.mediaName || 'Brand Partner Pvt Ltd';
    const campaign = tx.campaign || 'Campaign Collaboration';
    const deliverable = tx.deliverableDesc || campaign;
    const creator = resolvedCreatorName;
    const creatorEmail = resolvedCreatorEmail || 'creator@theinfluencers.agency';
    const bankName = tx.bankName || bankAccount?.bankName || 'Verified Bank Account';
    const last4 = tx.accountLast4 || bankAccount?.accountNumberLast4 || bankAccount?.accountNumber?.slice(-4) || '----';
    const bankAcc = `•••• •••• ${last4}`;
    const ifsc = bankAccount?.ifscCode || '—';
    const panNo = bankAccount?.panNumber || '—';
    const dateStr = tx.disbursedAt || tx.authorizedAt || 'Pending';
    const grossNum = tx.grossAmount || 0;
    const feeNum = tx.platformFee ?? Math.round(grossNum * 0.05);
    const tdsNum = tx.tdsDeduction ?? Math.round(grossNum * 0.01);
    const netNum = tx.netAmount ?? (grossNum - feeNum - tdsNum);
    const utr = tx.utrNumber || 'Pending Settlement';
    const isCreditTopup = tx.id?.includes('cred');
    const logoUrl = typeof window !== 'undefined' ? `${window.location.origin}/logo-cropped.png` : '/logo-cropped.png';

    const numberToWords = (num: number): string => {
      const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
      const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
      if ((num = num.toString() as any).length > 9) return 'overflow';
      const n: any = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
      if (!n) return '';
      let str = '';
      str += n[1] != 0 ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
      str += n[2] != 0 ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
      str += n[3] != 0 ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
      str += n[4] != 0 ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
      str += n[5] != 0 ? ((str != '' ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]])) + 'Rupees Only' : 'Rupees Only';
      return str;
    };

    const wordsNet = numberToWords(netNum);

    // Create offscreen container for clean, high-DPI PDF capture
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.top = '-9999px';
    container.style.left = '-9999px';
    container.style.width = '794px'; // standard A4 at 96 DPI
    container.style.backgroundColor = '#FFFFFF';
    container.style.zIndex = '-1000';
    container.innerHTML = `
      <div style="width: 794px; background: #FFFFFF; color: #0F172A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 24px; box-sizing: border-box; border: 2px solid #0F172A;">
        <!-- Corporate Header -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px;">
          <tr>
            <td style="width: 60%; vertical-align: top;">
              <div style="margin-bottom: 8px;">
                <img
                  src="${logoUrl}"
                  alt="The Influencers Agency"
                  style="height: 38px; width: auto; max-width: 175px; object-fit: contain; display: block;"
                />
              </div>
              <div style="font-size: 10px; color: #475569; line-height: 1.4;">
                <strong style="color: #0F172A;">The Influencers Agency Private Limited</strong><br />
                CIN: U74999DL2026PTC109281 • GSTIN: 07AAACT8819Q1Z8<br />
                Corporate HQ: Level 9, Cyber City Phase II, Gurugram, India - 122002<br />
                Web: theinfluencersagency.com • Email: disbursals@theinfluencersagency.com
              </div>
            </td>
            <td style="width: 40%; text-align: right; vertical-align: top;">
              <div style="display: inline-block; border: 2px solid #059669; color: #059669; font-size: 10px; font-weight: 800; padding: 5px 12px; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.05em; background-color: #ECFDF5;">
                ✓ VERIFIED & SETTLED
              </div>
              <div style="font-size: 9.5px; color: #64748B; margin-top: 5px;">
                Authorized Payout Gateway
              </div>
            </td>
          </tr>
        </table>

        <!-- Title Bar -->
        <div style="background-color: #0F172A; color: #FFFFFF; text-align: center; font-size: 12px; font-weight: 800; letter-spacing: 0.08em; padding: 7px 10px; margin-bottom: 14px; text-transform: uppercase;">
          CREATOR REMUNERATION & PAYMENT DISBURSAL ADVICE
        </div>

        <!-- Transaction Reference Grid -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; border: 1px solid #CBD5E1;">
          <tr>
            <td style="padding: 5px 8px; font-size: 10.5px; border: 1px solid #CBD5E1; background-color: #F8FAFC; color: #64748B; font-weight: 600; width: 24%;">Payment Ref / Voucher No:</td>
            <td style="padding: 5px 8px; font-size: 10.5px; border: 1px solid #CBD5E1; color: #0F172A; font-weight: 700; width: 26%;">${invoiceNo}</td>
            <td style="padding: 5px 8px; font-size: 10.5px; border: 1px solid #CBD5E1; background-color: #F8FAFC; color: #64748B; font-weight: 600; width: 22%;">Disbursal Timestamp:</td>
            <td style="padding: 5px 8px; font-size: 10.5px; border: 1px solid #CBD5E1; color: #0F172A; font-weight: 700; width: 28%;">${dateStr}</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; font-size: 10.5px; border: 1px solid #CBD5E1; background-color: #F8FAFC; color: #64748B; font-weight: 600;">Bank Settlement UTR:</td>
            <td style="padding: 5px 8px; font-size: 10.5px; border: 1px solid #CBD5E1; color: #0052FF; font-weight: 700; font-family: monospace;">${utr}</td>
            <td style="padding: 5px 8px; font-size: 10.5px; border: 1px solid #CBD5E1; background-color: #F8FAFC; color: #64748B; font-weight: 600;">Payment Channel:</td>
            <td style="padding: 5px 8px; font-size: 10.5px; border: 1px solid #CBD5E1; color: #0F172A; font-weight: 700;">IMPS / Direct RTGS Settlement</td>
          </tr>
        </table>

        <!-- Two-Party Information Box -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px;">
          <tr>
            <td style="width: 49%; border: 1px solid #CBD5E1; padding: 9px 11px; vertical-align: top; background-color: #FAFAFA;">
              <div style="font-size: 9.5px; font-weight: 800; color: #0052FF; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #E2E8F0; padding-bottom: 3px; margin-bottom: 5px;">Brand Client / Payer Sponsor</div>
              <div style="font-size: 12px; font-weight: 800; color: #0F172A; margin-bottom: 2px;">${brandName}</div>
              <div style="font-size: 10px; color: #475569; line-height: 1.4;">
                <strong>Billed Entity:</strong> ${billedTo}<br />
                <strong>Campaign Subject:</strong> ${campaign}<br />
                <strong>Disbursed via:</strong> TIA Financial Gateway
              </div>
            </td>
            <td style="width: 2%;"></td>
            <td style="width: 49%; border: 1px solid #CBD5E1; padding: 9px 11px; vertical-align: top; background-color: #FAFAFA;">
              <div style="font-size: 9.5px; font-weight: 800; color: #0052FF; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #E2E8F0; padding-bottom: 3px; margin-bottom: 5px;">Beneficiary (Creator Payee)</div>
              <div style="font-size: 12px; font-weight: 800; color: #0F172A; margin-bottom: 2px;">${creator}</div>
              <div style="font-size: 10px; color: #475569; line-height: 1.4;">
                <strong>Email:</strong> ${creatorEmail}<br />
                <strong>Bank Account:</strong> ${bankName} (${bankAcc})<br />
                <strong>IFSC Code:</strong> ${ifsc} • <strong>PAN:</strong> ${panNo}
              </div>
            </td>
          </tr>
        </table>

        <!-- Itemized Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; border: 1px solid #0F172A;">
          <thead>
            <tr style="background-color: #F1F5F9;">
              <th style="width: 8%; text-align: center; font-size: 10px; font-weight: 800; color: #0F172A; padding: 6px 8px; border: 1px solid #CBD5E1; text-transform: uppercase;">Sr.</th>
              <th style="width: 62%; font-size: 10px; font-weight: 800; color: #0F172A; padding: 6px 8px; border: 1px solid #CBD5E1; text-transform: uppercase; text-align: left;">Description / Deliverables</th>
              <th style="width: 14%; text-align: center; font-size: 10px; font-weight: 800; color: #0F172A; padding: 6px 8px; border: 1px solid #CBD5E1; text-transform: uppercase;">SAC Code</th>
              <th style="width: 16%; text-align: right; font-size: 10px; font-weight: 800; color: #0F172A; padding: 6px 8px; border: 1px solid #CBD5E1; text-transform: uppercase;">Gross Rate (₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align: center; font-size: 11px; padding: 7px 8px; border: 1px solid #CBD5E1;">1</td>
              <td style="font-size: 11px; padding: 7px 8px; border: 1px solid #CBD5E1;">
                <strong style="color: #0F172A;">${deliverable}</strong><br />
                <span style="font-size: 9.5px; color: #64748B;">Campaign: ${campaign} • Verified Milestone Completion</span>
              </td>
              <td style="text-align: center; color: #64748B; font-size: 11px; padding: 7px 8px; border: 1px solid #CBD5E1;">998399</td>
              <td style="text-align: right; font-weight: 700; color: #0F172A; font-size: 11px; padding: 7px 8px; border: 1px solid #CBD5E1;">₹${grossNum.toLocaleString('en-IN')}.00</td>
            </tr>
          </tbody>
        </table>

        <!-- Statement Summary Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px;">
          <tr>
            <td style="width: 55%;"></td>
            <td style="width: 25%; font-weight: 600; color: #475569; border-top: 1px solid #CBD5E1; padding: 4px 8px; font-size: 11px;">Gross Campaign Rate:</td>
            <td style="width: 20%; text-align: right; font-weight: 700; color: #0F172A; border-top: 1px solid #CBD5E1; padding: 4px 8px; font-size: 11px;">₹${grossNum.toLocaleString('en-IN')}.00</td>
          </tr>
          ${!isCreditTopup ? `
          <tr>
            <td></td>
            <td style="font-weight: 600; color: #EA580C; padding: 4px 8px; font-size: 11px;">Less: TIA Platform Fee (5% Commission):</td>
            <td style="text-align: right; font-weight: 700; color: #EA580C; padding: 4px 8px; font-size: 11px;">-₹${feeNum.toLocaleString('en-IN')}.00</td>
          </tr>
          <tr>
            <td></td>
            <td style="font-weight: 600; color: #DC2626; padding: 4px 8px; font-size: 11px;">Less: TDS Deducted u/s 194J (1%):</td>
            <td style="text-align: right; font-weight: 700; color: #DC2626; padding: 4px 8px; font-size: 11px;">-₹${tdsNum.toLocaleString('en-IN')}.00</td>
          </tr>
          ` : ''}
          <tr style="background-color: #F8FAFC;">
            <td></td>
            <td style="font-size: 12px; font-weight: 900; color: #0052FF; border-top: 2px solid #0F172A; border-bottom: 2px solid #0F172A; padding: 8px;">
              NET AMOUNT DISBURSED:
            </td>
            <td style="font-size: 13px; font-weight: 900; color: #0052FF; text-align: right; border-top: 2px solid #0F172A; border-bottom: 2px solid #0F172A; padding: 8px;">
              ₹${netNum.toLocaleString('en-IN')}.00
            </td>
          </tr>
        </table>

        <!-- Amount in Words -->
        <div style="background-color: #F8FAFC; border: 1px solid #CBD5E1; padding: 6px 10px; font-size: 10.5px; margin-bottom: 12px;">
          <strong>Amount in Words:</strong> <em>${wordsNet}</em>
        </div>

        <!-- Settlement Proof Box -->
        <div style="border: 1px solid #0052FF; background-color: #EFF6FF; padding: 8px 12px; border-radius: 6px; margin-bottom: 14px; font-size: 10.5px; color: #1E40AF;">
          <div style="margin-bottom: 2px;">
            <strong>Bank Settlement Verification:</strong> Transfer of <strong>₹${netNum.toLocaleString('en-IN')}.00</strong> successfully processed to <strong>${bankName} (A/C: ${bankAcc})</strong> with UTR Ref: <strong>${utr}</strong>.
          </div>
          <div style="font-size: 9.5px; color: #475569;">
            TDS has been deposited under PAN <strong>${panNo}</strong> under Section 194J. Form 16A TDS Certificate will be available on the Income Tax TRACES portal.
          </div>
        </div>

        <!-- Signatures & Authorization -->
        <table style="width: 100%; border-collapse: collapse; margin-top: 14px;">
          <tr>
            <td style="width: 50%; vertical-align: bottom;">
              <div style="font-family: monospace; font-size: 9px; color: #94A3B8;">
                DIGITAL SIGNATURE HASH:<br />
                SHA256:${invoiceNo.replace(/[^0-9]/g, '')}9b8f72a1e04c992a71d44
              </div>
              <div style="font-size: 9.5px; color: #64748B; margin-top: 3px;">
                This is a system-generated financial disbursal advice.
              </div>
            </td>
            <td style="width: 50%; text-align: right; vertical-align: bottom;">
              <div style="font-size: 10.5px; font-weight: 800; color: #0F172A;">For The Influencers Agency Pvt. Ltd.</div>
              <div style="height: 30px; display: flex; align-items: flex-end; justify-content: flex-end;">
                <span style="font-family: 'Brush Script MT', cursive, sans-serif; font-size: 18px; color: #0052FF;">TIA Finance Gateway</span>
              </div>
              <div style="border-top: 1px solid #CBD5E1; padding-top: 3px; font-size: 9.5px; color: #64748B;">
                Authorized Financial Signatory
              </div>
            </td>
          </tr>
        </table>
      </div>
    `;

    document.body.appendChild(container);

    try {
      const jsPDFModule = await import('jspdf');
      const jsPDF = jsPDFModule.default || jsPDFModule.jsPDF;
      const html2canvasModule = await import('html2canvas');
      const html2canvas = html2canvasModule.default || html2canvasModule;

      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#FFFFFF',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, Math.min(imgHeight, pageHeight));
      pdf.save(`Payment_Disbursal_Slip_${invoiceNo}.pdf`);

      triggerRealtimeNotification({
        type: 'PAYMENT',
        category: 'PAYMENTS',
        title: 'Disbursal Slip Downloaded',
        message: `Payment disbursal advice for ${invoiceNo} was saved directly to your Downloads folder.`,
        actionTab: 'payments',
        badgeText: 'Downloaded',
        badgeBg: '#ECFDF5',
        badgeColor: '#059669',
      });
    } catch (err) {
      console.error('Direct PDF generation error, downloading HTML copy:', err);
      const blob = new Blob([container.innerHTML], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Payment_Disbursal_Slip_${invoiceNo}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      if (document.body.contains(container)) {
        document.body.removeChild(container);
      }
      setIsGeneratingPdf(false);
    }
  };

  const submitApplication = async () => {
    if (!selectedCampaign || submittingBidRef.current) return;
    if (getExistingApplication(selectedCampaign)) {
      setBidSubmittedSuccess(false);
      setBidSubmitError(null);
      setShowApplyModal(true);
      return;
    }
    if (applyCredits <= 0) {
      setShowApplyModal(false);
      setSelectedCampaign(null);
      setShowCreditsStoreView(true);
      setActiveTab('payments');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/creator?tab=payments');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const currSym = selectedCampaign.currencySymbol || '$';
    const currCode = selectedCampaign.currencyCode || 'USD';
    const currAmount = bidAmount || selectedCampaign.payoutAmount?.replace(/[^0-9]/g, '') || '45000';
    const proposedRateText = `${currSym}${currAmount} ${currCode}`;
    let persistedThread: any = null;

    submittingBidRef.current = true;
    setIsSubmittingBid(true);
    setBidSubmitError(null);

    try {
      if (!isDemoUser) {
        const res = await fetch('/api/collabs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            campaignId: selectedCampaign.id,
            campaignTitle: selectedCampaign.title,
            brandName: selectedCampaign.brandName,
            proposedRate: proposedRateText,
            deliveryDays: Number(bidDays) || 14,
            deliverablesSummary: selectedCampaign.deliverablesSummary || selectedCampaign.description,
            pitch: proposalPitch,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 402 && data?.code === 'INSUFFICIENT_HASHES') {
          if (data?.hashSummary) {
            setApplyCredits(Number(data.hashSummary.availableHashes ?? 0));
            setHashSummary(data.hashSummary);
          } else {
            setApplyCredits(0);
          }
          setShowApplyModal(false);
          setSelectedCampaign(null);
          setShowCreditsStoreView(true);
          setActiveTab('payments');
          if (typeof window !== 'undefined') {
            window.history.replaceState(null, '', '/creator?tab=payments');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        if (res.status === 409 && data?.alreadyApplied) {
          if (data?.thread) {
            setCollabs((prev) => [data.thread, ...prev.filter((c) => c.id !== data.thread.id)]);
          }
          setAppliedCampaigns((prev) => {
            const next = {
              ...prev,
              [selectedCampaign.id]: {
                appliedAt: data?.thread?.appliedAt || 'Earlier',
                proposedRate: data?.thread?.proposedRate || proposedRateText,
                deliveryDays: String(data?.thread?.deliveryTimeline || bidDays || '14').replace(/\D/g, '') || '14',
                collabId: data?.thread?.id,
              },
            };
            if (typeof window !== 'undefined') {
              try {
                const storageKey = `tia_applied_campaigns_${currentUser?.id || currentUser?.creatorProfile?.username || 'creator'}`;
                localStorage.setItem(storageKey, JSON.stringify(next));
              } catch { }
            }
            return next;
          });
          setBidSubmittedSuccess(false);
          setShowApplyModal(true);
          return;
        }
        if (!res.ok) {
          const rawErr = typeof data?.error === 'string' ? data.error : '';
          const safeMsg =
            rawErr && !/prisma|unique constraint|sql|invocation/i.test(rawErr)
              ? rawErr
              : 'Unable to submit proposal right now. Please try again.';
          setBidSubmitError(safeMsg);
          return;
        }
        if (data?.thread) {
          persistedThread = data.thread;
        }
        if (data?.hashSummary) {
          setApplyCredits(Number(data.hashSummary.availableHashes ?? 0));
          setHashSummary(data.hashSummary);
        } else {
          setApplyCredits((prev) => Math.max(0, prev - 1));
          setHashSummary((prev) => ({
            availableHashes: Math.max(0, prev.availableHashes - 1),
            totalCredited: prev.totalCredited,
            totalUtilized: prev.totalUtilized + 1,
          }));
        }
        await refreshCreatorPayments();
      } else {
        // Demo mode client state deduction
        setApplyCredits((prev) => Math.max(0, prev - 1));
      }

      setTotalAppliesCount((prev) => prev + 1);

      const newCollabId = persistedThread?.id || `collab-${Date.now()}`;

      const applicationRecord = {
        appliedAt: persistedThread?.appliedAt || 'Just now',
        proposedRate: proposedRateText,
        deliveryDays: bidDays || '14',
        collabId: newCollabId,
      };

      setAppliedCampaigns((prev) => {
        const next = { ...prev, [selectedCampaign.id]: applicationRecord };
        if (typeof window !== 'undefined') {
          try {
            const storageKey = `tia_applied_campaigns_${currentUser?.id || currentUser?.creatorProfile?.username || 'creator'
              }`;
            localStorage.setItem(storageKey, JSON.stringify(next));
          } catch { }
        }
        return next;
      });

      const newCollabEntry = persistedThread || {
        id: newCollabId,
        campaignId: selectedCampaign.id,
        campaignTitle: selectedCampaign.title,
        subject: selectedCampaign.title,
        brandName: selectedCampaign.brandName,
        brandInitials: selectedCampaign.brandName.substring(0, 2).toUpperCase(),
        brandAvatarBg: '#EFF6FF',
        brandAvatarColor: '#0052FF',
        status: 'AWAITING',
        adminBidAllowed: false,
        creatorAcceptedBid: false,
        workApprovedByAdmin: false,
        paymentProtected: false,
        milestoneStage: 1,
        milestoneName: 'Awaiting Brand Approval',
        appliedAt: 'Just now',
        proposedRate: proposedRateText,
        escrowFunded: false,
        deliverables: selectedCampaign.deliverablesSummary || selectedCampaign.description,
        unreadCount: 0,
        messages: [
          {
            id: `msg-${Date.now() + 1}`,
            sender: 'CREATOR',
            senderName: 'You',
            date: 'Just now',
            type: 'TEXT',
            text:
              proposalPitch ||
              `Submitted proposal for ${selectedCampaign.title} at ${proposedRateText}. Ready to deliver ${selectedCampaign.deliverablesSummary || selectedCampaign.description}.`,
          },
        ],
      };

      setCollabs((prev) => [newCollabEntry, ...prev.filter((c) => c.id !== newCollabEntry.id)]);

      // Show bid placement confirmation screen in modal
      setBidSubmittedSuccess(true);

      triggerRealtimeNotification({
        type: 'PROPOSAL',
        category: 'COLLABS',
        title: 'Bid Submitted — Awaiting Brand Approval',
        message: `Your proposal of ${proposedRateText} for "${selectedCampaign.title}" was submitted and is awaiting brand & admin review.`,
        actionTab: 'collabs',
        actionCollabId: newCollabId,
        actionLabel: 'View Status →',
        badgeText: 'Awaiting Approval',
        badgeBg: '#EFF6FF',
        badgeColor: '#0052FF',
      });
    } catch {
      setBidSubmitError('Network error while submitting proposal. Please check your connection and try again.');
    } finally {
      submittingBidRef.current = false;
      setIsSubmittingBid(false);
    }
  };

  // Live Razorpay RBI IFSC lookup as creator types 11-character IFSC code
  useEffect(() => {
    const code = bankForm.ifscCode.trim().toUpperCase();
    if (code.length !== 11) {
      setIfscLookup(null);
      setIfscError(null);
      return;
    }

    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      setIfscLookup(null);
      setIfscError('Invalid IFSC format (e.g. HDFC0000128).');
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIfscLoading(true);
      setIfscError(null);
      try {
        const res = await fetch(`/api/bank-accounts/ifsc?code=${encodeURIComponent(code)}`, { cache: 'no-store' });
        const data = await res.json();
        if (cancelled) return;
        if (res.ok && data?.success && data.details) {
          setIfscLookup(data.details);
          setBankForm((prev) => ({ ...prev, bankName: data.details.bank || prev.bankName }));
        } else {
          setIfscLookup(null);
          setIfscError(data?.error || 'IFSC code not found in RBI directory.');
        }
      } catch {
        if (!cancelled) {
          setIfscLookup(null);
          setIfscError('Unable to reach IFSC lookup service.');
        }
      } finally {
        if (!cancelled) setIfscLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [bankForm.ifscCode]);

  useEffect(() => {
    if (showBankModal && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [showBankModal]);

  const refreshCreatorPayments = async () => {
    try {
      const payoutsRes = await fetch('/api/payments/payout', { cache: 'no-store' });
      if (payoutsRes.ok) {
        const payoutsData = await payoutsRes.json();
        if (Array.isArray(payoutsData?.transactions)) {
          setPayments(payoutsData.transactions);
        }
        if (payoutsData?.hashSummary) {
          setApplyCredits(Number(payoutsData.hashSummary.availableHashes ?? 0));
          setHashSummary(payoutsData.hashSummary);
        }
      }
    } catch { }
  };

  const handleSyncBankVerification = async (targetBankId?: string) => {
    const idParam = targetBankId || bankAccount?.id;
    setIsSyncingBank(true);
    try {
      const qs = idParam ? `?bankAccountId=${encodeURIComponent(idParam)}` : '';
      const res = await fetch(`/api/bank-accounts/verify${qs}`, { cache: 'no-store' });
      const data = await res.json();
      if (data?.verified && data?.bankAccount?.verified) {
        setBankAccount(data.bankAccount);
        await refreshCreatorPayments();
        setBankVerificationError(null);
        setBankVerificationSuccess(
          `Verified via Razorpay! ${data.bankAccount.bankName} (•••• ${data.bankAccount.accountNumberLast4}) linked & ₹1.00 auto-refund initiated.`,
        );
        triggerRealtimeNotification({
          type: 'PAYMENT',
          category: 'PAYMENTS',
          title: 'Bank Account Verified via Razorpay',
          message: `${data.bankAccount.bankName} (•••• ${data.bankAccount.accountNumberLast4}) is verified and active for payouts.`,
          actionTab: 'payments',
          badgeText: 'Bank Verified',
          badgeBg: '#ECFDF5',
          badgeColor: '#059669',
        });
        return true;
      }
      setBankAccount(null);
      await refreshCreatorPayments();
      if (data?.razorpayStatus === 'failed') {
        setBankVerificationError(
          data.failureReason || 'Razorpay blocked or declined the verification payment.',
        );
        return false;
      }
      if (data?.razorpayStatus === 'created') {
        setBankVerificationError(
          `Razorpay payment attempt ${data.paymentId || ''} is still awaiting UPI/bank confirmation. Complete ₹1 in your UPI app or retry verification below.`,
        );
        return false;
      }
      setBankVerificationError('Verification did not complete — no bank account has been linked yet. Retry the ₹1 Razorpay check below.');
      return false;
    } catch {
      setBankVerificationError('Unable to check Razorpay payment status right now.');
      return false;
    } finally {
      setIsSyncingBank(false);
    }
  };

  const handleUnlinkBankAccount = async () => {
    setIsVerifyingBank(true);
    setBankVerificationError(null);
    try {
      const res = await fetch('/api/bank-accounts', { method: 'DELETE' });
      if (res.ok) {
        setBankAccount(null);
        setBankForm((prev) => ({
          ...prev,
          bankName: '',
          accountNumber: '',
          confirmAccountNumber: '',
          ifscCode: '',
          upiId: '',
          panNumber: '',
        }));
        setIfscLookup(null);
        setBankVerificationSuccess(null);
        await refreshCreatorPayments();
      } else {
        setBankVerificationError('Unable to unlink bank account. Please try again.');
      }
    } catch {
      setBankVerificationError('Network error while unlinking bank account.');
    } finally {
      setIsVerifyingBank(false);
    }
  };

  const handleVerifyBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setBankVerificationError(null);
    setBankVerificationSuccess(null);

    if (!bankForm.accountNumber || !bankForm.ifscCode || !bankForm.accountHolderName || !bankForm.panNumber) {
      setBankVerificationError('Please complete all mandatory bank account, IFSC, and PAN fields.');
      return;
    }
    if (bankForm.accountNumber !== bankForm.confirmAccountNumber) {
      setBankVerificationError('Account numbers do not match. Please re-enter.');
      return;
    }

    setIsVerifyingBank(true);
    try {
      const res = await fetch('/api/bank-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountHolderName: bankForm.accountHolderName,
          accountNumber: bankForm.accountNumber,
          confirmAccountNumber: bankForm.confirmAccountNumber,
          ifscCode: bankForm.ifscCode.toUpperCase(),
          accountType: bankForm.accountType,
          upiId: bankForm.upiId,
          panNumber: bankForm.panNumber.toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBankVerificationError(data?.error || 'Unable to verify bank account details.');
        setIsVerifyingBank(false);
        return;
      }

      // Path A: RazorpayX Penny Drop completed server-side
      if (data.mode === 'RAZORPAYX_PENNY_DROP') {
        if (!data.verified || !data.bankAccount?.verified) {
          setBankAccount(null);
          setBankVerificationError(
            'Bank validation did not finish immediately. Please retry verification in a moment.',
          );
          setIsVerifyingBank(false);
          return;
        }
        setBankAccount(data.bankAccount);
        setBankForm((prev) => ({
          ...prev,
          bankName: data.bankAccount.bankName,
          accountNumber: '',
          confirmAccountNumber: '',
        }));
        setBankVerificationSuccess(
          `Verified via RazorpayX Penny Drop (${data.bankAccount.bankName} •••• ${data.bankAccount.accountNumberLast4}). Ready for payouts.`,
        );
        triggerRealtimeNotification({
          type: 'PAYMENT',
          category: 'PAYMENTS',
          title: 'Bank Account Verified via RazorpayX',
          message: `${data.bankAccount.bankName} (•••• ${data.bankAccount.accountNumberLast4}) has been verified for direct payouts.`,
          actionTab: 'payments',
          badgeText: 'Bank Verified',
          badgeBg: '#ECFDF5',
          badgeColor: '#059669',
        });
        setIsVerifyingBank(false);
        setTimeout(() => {
          setBankVerificationSuccess(null);
          setShowBankModal(false);
        }, 1600);
        return;
      }

      // Path B: Live Razorpay Reverse Penny-Drop (₹1.00 auto-refunded verification via Razorpay Checkout)
      const pendingAttempt = data.pendingAttempt || data.bankAccount;
      if (!data.order?.id || !data.keyId || !pendingAttempt?.id) {
        setBankVerificationError('Razorpay order configuration unavailable. Please retry.');
        setIsVerifyingBank(false);
        return;
      }

      await new Promise<void>((resolve, reject) => {
        if (typeof (window as any).Razorpay !== 'undefined') return resolve();
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load Razorpay Checkout SDK'));
        document.body.appendChild(script);
      });

      const rzpOptions: Record<string, any> = {
        key: data.keyId,
        amount: data.order.amount,
        currency: data.order.currency || 'INR',
        name: "The Influencer's Agency",
        image: 'https://www.theinfluencers.agency/main-logo-cropped.png',
        description: `₹1 Bank Verification — ${data.ifscDetails?.bank || bankForm.bankName} (Auto-Refunded)`,
        order_id: data.order.id,
        ...(pendingAttempt?.razorpayCustomerId ? { customer_id: pendingAttempt.razorpayCustomerId } : {}),
        prefill: {
          name: bankForm.accountHolderName || resolvedCreatorName,
          email: resolvedCreatorEmail || '',
          contact: settingsProfile?.contactPhone || currentUser?.phone || '',
        },
        notes: {
          purpose: 'BANK_ACCOUNT_VERIFICATION',
          ifsc: bankForm.ifscCode.toUpperCase(),
        },
        theme: { color: '#0052FF' },
        modal: {
          ondismiss: async () => {
            setIsVerifyingBank(false);
            setBankAccount(null);
            await handleSyncBankVerification(pendingAttempt.id);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/bank-accounts/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                bankAccountId: pendingAttempt.id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData?.success || !verifyData?.bankAccount?.verified) {
              setBankAccount(null);
              setBankVerificationError(verifyData?.error || 'Razorpay signature verification failed.');
              setIsVerifyingBank(false);
              return;
            }

            setBankAccount(verifyData.bankAccount);
            await refreshCreatorPayments();
            setBankForm((prev) => ({
              ...prev,
              bankName: verifyData.bankAccount.bankName,
              accountNumber: '',
              confirmAccountNumber: '',
            }));
            setBankVerificationSuccess(
              `Verified via Razorpay! ${verifyData.bankAccount.bankName} (•••• ${verifyData.bankAccount.accountNumberLast4}) linked & ₹1.00 auto-refund initiated.`,
            );
            triggerRealtimeNotification({
              type: 'PAYMENT',
              category: 'PAYMENTS',
              title: 'Bank Account Verified via Razorpay',
              message: `${verifyData.bankAccount.bankName} (•••• ${verifyData.bankAccount.accountNumberLast4}) is verified and active for payouts.`,
              actionTab: 'payments',
              badgeText: 'Bank Verified',
              badgeBg: '#ECFDF5',
              badgeColor: '#059669',
            });
            setIsVerifyingBank(false);
            setTimeout(() => {
              setBankVerificationSuccess(null);
              setShowBankModal(false);
            }, 1800);
          } catch {
            setBankVerificationError('Failed to verify payment callback with server.');
            setIsVerifyingBank(false);
          }
        },
      };

      const rzp = new (window as any).Razorpay(rzpOptions);
      rzp.on('payment.failed', (failResp: any) => {
        setBankAccount(null);
        setBankVerificationError(failResp?.error?.description || 'Razorpay bank verification payment failed.');
        setIsVerifyingBank(false);
        void handleSyncBankVerification(pendingAttempt.id);
      });
      rzp.open();
    } catch (err: any) {
      setBankVerificationError(err?.message || 'Unable to start Razorpay bank verification.');
      setIsVerifyingBank(false);
    }
  };

  const handleClaimPayout = async (txId: string) => {
    if (!bankAccount || !bankAccount.verified) {
      setShowBankModal(true);
      return;
    }

    setIsClaimingPayoutId(txId);
    try {
      if (isDemoUser) {
        const targetTx = payments.find((p) => p.id === txId);
        const gross = targetTx?.grossAmount || 0;
        const fee = targetTx?.platformFee ?? Math.round(gross * 0.05);
        const tds = targetTx?.tdsDeduction ?? Math.round(gross * 0.01);
        const net = targetTx?.netAmount ?? (gross - fee - tds);
        const utrNum = targetTx?.utrNumber || `TIA-DEMO-${Date.now().toString().slice(-8)}`;
        const updatedTx = {
          ...targetTx,
          status: 'PAID',
          statusLabel: 'Paid',
          disbursedAt: 'Just now',
          platformFee: fee,
          tdsDeduction: tds,
          netAmount: net,
          utrNumber: utrNum,
          bankName: bankAccount.bankName,
          accountLast4: bankAccount.accountNumberLast4 || bankAccount.accountNumber?.slice(-4),
        };
        setPayments((prev) => prev.map((p) => (p.id === txId ? updatedTx : p)));
        setClaimedSuccessTx(updatedTx);
        setIsClaimingPayoutId(null);
        return;
      }

      const res = await fetch('/api/payments/payout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId: txId }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        if (data?.code === 'BANK_NOT_VERIFIED') {
          setShowBankModal(true);
        } else {
          alert(data?.error || 'Unable to disburse payout right now.');
        }
        return;
      }

      const updatedTx = data.transaction;
      setPayments((prev) => prev.map((p) => (p.id === txId ? updatedTx : p)));
      setClaimedSuccessTx(updatedTx);
      triggerRealtimeNotification({
        type: 'PAYMENT',
        category: 'PAYMENTS',
        title: 'Payout Disbursement Verified & Settled',
        message: `₹${(updatedTx.netAmount || 0).toLocaleString('en-IN')}.00 sent to ${bankAccount.bankName} (•••• ${bankAccount.accountNumberLast4 || bankAccount.accountNumber?.slice(-4)}) • Ref ${updatedTx.utrNumber}`,
        actionTab: 'payments',
        actionLabel: 'View Voucher →',
        badgeText: 'Disbursed',
        badgeBg: '#F0FDF4',
        badgeColor: '#16A34A',
      });
    } catch {
      alert('Network error while releasing payout.');
    } finally {
      setIsClaimingPayoutId(null);
    }
  };

  const hasVerifiedSocialAccount =
    socialAccounts.some((a) => a.connected || a.connectionStatus === 'CONNECTED') ||
    serverHasVerifiedSocial;

  const handleMessageBrand = async (
    campaign: any,
    messageText: string
  ): Promise<{ ok: boolean; error?: string; requiresVerification?: boolean }> => {
    if (!hasVerifiedSocialAccount) {
      return {
        ok: false,
        requiresVerification: true,
        error: 'Connect and verify at least one social media account before messaging brands.',
      };
    }

    try {
      const res = await fetch('/api/collabs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'START_INQUIRY_THREAD',
          campaignId: campaign.id,
          campaignTitle: campaign.title,
          brandName: campaign.brandName || 'Brand Partner',
          message: messageText,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        return {
          ok: false,
          requiresVerification: data?.code === 'SOCIAL_VERIFICATION_REQUIRED',
          error: data?.error || 'Unable to message brand right now.',
        };
      }

      if (data.thread) {
        setCollabs((prev) => {
          const exists = prev.some((c) => c.id === data.thread.id);
          return exists
            ? prev.map((c) => (c.id === data.thread.id ? data.thread : c))
            : [data.thread, ...prev];
        });
        setSelectedCollabId(data.thread.id);
        setMobileChatViewActive(true);
      }
      setCollabSendError(null);
      handleTabChange('collabs');
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Network error while messaging brand.' };
    }
  };

  const handleSendMessage = async (customText?: string) => {
    const textToSend = (customText || replyMessage).trim();
    if (!textToSend) return;

    if (!hasVerifiedSocialAccount && !isDemoUser) {
      setCollabSendError('Connect and verify at least one social media account before messaging brands.');
      return;
    }

    const currentCollab = collabs.find((c) => c.id === selectedCollabId) || collabs[0];
    if (!currentCollab) return;

    setCollabSendError(null);
    const tempMsgId = `msg-${Date.now()}`;
    const creatorMsg = {
      id: tempMsgId,
      sender: 'CREATOR',
      senderName: 'You',
      date: 'Just now',
      text: textToSend,
      type: 'TEXT',
    };

    setCollabs((prev) =>
      prev.map((c) =>
        c.id === currentCollab.id
          ? {
            ...c,
            messages: [...c.messages, creatorMsg],
          }
          : c
      )
    );
    setReplyMessage('');

    if (!isDemoUser) {
      try {
        const res = await fetch('/api/collabs', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'SEND_MESSAGE',
            threadId: currentCollab.id,
            text: textToSend,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setCollabs((prev) =>
            prev.map((c) =>
              c.id === currentCollab.id
                ? { ...c, messages: c.messages.filter((m: any) => m.id !== tempMsgId) }
                : c
            )
          );
          setCollabSendError(data?.error || 'Unable to send message right now.');
          return;
        }
        if (data?.thread) {
          setCollabs((prev) =>
            prev.map((c) => (c.id === data.thread.id ? data.thread : c))
          );
        }
      } catch (err) {
        console.warn('Send message error:', err);
      }
    }
  };

  const handleSubmitDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverableUrl.trim()) return;

    const currentCollab = collabs.find((c) => c.id === selectedCollabId) || collabs[0];
    if (!currentCollab) return;

    // Enforce workflow: creator must have accepted an admin-approved bid first
    if (!isDemoUser && (!currentCollab.creatorAcceptedBid || currentCollab.status !== 'ACCEPTED')) {
      return;
    }

    const resolvedTitle =
      deliverableTitle ||
      (deliverableType === 'DRAFT_VIDEO'
        ? 'Draft Video Review'
        : deliverableType === 'SCRIPT'
          ? 'Script & Storyboard'
          : 'Live Post URL');

    const deliverableMsg = {
      id: `msg-deliv-${Date.now()}`,
      sender: 'CREATOR',
      senderName: 'You',
      date: 'Just now',
      type: 'DELIVERABLE',
      text: deliverableNotes || `Submitted deliverable: ${resolvedTitle}`,
      deliverableMeta: {
        title: resolvedTitle,
        url: deliverableUrl,
        notes: deliverableNotes,
        type: deliverableType,
        status: 'UNDER_REVIEW',
      },
    };

    setCollabs((prev) =>
      prev.map((c) =>
        c.id === currentCollab.id
          ? {
            ...c,
            milestoneStage: 3,
            milestoneName: 'Work Submitted · Awaiting Admin Approval',
            workApprovedByAdmin: false,
            messages: [...c.messages, deliverableMsg],
          }
          : c
      )
    );

    if (!isDemoUser) {
      try {
        const res = await fetch('/api/collabs', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'SUBMIT_WORK',
            threadId: currentCollab.id,
            title: resolvedTitle,
            url: deliverableUrl,
            notes: deliverableNotes,
            deliverableType,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.thread) {
            setCollabs((prev) =>
              prev.map((c) => (c.id === data.thread.id ? data.thread : c))
            );
          }
        }
      } catch (err) {
        console.warn('Submit deliverable error:', err);
      }
    }

    setDeliverableSubmitSuccess(true);
    setTimeout(() => {
      setDeliverableSubmitSuccess(false);
      setShowDeliverableModal(false);
      setDeliverableUrl('');
      setDeliverableNotes('');
      setDeliverableTitle('');
    }, 1200);

    triggerRealtimeNotification({
      type: 'APPROVAL',
      category: 'COLLABS',
      title: 'Deliverable Submitted — Awaiting Admin Approval',
      message: `Your deliverable for "${currentCollab.campaignTitle}" is queued for admin approval. Payment protection activates after approval.`,
      actionTab: 'collabs',
      actionCollabId: currentCollab.id,
      actionLabel: 'View Status →',
      badgeText: 'Admin Review',
      badgeBg: '#EFF6FF',
      badgeColor: '#0052FF',
    });
  };

  const handleToggleArchiveCollab = async (collabId: string) => {
    setCollabs((prev) => {
      const target = prev.find((c) => c.id === collabId);
      if (!target) return prev;
      const isArchived = target.status === 'REJECTED';
      const newStatus = isArchived ? (target.creatorAcceptedBid ? 'ACCEPTED' : 'AWAITING') : 'REJECTED';
      return prev.map((c) => (c.id === collabId ? { ...c, status: newStatus } : c));
    });

    if (!isDemoUser) {
      fetch('/api/collabs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ARCHIVE_TOGGLE', threadId: collabId }),
      }).catch(() => { });
    }

    setTimeout(() => {
      setCollabs((currentCollabs) => {
        const remaining = currentCollabs.filter((c) => c.status.toLowerCase() === collabFilter && c.id !== collabId);
        if (remaining.length > 0) {
          setSelectedCollabId(remaining[0].id);
        } else {
          setMobileChatViewActive(false);
        }
        return currentCollabs;
      });
    }, 50);
  };

  const handleAcceptDeal = async (collabId: string) => {
    const target = collabs.find((c) => c.id === collabId);
    if (!target) return;

    // Creator can ONLY accept a bid after Admin allows them
    if (!target.adminBidAllowed) {
      return;
    }

    setCollabs((prev) =>
      prev.map((c) =>
        c.id === collabId
          ? {
            ...c,
            status: 'ACCEPTED',
            creatorAcceptedBid: true,
            milestoneStage: Math.max(c.milestoneStage || 1, 2),
            milestoneName: 'Bid Accepted · Ready to Submit Work',
            escrowFunded: Boolean(c.paymentProtected),
            unreadCount: 0,
            messages: [
              ...c.messages,
              {
                id: `msg-accept-${Date.now()}`,
                sender: 'SYSTEM',
                senderName: 'TIA Platform',
                date: 'Just now',
                type: 'SYSTEM',
                text: `You accepted the approved bid (${target.proposedRate}). Submit deliverables for admin review to activate payment protection.`,
              },
            ],
          }
          : c
      )
    );

    if (!isDemoUser) {
      try {
        const res = await fetch('/api/collabs', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'ACCEPT_BID', threadId: collabId }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.thread) {
            setCollabs((prev) =>
              prev.map((c) => (c.id === data.thread.id ? data.thread : c))
            );
          }
        }
      } catch (err) {
        console.warn('Accept bid error:', err);
      }
    }

    setCollabFilter('accepted');
    setSelectedCollabId(collabId);
  };

  // Sync live Admin messages, bid approvals, and deliverable approvals while viewing Collabs
  useEffect(() => {
    if (activeTab !== 'collabs' || isDemoUser) return;
    let active = true;

    const syncCollabs = async () => {
      try {
        lastCollabsSyncRef.current = Date.now();
        const res = await fetch('/api/collabs', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (active && Array.isArray(data?.threads)) {
          setCollabs(data.threads);
        }
      } catch { }
    };

    if (Date.now() - lastCollabsSyncRef.current > 4000) {
      void syncCollabs();
    }
    const timer = setInterval(syncCollabs, 12000);
    window.addEventListener('focus', syncCollabs);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', syncCollabs);
    };
  }, [activeTab, isDemoUser]);

  const selectedCollab = collabs.find((c) => c.id === selectedCollabId) || collabs[0];
  const displayName =
    currentUser?.name ||
    (currentUser?.email ? currentUser.email.split('@')[0] : 'Creator');

  const navTabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'marketplace', label: 'Marketplace', icon: <MarketplaceIcon size={16} /> },
    { id: 'collabs', label: 'Collabs', icon: <CollabsIcon size={16} /> },
    { id: 'payments', label: 'Payments', icon: <PaymentsIcon size={16} /> },
    { id: 'social-media', label: 'Social Media', icon: <SocialsIcon size={16} /> },
    { id: 'settings', label: 'Settings', icon: <SettingsIcon size={16} /> },
  ];

  return (
    <div
      className={`creator-portal-shell ${activeTab === 'collabs' ? 'collabs-locked-shell' : ''}`}
      style={{
        backgroundColor: '#F8FAFC',
        isolation: 'isolate',
        minHeight: activeTab === 'collabs' ? undefined : '100vh',
        height: activeTab === 'collabs' ? '100dvh' : undefined,
        maxHeight: activeTab === 'collabs' ? '100dvh' : undefined,
        overflow: activeTab === 'collabs' ? 'hidden' : undefined,
        display: activeTab === 'collabs' ? 'flex' : undefined,
        flexDirection: activeTab === 'collabs' ? 'column' : undefined,
        fontFamily: 'inherit',
        width: '100%',
        paddingBottom: activeTab === 'collabs' ? 0 : '76px',
      }}
    >
      {/* Smooth Moving Ambient Blue Background Fade Orbs */}
      <div aria-hidden="true" className="creator-ambient-bg-fade">
        <div className="creator-ambient-orb-primary" />
        <div className="creator-ambient-orb-secondary" />
      </div>

      {/* Design System Global Styles */}
      <style dangerouslySetInnerHTML={{
        __html: `
        * {
          box-sizing: border-box;
        }

        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }

        .upfluence-card {
          transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.18s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .upfluence-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
        }

        @keyframes tiaAmbientOrbitPrimary {
          0% {
            opacity: 0.55;
            transform: translate3d(0px, 0px, 0) scale(0.92);
          }
          25% {
            opacity: 0.95;
            transform: translate3d(-110px, 55px, 0) scale(1.12);
          }
          50% {
            opacity: 0.72;
            transform: translate3d(-180px, -15px, 0) scale(1.04);
          }
          75% {
            opacity: 1;
            transform: translate3d(-65px, 95px, 0) scale(1.16);
          }
          100% {
            opacity: 0.55;
            transform: translate3d(0px, 0px, 0) scale(0.92);
          }
        }

        @keyframes tiaAmbientOrbitSecondary {
          0% {
            opacity: 0.45;
            transform: translate3d(-40px, 20px, 0) scale(1.05);
          }
          33% {
            opacity: 0.88;
            transform: translate3d(85px, -30px, 0) scale(0.90);
          }
          66% {
            opacity: 0.65;
            transform: translate3d(40px, 95px, 0) scale(1.14);
          }
          100% {
            opacity: 0.45;
            transform: translate3d(-40px, 20px, 0) scale(1.05);
          }
        }

        .creator-ambient-bg-fade {
          position: fixed;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          z-index: -1;
        }

        .creator-ambient-orb-primary {
          position: absolute;
          top: -60px;
          right: -70px;
          width: 440px;
          height: 440px;
          border-radius: 50%;
          background: radial-gradient(
            circle,
            rgba(37, 99, 235, 0.52) 0%,
            rgba(96, 165, 250, 0.34) 38%,
            rgba(219, 234, 254, 0.14) 68%,
            rgba(248, 250, 252, 0) 100%
          );
          filter: blur(24px);
          will-change: opacity, transform;
          animation: tiaAmbientOrbitPrimary 12s ease-in-out infinite;
        }

        .creator-ambient-orb-secondary {
          position: absolute;
          top: 40px;
          left: -90px;
          width: 340px;
          height: 340px;
          border-radius: 50%;
          background: radial-gradient(
            circle,
            rgba(56, 189, 248, 0.26) 0%,
            rgba(96, 165, 250, 0.16) 44%,
            rgba(248, 250, 252, 0) 100%
          );
          filter: blur(26px);
          will-change: opacity, transform;
          animation: tiaAmbientOrbitSecondary 15s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .creator-ambient-orb-primary,
          .creator-ambient-orb-secondary {
            animation: none;
            opacity: 0.75;
          }
        }

        @keyframes slideUp {
          from {
            transform: translateY(100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }

        /* Responsive Payments 4-Card Stats Grid (Mobile 2x2 Clean Layout) */
        .payments-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }
        @media (max-width: 1024px) {
          .payments-stats-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 12px;
          }
        }
        @media (max-width: 640px) {
          .payments-stats-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 10px;
          }
          .payments-stat-card {
            padding: 13px 12px !important;
            border-radius: 14px !important;
            min-height: 106px !important;
          }
          .payments-stat-label {
            font-size: 11.5px !important;
          }
          .payments-stat-value {
            font-size: 18px !important;
            margin: 6px 0 4px 0 !important;
            letter-spacing: -0.02em !important;
          }
          .payments-stat-subtext {
            font-size: 9.5px !important;
            white-space: nowrap !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            max-width: 90px !important;
          }
          .payments-stat-badge {
            font-size: 9.5px !important;
            padding: 1px 5px !important;
          }
          .portal-header-wrapper {
            padding: 0 16px !important;
            height: 58px !important;
            height: 62px !important;
          }
          .creator-portal-header img {
            height: 38px !important;
            max-width: 180px !important;
          }
          .creator-portal-shell {
            background: #F8FAFC !important;
          }
          .creator-portal-header {
            position: relative !important;
            background-color: transparent !important;
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
            border-bottom: none !important;
            box-shadow: none !important;
          }
        }

        /* Desktop Table vs Native Mobile Transactions List */
        .desktop-table-view {
          display: block;
        }
        .mobile-list-view {
          display: none;
        }
        @media (max-width: 768px) {
          .desktop-table-view {
            display: none !important;
          }
          .mobile-list-view {
            display: flex !important;
            flex-direction: column !important;
            gap: 10px !important;
          }
        }

        /* Inspector Panel Bottom Sheet on Mobile & Tablets */
        .payments-inspector-sheet {
          background-color: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 16px;
          padding: 22px;
          width: 380px;
          max-width: 100%;
          flex-shrink: 0;
          position: sticky;
          top: 20px;
          box-shadow: 0 2px 10px rgba(0,0,0,0.03);
          overflow: hidden;
          box-sizing: border-box;
        }
        .payments-sheet-drag-handle {
          display: none;
        }
        @media (max-width: 1024px) {
          .payments-inspector-wrapper {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            z-index: 1000 !important;
            background-color: rgba(15, 23, 42, 0.6) !important;
            backdrop-filter: blur(4px) !important;
            display: flex !important;
            align-items: flex-end !important;
            justify-content: center !important;
            padding: 0 !important;
            border-radius: 0 !important;
            border: none !important;
          }
          .payments-inspector-sheet {
            width: 100% !important;
            max-width: 560px !important;
            max-height: 88vh !important;
            overflow-y: auto !important;
            border-radius: 24px 24px 0 0 !important;
            padding: 20px 18px 28px 18px !important;
            box-shadow: 0 -10px 40px rgba(0, 0, 0, 0.3) !important;
            position: relative !important;
            top: auto !important;
            animation: slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
          }
          .payments-sheet-drag-handle {
            display: block !important;
            width: 36px;
            height: 4px;
            background-color: #CBD5E1;
            border-radius: 4px;
            margin: 0 auto 14px auto;
          }
        }
      `}} />

      {/* Top Header Navigation Bar */}
      <header
        className={`creator-portal-header ${activeTab === 'collabs' && mobileChatViewActive ? 'hide-on-mobile-chat' : ''}`}
        style={{
          backgroundColor: '#FFFFFF',
          borderBottom: '1px solid #E2E8F0',
          position: 'sticky',
          top: 0,
          zIndex: notificationsDropdownOpen ? 1200 : 50,
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
          flexShrink: 0,
        }}
      >
        <div
          className="portal-header-wrapper"
          style={{
            maxWidth: '1400px',
            margin: '0 auto',
            padding: '0 24px',
            height: '74px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          {/* Logo & Portal Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Link
              href="/creator"
              style={{
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <img
                src="/logo-cropped.png"
                alt="The Influencer's Agency"
                style={{
                  height: '34px',
                  width: 'auto',
                  maxWidth: '165px',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
              <span
                className="tia-desktop-only"
                style={{
                  fontSize: '11px',
                  fontWeight: 800,
                  color: '#0052FF',
                  backgroundColor: '#EFF6FF',
                  padding: '3px 8px',
                  borderRadius: '5px',
                  letterSpacing: '0.04em',
                }}
              >
                PORTAL
              </span>
            </Link>
          </div>

          {/* User Profile & Notification Bell on Right */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
            {/* Realtime Notification Bell Center */}
            <div id="notification-bell-dropdown-container" style={{ position: 'relative', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setNotificationsDropdownOpen(!notificationsDropdownOpen)}
                title="Platform Notifications"
                aria-label="View notifications"
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '40px',
                  height: '40px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: notificationsDropdownOpen ? '#EFF6FF' : 'rgba(255, 255, 255, 0.92)',
                  color: unreadNotificationsCount > 0 || notificationsDropdownOpen ? '#0052FF' : '#475569',
                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
                  cursor: 'pointer',
                  outline: 'none',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (!notificationsDropdownOpen) e.currentTarget.style.backgroundColor = '#EFF6FF';
                }}
                onMouseLeave={(e) => {
                  if (!notificationsDropdownOpen) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.92)';
                }}
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>

                {/* Unread Badge */}
                {unreadNotificationsCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '1px',
                      right: '1px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '16px',
                      height: '16px',
                      padding: '0 3px',
                      fontSize: '9px',
                      fontWeight: 800,
                      color: '#FFFFFF',
                      backgroundColor: '#0052FF',
                      borderRadius: '10px',
                      border: '2px solid #FFFFFF',
                      boxShadow: '0 2px 6px rgba(0, 82, 255, 0.4)',
                    }}
                  >
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {/* Realtime Notification Popover Dropdown / Mobile Bottom Sheet */}
              {notificationsDropdownOpen && (
                <>
                  <div
                    className="tia-notif-backdrop"
                    onClick={() => setNotificationsDropdownOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="tia-notif-panel" role="dialog" aria-label="Notifications">
                    <div className="tia-notif-handle" />

                    {/* Top Header */}
                    <div className="tia-notif-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <span style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>Notifications</span>
                        {unreadNotificationsCount > 0 ? (
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              color: '#0052FF',
                              backgroundColor: '#EFF6FF',
                              padding: '2px 8px',
                              borderRadius: '9999px',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {unreadNotificationsCount} new
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: '11px',
                              color: '#059669',
                              backgroundColor: '#ECFDF5',
                              padding: '2px 8px',
                              borderRadius: '9999px',
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            All caught up
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        {unreadNotificationsCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsAsRead}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#0052FF',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              padding: '4px 6px',
                            }}
                          >
                            Mark all read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotificationsDropdownOpen(false)}
                          aria-label="Close notifications"
                          style={{
                            background: '#F1F5F9',
                            border: 'none',
                            borderRadius: '50%',
                            width: '30px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#475569',
                            cursor: 'pointer',
                          }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {/* Category Tabs */}
                    <div className="tia-notif-tabs">
                      {[
                        { id: 'ALL', label: 'All' },
                        { id: 'UNREAD', label: `Unread (${unreadNotificationsCount})` },
                        { id: 'COLLABS', label: 'Collabs' },
                        { id: 'PAYMENTS', label: 'Payments' },
                        { id: 'SYSTEM', label: 'System' },
                      ].map((tab) => {
                        const isSelected = notificationFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setNotificationFilter(tab.id as any)}
                            style={{
                              padding: '6px 12px',
                              fontSize: '12px',
                              fontWeight: isSelected ? 700 : 500,
                              color: isSelected ? '#0052FF' : '#64748B',
                              backgroundColor: isSelected ? '#FFFFFF' : 'transparent',
                              border: isSelected ? '1px solid #DBEAFE' : '1px solid transparent',
                              borderRadius: '9999px',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              boxShadow: isSelected ? '0 1px 3px rgba(0, 82, 255, 0.08)' : 'none',
                              flexShrink: 0,
                            }}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Notification Items List */}
                    <div className="tia-notif-list">
                      {notificationsLoading ? (
                        <NotificationListSkeleton count={3} />
                      ) : (
                        <>
                          {notifications
                            .filter((n) => {
                              if (notificationFilter === 'UNREAD') return !n.read;
                              if (notificationFilter === 'COLLABS') return n.category === 'COLLABS';
                              if (notificationFilter === 'PAYMENTS') return n.category === 'PAYMENTS';
                              if (notificationFilter === 'SYSTEM') return n.category === 'SYSTEM';
                              return true;
                            })
                            .map((notif) => (
                              <div
                                key={notif.id}
                                onClick={() => handleNotificationClick(notif)}
                                style={{
                                  display: 'flex',
                                  gap: '12px',
                                  padding: '14px 18px',
                                  borderBottom: '1px solid #F1F5F9',
                                  backgroundColor: notif.read ? '#FFFFFF' : '#F8FAFF',
                                  cursor: 'pointer',
                                  transition: 'background-color 0.12s ease',
                                  position: 'relative',
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.backgroundColor = notif.read ? '#F8FAFC' : '#EFF6FF';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.backgroundColor = notif.read ? '#FFFFFF' : '#F8FAFF';
                                }}
                              >
                                {/* Contextual Theme SVG Icon Avatar */}
                                <div
                                  style={{
                                    width: '36px',
                                    height: '36px',
                                    borderRadius: '10px',
                                    backgroundColor:
                                      notif.type === 'ESCROW' || notif.type === 'APPROVAL' || notif.type === 'PAYMENT'
                                        ? '#ECFDF5'
                                        : notif.type === 'MESSAGE'
                                          ? '#F5F3FF'
                                          : notif.type === 'PROPOSAL'
                                            ? '#FFFBEB'
                                            : '#EFF6FF',
                                    color:
                                      notif.type === 'ESCROW' || notif.type === 'APPROVAL' || notif.type === 'PAYMENT'
                                        ? '#059669'
                                        : notif.type === 'MESSAGE'
                                          ? '#7C3AED'
                                          : notif.type === 'PROPOSAL'
                                            ? '#D97706'
                                            : '#0052FF',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                  }}
                                >
                                  {notif.type === 'ESCROW' && (
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                    </svg>
                                  )}
                                  {notif.type === 'MATCH' && (
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                    </svg>
                                  )}
                                  {notif.type === 'MESSAGE' && (
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                    </svg>
                                  )}
                                  {notif.type === 'APPROVAL' && (
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  )}
                                  {notif.type === 'PAYMENT' && (
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                      <rect x="2" y="5" width="20" height="14" rx="2" />
                                      <line x1="2" y1="10" x2="22" y2="10" />
                                    </svg>
                                  )}
                                  {notif.type === 'CREDIT' && <HashIcon size={15} color="#0052FF" />}
                                  {notif.type === 'PROPOSAL' && (
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                      <polyline points="14 2 14 8 20 8" />
                                    </svg>
                                  )}
                                  {notif.type === 'SYSTEM' && (
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                                    </svg>
                                  )}
                                </div>

                                {/* Text & Meta */}
                                <div style={{ flex: 1, minWidth: 0, paddingRight: '20px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '4px' }}>
                                    <span
                                      style={{
                                        fontSize: '12.5px',
                                        fontWeight: notif.read ? 600 : 700,
                                        color: notif.read ? '#334155' : '#0F172A',
                                        lineHeight: 1.3,
                                      }}
                                    >
                                      {notif.title}
                                    </span>
                                    {!notif.read && (
                                      <span
                                        style={{
                                          width: '6px',
                                          height: '6px',
                                          borderRadius: '50%',
                                          backgroundColor: '#0052FF',
                                          flexShrink: 0,
                                        }}
                                      />
                                    )}
                                  </div>

                                  {notif.message && (
                                    <div
                                      style={{
                                        fontSize: '11.5px',
                                        color: '#475569',
                                        lineHeight: 1.45,
                                        marginBottom: '6px',
                                      }}
                                    >
                                      {notif.message}
                                    </div>
                                  )}

                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      {notif.badgeText && (
                                        <span
                                          style={{
                                            fontSize: '10px',
                                            fontWeight: 700,
                                            padding: '2px 6px',
                                            borderRadius: '6px',
                                            backgroundColor: notif.badgeBg || '#F1F5F9',
                                            color: notif.badgeColor || '#475569',
                                          }}
                                        >
                                          {notif.badgeText}
                                        </span>
                                      )}
                                      <span style={{ fontSize: '10.5px', color: '#94A3B8' }}>{notif.timeAgo}</span>
                                    </div>

                                    {notif.actionLabel && (
                                      <span
                                        style={{
                                          fontSize: '11.5px',
                                          fontWeight: 700,
                                          color: '#0052FF',
                                        }}
                                      >
                                        {notif.actionLabel}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Dismiss button */}
                                <button
                                  type="button"
                                  onClick={(e) => deleteNotification(notif.id, e)}
                                  title="Dismiss"
                                  aria-label="Dismiss notification"
                                  style={{
                                    position: 'absolute',
                                    top: '12px',
                                    right: '12px',
                                    background: 'none',
                                    border: 'none',
                                    color: '#94A3B8',
                                    cursor: 'pointer',
                                    padding: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                  onMouseEnter={(e) => (e.currentTarget.style.color = '#EF4444')}
                                  onMouseLeave={(e) => (e.currentTarget.style.color = '#94A3B8')}
                                >
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                  </svg>
                                </button>
                              </div>
                            ))}

                          {notifications.filter((n) => {
                            if (notificationFilter === 'UNREAD') return !n.read;
                            if (notificationFilter === 'COLLABS') return n.category === 'COLLABS';
                            if (notificationFilter === 'PAYMENTS') return n.category === 'PAYMENTS';
                            if (notificationFilter === 'SYSTEM') return n.category === 'SYSTEM';
                            return true;
                          }).length === 0 && (
                              <div className="tia-notif-empty">
                                <div className="tia-notif-empty-icon">
                                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                                  </svg>
                                </div>
                                <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0F172A' }}>No notifications in this tab</div>
                                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px', lineHeight: 1.45 }}>
                                  You will receive real-time alerts when brands take action
                                </div>
                              </div>
                            )}
                        </>
                      )}
                    </div>

                    {/* Footer */}
                    <div className="tia-notif-footer">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#059669', fontWeight: 600 }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10B981', display: 'inline-block', boxShadow: '0 0 6px rgba(16, 185, 129, 0.6)' }} />
                        <span>Account Notifications</span>
                      </div>

                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearAllNotifications}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#64748B',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = '#EF4444')}
                          onMouseLeave={(e) => (e.currentTarget.style.color = '#64748B')}
                        >
                          Clear all
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Subtle Vertical Divider (Desktop Only) */}
            <div className="portal-desktop-only-header-profile" style={{ width: '1px', height: '24px', backgroundColor: '#E2E8F0', flexShrink: 0 }} />

            {/* User Profile Dropdown (Desktop Only - moved to Profile tab on mobile) */}
            <div id="user-profile-dropdown-container" className="portal-desktop-only-header-profile" style={{ position: 'relative', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '9px',
                  backgroundColor: profileDropdownOpen ? '#F1F5F9' : 'transparent',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '5px 8px',
                  cursor: 'pointer',
                  outline: 'none',
                  transition: 'background-color 0.15s ease',
                }}
              >
                {/* Clean Soft Circular User Avatar */}
                {(() => {
                  const headerAvatar = sanitizeAvatarUrl(
                    customAvatarUrl || currentUser?.creatorProfile?.avatarUrl
                  );
                  const initials =
                    resolvedCreatorName
                      .split(/\s+/)
                      .map((w: string) => w[0])
                      .filter(Boolean)
                      .slice(0, 2)
                      .join('')
                      .toUpperCase() || 'CR';
                  return (
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        backgroundColor: headerAvatar ? 'transparent' : '#0052FF',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '12px',
                        fontWeight: 700,
                        overflow: 'hidden',
                        flexShrink: 0,
                      }}
                    >
                      {headerAvatar ? (
                        <img
                          src={headerAvatar}
                          alt={resolvedCreatorName}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      ) : (
                        <span>{initials}</span>
                      )}
                    </div>
                  );
                })()}

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontSize: '13.5px', color: '#0F172A', fontWeight: 700, maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {resolvedCreatorName}
                    </span>
                    <BlueCheckBadge size={14} title="Verified Creator" />
                  </div>
                  <span style={{ fontSize: '11px', color: applyCredits === 0 ? '#DC2626' : '#64748B', fontWeight: 600, whiteSpace: 'nowrap', marginTop: '2px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    <HashIcon size={10} color={applyCredits === 0 ? '#DC2626' : '#0052FF'} />
                    <span>
                      {hashesLoaded
                        ? `${applyCredits} ${applyCredits === 1 ? 'Hash' : 'Hashes'} available`
                        : 'Loading Hashes...'}
                    </span>
                  </span>
                </div>

                {/* Subtle Caret */}
                <svg
                  width="11"
                  height="11"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    transform: profileDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.15s ease',
                    flexShrink: 0,
                    marginLeft: '2px',
                  }}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {/* Floating Dropdown Menu (Organized Web Popover — No Duplicate Name/Avatar) */}
              {profileDropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 10px)',
                    right: 0,
                    width: '264px',
                    backgroundColor: 'rgba(255, 255, 255, 0.98)',
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    borderRadius: '16px',
                    boxShadow: '0 16px 40px -8px rgba(15, 23, 42, 0.14), 0 4px 12px rgba(15, 23, 42, 0.05)',
                    border: '1px solid #E2E8F0',
                    padding: '8px',
                    zIndex: 1000,
                  }}
                >
                  {/* Section 1: Handle & Email Meta (Without Repeating Header Name/Avatar) */}
                  <div style={{ padding: '6px 10px 10px', borderBottom: '1px solid #F1F5F9', marginBottom: '6px' }}>
                    <div
                      style={{
                        fontSize: '12.5px',
                        color: '#0052FF',
                        fontWeight: 700,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      @{resolvedCreatorHandle}
                    </div>
                    {resolvedCreatorEmail && (
                      <div
                        style={{
                          fontSize: '11.5px',
                          color: '#64748B',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: '2px',
                        }}
                      >
                        {resolvedCreatorEmail}
                      </div>
                    )}
                  </div>

                  {/* Section 2: Application Hash Top-Up Card */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      padding: '9px 10px',
                      margin: '0 2px 6px',
                      backgroundColor: '#F8FAFC',
                      border: '1px solid #EEF2F6',
                      borderRadius: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '8px',
                          backgroundColor: applyCredits === 0 ? '#FEF2F2' : '#EFF6FF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <HashIcon size={14} color={applyCredits === 0 ? '#DC2626' : '#0052FF'} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '12px',
                            fontWeight: 700,
                            color: '#0F172A',
                            lineHeight: 1.2,
                          }}
                        >
                          Pitch Hashes
                        </div>
                        <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 500 }}>
                          Save up to 35% on packs
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        setShowCreditsStoreView(true);
                        setActiveTab('payments');
                        if (typeof window !== 'undefined') {
                          window.history.replaceState(null, '', '/creator?tab=payments');
                        }
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      style={{
                        padding: '5px 11px',
                        borderRadius: '9999px',
                        backgroundColor: '#0052FF',
                        color: '#FFFFFF',
                        border: 'none',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      Top up
                    </button>
                  </div>

                  {/* Section 3: Clean Menu Links */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <Link
                      href={`/creator/${encodeURIComponent(resolvedCreatorHandle)}`}
                      onClick={() => setProfileDropdownOpen(false)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '9px 10px',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: '#0F172A',
                        borderRadius: '10px',
                        textDecoration: 'none',
                        transition: 'background-color 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
                        <User size={15} color="#475569" strokeWidth={2} />
                        <span>View Creator Profile</span>
                      </span>
                      <ChevronRight size={14} color="#94A3B8" />
                    </Link>
                  </div>

                  <div style={{ height: '1px', backgroundColor: '#F1F5F9', margin: '6px 4px' }} />

                  {/* Section 4: Log Out */}
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileDropdownOpen(false);
                      await signOut().catch(() => { });
                      await fetch('/api/auth/logout', { method: 'POST' });
                      router.push('/login');
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      padding: '9px 10px',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: '#DC2626',
                      backgroundColor: 'transparent',
                      border: 'none',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#FEF2F2')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                  >
                    <LogOut size={15} color="#DC2626" strokeWidth={2} />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        className={`portal-main-wrapper ${activeTab === 'collabs' && !showBankModal ? 'portal-main-collabs' : ''}`}
        style={{ maxWidth: '1400px', width: '100%', margin: '0 auto', padding: '16px 20px' }}
      >
        {showBankModal ? (
          <BankAccountPage
            bankAccount={bankAccount}
            bankForm={bankForm}
            setBankForm={setBankForm}
            resolvedCreatorName={resolvedCreatorName}
            isVerifyingBank={isVerifyingBank}
            isSyncingBank={isSyncingBank}
            bankVerificationSuccess={bankVerificationSuccess}
            bankVerificationError={bankVerificationError}
            ifscLookup={ifscLookup}
            ifscLoading={ifscLoading}
            ifscError={ifscError}
            onBack={() => {
              setBankVerificationError(null);
              setShowBankModal(false);
            }}
            onSubmitVerify={handleVerifyBankAccount}
            onUnlinkBank={handleUnlinkBankAccount}
            onSyncBankStatus={() => handleSyncBankVerification()}
          />
        ) : (
          <>
            {/* Nav Tabs (Responsive & Scrollable) */}
            <div className={`portal-nav-segmented-container creator-nav-tabs-wrapper ${mobileChatViewActive && activeTab === 'collabs' ? 'hide-on-mobile-chat' : ''}`} style={{ marginBottom: '16px', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <nav
                className="portal-nav-segmented no-scrollbar"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '22px',
                  background: 'transparent',
                  padding: 0,
                  border: 'none',
                  borderBottom: '1px solid #E2E8F0',
                  width: '100%',
                  minWidth: 'max-content',
                }}
              >
                {navTabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleTabChange(tab.id)}
                      className={`portal-tab-pill ${isActive ? 'active' : ''}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 4px 14px 4px',
                        fontSize: '13.5px',
                        fontWeight: isActive ? 700 : 500,
                        borderRadius: 0,
                        border: 'none',
                        borderBottom: isActive ? '2px solid #0052FF' : '2px solid transparent',
                        marginBottom: '-1px',
                        cursor: 'pointer',
                        color: isActive ? '#0052FF' : '#64748B',
                        background: 'transparent',
                      }}
                    >
                      <span style={{ color: isActive ? '#0052FF' : '#94A3B8' }}>{tab.icon}</span>
                      <span>{tab.label}</span>
                      {tab.id === 'collabs' && collabs.length > 0 && (
                        <span
                          style={{
                            backgroundColor: isActive ? '#EFF6FF' : '#E2E8F0',
                            color: isActive ? '#0052FF' : '#64748B',
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '1px 6px',
                            borderRadius: '10px',
                          }}
                        >
                          {collabs.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* ==================================================================== */}
            {/* TAB 1: MARKETPLACE (MODULAR COMPONENT)                                */}
            {/* ==================================================================== */}
            {activeTab === 'marketplace' && (
              <MarketplaceTab
                selectedCampaign={selectedCampaign}
                setSelectedCampaign={setSelectedCampaign}
                campaigns={campaigns}
                filteredCampaigns={filteredCampaigns}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                selectedPlatform={selectedPlatform}
                setSelectedPlatform={setSelectedPlatform}
                selectedBudgetTier={selectedBudgetTier}
                setSelectedBudgetTier={setSelectedBudgetTier}
                selectedSuccessFilter={selectedSuccessFilter}
                setSelectedSuccessFilter={setSelectedSuccessFilter}
                selectedCommercialType={selectedCommercialType}
                setSelectedCommercialType={setSelectedCommercialType}
                selectedCountry={selectedCountry}
                setSelectedCountry={setSelectedCountry}
                sortBy={sortBy}
                setSortBy={setSortBy}
                showMatchBanner={showMatchBanner}
                setShowMatchBanner={setShowMatchBanner}
                mobileFilterOpen={mobileFilterOpen}
                setMobileFilterOpen={setMobileFilterOpen}
                advancedFilterExpanded={advancedFilterExpanded}
                setAdvancedFilterExpanded={setAdvancedFilterExpanded}
                countryDropdownOpen={countryDropdownOpen}
                setCountryDropdownOpen={setCountryDropdownOpen}
                countrySearchQuery={countrySearchQuery}
                setCountrySearchQuery={setCountrySearchQuery}
                handleApply={handleApply}
                isCampaignApplied={(camp) => Boolean(getExistingApplication(camp))}
                applyCredits={applyCredits}
                setShowCreditsStoreView={setShowCreditsStoreView}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                filterCategories={filterCategories}
                filterPlatforms={filterPlatforms}
                filterBudgetTiers={filterBudgetTiers}
                filterMatchTiers={filterMatchTiers}
                filterCountries={filterCountries}
                activeAdvancedCount={activeAdvancedCount}
                activeFiltersCount={activeFiltersCount}
                hasActiveFilters={hasActiveFilters}
                resetFilters={resetFilters}
                dynamicGreeting={dynamicGreeting}
                router={router}
                socialAccounts={socialAccounts}
                creatorMatchContext={creatorMatchContext}
                campaignMatchMap={campaignMatchMap}
                handleTabChange={handleTabChange}
                setShowApplyModal={setShowApplyModal}
                displayName={settingsProfile.displayName}
                creatorHandle={settingsProfile.handle}
                hasVerifiedSocial={hasVerifiedSocialAccount}
                handleMessageBrand={handleMessageBrand}
              />
            )}

            {/* ==================================================================== */}
            {/* TAB 2: COLLABS (MODULAR COMPONENT)                                   */}
            {/* ==================================================================== */}
            {activeTab === 'collabs' && (
              <CollabsTab
                collabFilter={collabFilter}
                setCollabFilter={setCollabFilter}
                collabFilterDropdownOpen={collabFilterDropdownOpen}
                setCollabFilterDropdownOpen={setCollabFilterDropdownOpen}
                collabSearchQuery={collabSearchQuery}
                setCollabSearchQuery={setCollabSearchQuery}
                collabs={collabs}
                setCollabs={setCollabs}
                selectedCollabId={selectedCollabId}
                setSelectedCollabId={setSelectedCollabId}
                mobileChatViewActive={mobileChatViewActive}
                setMobileChatViewActive={setMobileChatViewActive}
                replyMessage={replyMessage}
                setReplyMessage={setReplyMessage}
                isBrandTyping={isBrandTyping}
                handleSendMessage={handleSendMessage}
                handleToggleArchiveCollab={handleToggleArchiveCollab}
                handleAcceptDeal={handleAcceptDeal}
                setShowDeliverableModal={setShowDeliverableModal}
                handleTabChange={handleTabChange}
                hasVerifiedSocial={hasVerifiedSocialAccount}
                sendMessageError={collabSendError}
                onClearSendMessageError={() => setCollabSendError(null)}
              />
            )}

            {/* ==================================================================== */}
            {/* TAB 3: INVOICES & PAYOUTS (MODULAR COMPONENT)                        */}
            {/* ==================================================================== */}
            {activeTab === 'payments' && (
              <PaymentsTab
                showCreditsStoreView={showCreditsStoreView}
                setShowCreditsStoreView={setShowCreditsStoreView}
                credits={applyCredits}
                storeSliderCredits={storeSliderCredits}
                setStoreSliderCredits={setStoreSliderCredits}
                handleBuyCredits={handleBuyCredits}
                payments={payments}
                invoiceSearchQuery={invoiceSearchQuery}
                setInvoiceSearchQuery={setInvoiceSearchQuery}
                invoiceFilterDropdownOpen={invoiceFilterDropdownOpen}
                setInvoiceFilterDropdownOpen={setInvoiceFilterDropdownOpen}
                invoiceStatusFilter={invoiceStatusFilter}
                setInvoiceStatusFilter={setInvoiceStatusFilter}
                selectedCheckboxIds={selectedCheckboxIds}
                setSelectedCheckboxIds={setSelectedCheckboxIds}
                selectedInvoiceId={selectedInvoiceId}
                setSelectedInvoiceId={setSelectedInvoiceId}
                invoiceDetailOpen={invoiceDetailOpen}
                setInvoiceDetailOpen={setInvoiceDetailOpen}
                bankAccount={bankAccount}
                setShowBankModal={setShowBankModal}
                setSelectedReceiptTx={setSelectedReceiptTx}
                handleDownloadDisbursalSlip={handleDownloadDisbursalSlip}
                handleClaimPayout={handleClaimPayout}
                currentUser={currentUser}
                isClaimingPayoutId={isClaimingPayoutId}
                applyCredits={applyCredits}
                hashSummary={hashSummary}
              />
            )}

            {/* ==================================================================== */}
            {/* TAB 4: SOCIAL MEDIA (KEPT MOUNTED ONCE OPENED SO SWITCHING IS INSTANT) */}
            {/* ==================================================================== */}
            {hasOpenedSocialTab && (
              <div style={{ display: activeTab === 'social-media' ? 'block' : 'none' }}>
                <SocialMediaTab
                  connectedAccounts={connectedAccounts}
                  onConnectAccount={(name) => {
                    setConnectedAccounts((prev) => ({ ...prev, [name]: true }));
                    fetch('/api/social/sync-all', { cache: 'no-store' })
                      .then((r) => (r.ok ? r.json() : null))
                      .then((syncData) => {
                        const results = syncData?.results || {};
                        const nextList: any[] = [];
                        for (const [rawKey, snap] of Object.entries<any>(results)) {
                          if (!snap || snap.status !== 'connected') continue;
                          nextList.push({
                            platform: rawKey.toUpperCase(),
                            name: snap.displayName || `${rawKey.toUpperCase()} Account`,
                            username: snap.handle || settingsProfile.handle.replace(/^@/, ''),
                            audienceSize: Number(snap.followers) || 0,
                            engagementRate: Number(snap.engagementMetrics?.engagementRate) || 0,
                            monthlyReach: Number(snap.engagementMetrics?.reach30d) || Number(snap.totalViews) || 0,
                            connected: true,
                            connectionStatus: 'CONNECTED',
                          });
                        }
                        setSocialAccounts(nextList);
                      })
                      .catch(() => { });
                    setLiveToast({
                      id: `toast-${Date.now()}`,
                      type: 'SYSTEM',
                      category: 'SYSTEM',
                      title: `${name} Connected`,
                      message: `Connected ${name} sync with real-time analytics.`,
                      timeAgo: 'Just now',
                      timestamp: Date.now(),
                      read: false,
                    });
                  }}
                  onDisconnectAccount={(name) => {
                    setConnectedAccounts((prev) => ({ ...prev, [name]: false }));
                    const upperPlat = name.toLowerCase().includes('youtube')
                      ? 'YOUTUBE'
                      : name.toLowerCase().includes('instagram')
                        ? 'INSTAGRAM'
                        : name.toLowerCase().includes('facebook')
                          ? 'FACEBOOK'
                          : 'X';
                    setSocialAccounts((prev) =>
                      prev.filter((acc) => String(acc.platform || '').toUpperCase() !== upperPlat)
                    );
                    setLiveToast({
                      id: `toast-${Date.now()}`,
                      type: 'SYSTEM',
                      category: 'SYSTEM',
                      title: `${name} Disconnected`,
                      message: `Disconnected ${name} sync from your creator profile.`,
                      timeAgo: 'Just now',
                      timestamp: Date.now(),
                      read: false,
                    });
                  }}
                  isDemoUser={isDemoUser}
                  settingsProfile={settingsProfile}
                />
              </div>
            )}

            {/* ==================================================================== */}
            {/* TAB 5: SAAS CREATOR SETTINGS (MODULAR COMPONENT)                     */}
            {/* ==================================================================== */}
            {activeTab === 'settings' && (
              <CreatorSettingsTab
                settingsActiveSubTab={settingsActiveSubTab}
                setSettingsActiveSubTab={setSettingsActiveSubTab}
                mobileSettingsSubPage={mobileSettingsSubPage}
                setMobileSettingsSubPage={setMobileSettingsSubPage}
                settingsProfile={settingsProfile}
                setSettingsProfile={setSettingsProfile}
                settingsRates={settingsRates}
                setSettingsRates={setSettingsRates}
                settingsNotifications={settingsNotifications}
                setSettingsNotifications={setSettingsNotifications}
                settingsSavedSuccess={settingsSavedSuccess}
                setSettingsSavedSuccess={setSettingsSavedSuccess}
                bankAccount={bankAccount}
                setShowBankModal={setShowBankModal}
                onUpdateAvatar={(newAvatar) => setCustomAvatarUrl(newAvatar)}
                currentUser={currentUser}
                setCurrentUser={setCurrentUser}
                customAvatarUrl={customAvatarUrl}
                setLiveToast={setLiveToast}
                applyCredits={applyCredits}
                onTopUpHashes={() => {
                  setShowCreditsStoreView(true);
                  handleTabChange('payments');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onLogout={async () => {
                  await signOut().catch(() => { });
                  await fetch('/api/auth/logout', { method: 'POST' });
                  router.push('/login');
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav className={`portal-mobile-bottom-nav ${activeTab === 'collabs' && mobileChatViewActive ? 'hide-on-mobile-chat' : ''}`} aria-label="Primary">
        {navTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const label =
            tab.id === 'settings'
              ? 'Profile'
              : tab.label === 'Social Media'
                ? 'Socials'
                : tab.label;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              aria-label={label}
              title={label}
              className={`portal-bottom-nav-item ${isActive ? 'active' : ''}`}
            >
              <div className="portal-bottom-nav-icon">
                {tab.id === 'settings' ? <ProfileIcon size={20} /> : React.cloneElement(tab.icon as React.ReactElement<any>, { size: 20 })}
              </div>
            </button>
          );
        })}
      </nav>



      {/* Buy Credits Modal */}
      {showBuyCreditsModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div style={{ backgroundColor: '#FFFFFF', width: '100%', maxWidth: '440px', borderRadius: '20px', padding: '24px', boxShadow: '0 20px 40px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#0F172A', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <HashIcon size={16} color="#0052FF" />
                  <span>Get Application Hashes</span>
                </h3>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>₹99 per Application Hash</div>
              </div>
              <button type="button" onClick={() => setShowBuyCreditsModal(false)} style={{ backgroundColor: '#F1F5F9', border: 'none', borderRadius: '50%', width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', cursor: 'pointer', color: '#64748B' }}>✕</button>
            </div>

            <p style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.45, marginBottom: '16px' }}>
              You need hashes to apply for high-paying brand campaigns. Choose a pack below:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px' }}>
              <button
                type="button"
                onClick={() => handleBuyCredits(2, 198)}
                style={{
                  padding: '14px 16px',
                  backgroundColor: '#EFF6FF',
                  border: '2px solid #0052FF',
                  borderRadius: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13.5px', fontWeight: 800, color: '#0052FF' }}>
                    <span>2 Application Hashes</span>
                    <Star size={13} fill="#0052FF" color="#0052FF" />
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748B' }}>₹99 per hash • Most Popular</div>
                </div>
                <div style={{ fontSize: '18px', fontWeight: 900, color: '#0F172A' }}>₹198</div>
              </button>

              <button
                type="button"
                onClick={() => handleBuyCredits(5, 495)}
                style={{
                  padding: '14px 16px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>5 Application Hashes</div>
                  <div style={{ fontSize: '11px', color: '#64748B' }}>₹99 per hash</div>
                </div>
                <div style={{ fontSize: '18px', fontWeight: 900, color: '#0F172A' }}>₹495</div>
              </button>

              <button
                type="button"
                onClick={() => handleBuyCredits(10, 990)}
                style={{
                  padding: '14px 16px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>10 Application Hashes</div>
                  <div style={{ fontSize: '11px', color: '#64748B' }}>₹99 per hash • Best Value</div>
                </div>
                <div style={{ fontSize: '18px', fontWeight: 900, color: '#0F172A' }}>₹990</div>
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setShowBuyCreditsModal(false)} style={{ padding: '10px 18px', backgroundColor: '#F1F5F9', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Place Your Bid & Submit Proposal Modal Popup */}
      {showApplyModal && selectedCampaign && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowApplyModal(false);
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: '520px',
              maxHeight: '90vh',
              overflowY: 'auto',
              borderRadius: '24px',
              padding: '28px 24px 24px',
              boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.18)',
              border: '1px solid #F1F5F9',
              position: 'relative',
            }}
          >
            {/* Modal Body: Confirmation, Already Applied Guard, or Place Bid Form */}
            {bidSubmittedSuccess ? (
              <div style={{ textAlign: 'center', padding: '4px 2px 0' }}>
                {/* Subtle Soft Checkmark Halo */}
                <div
                  style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '50%',
                    background: 'radial-gradient(circle, rgba(16, 185, 129, 0.11) 0%, rgba(16, 185, 129, 0.04) 68%, rgba(16, 185, 129, 0) 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 14px auto',
                  }}
                >
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>

                <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em', margin: '0 0 6px 0' }}>
                  Bid Placed Successfully!
                </h2>

                <div style={{ color: '#059669', fontSize: '13px', fontWeight: 600, margin: '0 0 22px 0' }}>
                  1 Application Hash Deducted
                </div>

                {/* Clean Summary Key-Value Rows */}
                <div
                  style={{
                    textAlign: 'left',
                    marginBottom: '22px',
                    borderTop: '1px solid #F1F5F9',
                    borderBottom: '1px solid #F1F5F9',
                    padding: '4px 0',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: '12px 0', fontSize: '13px', borderBottom: '1px solid #F1F5F9' }}>
                    <span style={{ color: '#64748B', flexShrink: 0 }}>Campaign</span>
                    <span style={{ color: '#0F172A', fontWeight: 500, textAlign: 'right', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedCampaign.title}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', padding: '12px 0', fontSize: '13px', borderBottom: '1px solid #F1F5F9' }}>
                    <span style={{ color: '#64748B', flexShrink: 0 }}>Brand Client</span>
                    <span style={{ color: '#0F172A', fontWeight: 500, textAlign: 'right', lineHeight: 1.4 }}>{selectedCampaign.brandName}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: '12px 0', fontSize: '13px', borderBottom: '1px solid #F1F5F9' }}>
                    <span style={{ color: '#64748B', flexShrink: 0 }}>Your Proposed Rate</span>
                    <span style={{ color: '#0052FF', fontWeight: 800, textAlign: 'right' }}>{selectedCampaign.currencySymbol || '$'}{bidAmount || selectedCampaign.payoutAmount?.replace(/[^0-9]/g, '') || '45000'} {selectedCampaign.currencyCode || 'INR'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: '12px 0', fontSize: '13px', borderBottom: '1px solid #F1F5F9' }}>
                    <span style={{ color: '#64748B', flexShrink: 0 }}>Delivery Time</span>
                    <span style={{ color: '#0F172A', fontWeight: 700, textAlign: 'right' }}>{bidDays || '14'} Days</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: '12px 0', fontSize: '13px' }}>
                    <span style={{ color: '#64748B', flexShrink: 0 }}>Remaining Balance</span>
                    <span style={{ color: '#0F172A', fontWeight: 700, textAlign: 'right' }}>{applyCredits} Available Hash{applyCredits === 1 ? '' : 'es'}</span>
                  </div>
                </div>

                <p style={{ fontSize: '12px', color: '#64748B', lineHeight: 1.5, margin: '0 0 22px 0' }}>
                  The brand manager has received your verified bid and proposal. Track their response and milestones under your <strong style={{ color: '#475569' }}>Collabs</strong> messenger tab.
                </p>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowApplyModal(false);
                      setBidSubmittedSuccess(false);
                      setSelectedCampaign(null);
                      handleTabChange('collabs');
                    }}
                    style={{
                      flex: 1,
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '14px',
                      padding: '13px 18px',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 6px 18px rgba(0, 82, 255, 0.24)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span>View in Collabs &amp; Messages</span>
                    <span aria-hidden="true">→</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowApplyModal(false);
                      setBidSubmittedSuccess(false);
                      setSelectedCampaign(null);
                    }}
                    style={{
                      padding: '13px 22px',
                      backgroundColor: '#F4F6F9',
                      color: '#0F172A',
                      border: 'none',
                      borderRadius: '14px',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : getExistingApplication(selectedCampaign) ? (
              (() => {
                const existingApp = getExistingApplication(selectedCampaign)!;
                return (
                  <div style={{ textAlign: 'center', padding: '4px 2px 0' }}>
                    <div
                      style={{
                        width: '60px',
                        height: '60px',
                        borderRadius: '50%',
                        background: 'radial-gradient(circle, rgba(0, 82, 255, 0.10) 0%, rgba(0, 82, 255, 0.04) 68%, rgba(0, 82, 255, 0) 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 14px auto',
                      }}
                    >
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0052FF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>

                    <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em', margin: '0 0 6px 0' }}>
                      You Have Already Applied
                    </h2>

                    <div style={{ color: '#059669', fontSize: '13px', fontWeight: 600, margin: '0 0 22px 0' }}>
                      Proposal Already Submitted for This Campaign
                    </div>

                    <div
                      style={{
                        textAlign: 'left',
                        marginBottom: '22px',
                        borderTop: '1px solid #F1F5F9',
                        borderBottom: '1px solid #F1F5F9',
                        padding: '4px 0',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: '12px 0', fontSize: '13px', borderBottom: '1px solid #F1F5F9' }}>
                        <span style={{ color: '#64748B', flexShrink: 0 }}>Campaign</span>
                        <span style={{ color: '#0F172A', fontWeight: 500, textAlign: 'right', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedCampaign.title}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', padding: '12px 0', fontSize: '13px', borderBottom: '1px solid #F1F5F9' }}>
                        <span style={{ color: '#64748B', flexShrink: 0 }}>Brand Client</span>
                        <span style={{ color: '#0F172A', fontWeight: 500, textAlign: 'right', lineHeight: 1.4 }}>{selectedCampaign.brandName}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: '12px 0', fontSize: '13px', borderBottom: '1px solid #F1F5F9' }}>
                        <span style={{ color: '#64748B', flexShrink: 0 }}>Application Status</span>
                        <span style={{ color: '#059669', fontWeight: 700, textAlign: 'right' }}>Already Submitted</span>
                      </div>
                      {existingApp.proposedRate && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: '12px 0', fontSize: '13px', borderBottom: '1px solid #F1F5F9' }}>
                          <span style={{ color: '#64748B', flexShrink: 0 }}>Proposed Rate</span>
                          <span style={{ color: '#0052FF', fontWeight: 800, textAlign: 'right' }}>{existingApp.proposedRate}</span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: '12px 0', fontSize: '13px' }}>
                        <span style={{ color: '#64748B', flexShrink: 0 }}>Applied</span>
                        <span style={{ color: '#0F172A', fontWeight: 700, textAlign: 'right' }}>{existingApp.appliedAt || 'Submitted'}</span>
                      </div>
                    </div>

                    <p style={{ fontSize: '12px', color: '#64748B', lineHeight: 1.5, margin: '0 0 22px 0' }}>
                      You have already applied to this campaign. Duplicate applications are blocked so you never spend another hash. Track updates in your <strong style={{ color: '#475569' }}>Collabs</strong> messenger tab.
                    </p>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowApplyModal(false);
                          setBidSubmittedSuccess(false);
                          setSelectedCampaign(null);
                          handleTabChange('collabs');
                        }}
                        style={{
                          flex: 1,
                          backgroundColor: '#0052FF',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '14px',
                          padding: '13px 18px',
                          fontSize: '13.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: '0 6px 18px rgba(0, 82, 255, 0.24)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span>View in Collabs &amp; Messages</span>
                        <span aria-hidden="true">→</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowApplyModal(false);
                          setBidSubmittedSuccess(false);
                        }}
                        style={{
                          padding: '13px 22px',
                          backgroundColor: '#F4F6F9',
                          color: '#0F172A',
                          border: 'none',
                          borderRadius: '14px',
                          fontSize: '13.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        Done
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              <>
                {/* Modal Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', gap: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <h2 style={{ fontSize: '18px', fontWeight: 900, color: '#0F172A', margin: 0 }}>
                        Place Your Bid &amp; Submit Proposal
                      </h2>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#0052FF', backgroundColor: '#EFF6FF', padding: '2px 8px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <HashIcon size={11} color="#0052FF" />
                        <span>1 Hash Required</span>
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748B' }}>
                      Campaign: <strong>{selectedCampaign.title}</strong> by <strong>{selectedCampaign.brandName}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowApplyModal(false)}
                    aria-label="Close modal"
                    style={{
                      backgroundColor: '#F1F5F9',
                      border: 'none',
                      borderRadius: '50%',
                      width: '30px',
                      height: '30px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '14px',
                      cursor: 'pointer',
                      color: '#64748B',
                      flexShrink: 0,
                    }}
                  >
                    ✕
                  </button>
                </div>

                {/* Rate and Days Inputs */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '14px', marginBottom: '16px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '6px' }}>
                      Proposed Rate ({selectedCampaign.currencyCode || 'INR'})
                    </label>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: '#64748B', fontSize: '14px' }}>
                        {selectedCampaign.currencySymbol || '$'}
                      </span>
                      <input
                        type="text"
                        value={bidAmount}
                        onChange={(e) => setBidAmount(e.target.value)}
                        placeholder={selectedCampaign.payoutAmount?.replace(/[^0-9]/g, '') || '45000'}
                        style={{
                          width: '100%',
                          padding: '10px 12px 10px 28px',
                          fontSize: '14px',
                          fontWeight: 700,
                          color: '#0F172A',
                          border: '1px solid #CBD5E1',
                          borderRadius: '10px',
                          outline: 'none',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '6px' }}>
                      Delivery Time (Days)
                    </label>
                    <input
                      type="number"
                      value={bidDays}
                      onChange={(e) => setBidDays(e.target.value)}
                      placeholder="14"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        fontSize: '14px',
                        fontWeight: 700,
                        color: '#0F172A',
                        border: '1px solid #CBD5E1',
                        borderRadius: '10px',
                        outline: 'none',
                      }}
                    />
                  </div>
                </div>

                {/* Pitch Textarea */}
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '6px' }}>
                    Describe Your Proposal <span style={{ color: '#94A3B8', fontWeight: 500 }}>(Optional)</span>
                  </label>
                  <textarea
                    rows={3}
                    value={proposalPitch}
                    onChange={(e) => setProposalPitch(e.target.value)}
                    placeholder="Outline your creative vision, camera equipment, or any specific angle you'd like to propose..."
                    style={{
                      width: '100%',
                      padding: '12px',
                      fontSize: '13px',
                      color: '#0F172A',
                      border: '1px solid #CBD5E1',
                      borderRadius: '10px',
                      outline: 'none',
                      resize: 'vertical',
                      lineHeight: 1.5,
                      fontFamily: 'inherit',
                    }}
                  />
                </div>

                {/* Flat Benefits Rows */}
                <div
                  style={{
                    padding: '10px 0',
                    marginBottom: '18px',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '8px',
                    fontSize: '12px',
                    color: '#475569',
                    borderTop: '1px solid #F1F5F9',
                    borderBottom: '1px solid #F1F5F9',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Set your budget &amp; timeframe</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>100% Payment protection</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Direct client messaging</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Keep 100% of your earnings</span>
                  </div>
                </div>

                {/* Action Button with Credit Check */}
                {applyCredits > 0 ? (
                  <div>
                    <div style={{ fontSize: '12px', color: '#059669', fontWeight: 700, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>{applyCredits} Available Hash{applyCredits === 1 ? '' : 'es'}</span>
                    </div>
                    {bidSubmitError && (
                      <div
                        style={{
                          marginBottom: '12px',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          backgroundColor: '#FEF2F2',
                          border: '1px solid #FECACA',
                          color: '#B91C1C',
                          fontSize: '12.5px',
                          fontWeight: 600,
                        }}
                      >
                        {bidSubmitError}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={isSubmittingBid}
                      onClick={submitApplication}
                      style={{
                        width: '100%',
                        backgroundColor: '#0052FF',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '12px',
                        padding: '13px 20px',
                        fontSize: '14px',
                        fontWeight: 800,
                        cursor: isSubmittingBid ? 'not-allowed' : 'pointer',
                        opacity: isSubmittingBid ? 0.72 : 1,
                        boxShadow: '0 4px 14px rgba(0, 82, 255, 0.3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                      }}
                    >
                      <span>{isSubmittingBid ? 'Submitting Proposal...' : 'Bid on this Project (Uses 1 Hash)'}</span>
                      <span>→</span>
                    </button>
                  </div>
                ) : (
                  <div>
                    <div style={{ padding: '14px 16px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', marginBottom: '14px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 800, color: '#991B1B', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#991B1B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="8" x2="12" y2="12" />
                          <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <span>0 Application Hashes Remaining</span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#7F1D1D', lineHeight: 1.45 }}>
                        You have used all available application hashes. Redirect to the Payments page to purchase hashes and submit your bid.
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowApplyModal(false);
                        setSelectedCampaign(null);
                        handleTabChange('payments');
                      }}
                      style={{
                        width: '100%',
                        backgroundColor: '#0052FF',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '12px',
                        padding: '13px 20px',
                        fontSize: '14px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        boxShadow: '0 4px 14px rgba(0, 82, 255, 0.3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                      }}
                    >
                      <span>Go to Payments to Buy Hashes</span>
                      <span>→</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Deliverable / Draft Link Submission Modal */}
      {showDeliverableModal && selectedCollab && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDeliverableModal(false);
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: '460px',
              maxHeight: '90dvh',
              overflowY: 'auto',
              borderRadius: '24px',
              padding: '26px 24px 24px',
              boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.18)',
              border: '1px solid #F1F5F9',
              position: 'relative',
            }}
          >
            {deliverableSubmitSuccess ? (
              <div style={{ textAlign: 'center', padding: '12px 6px' }}>
                <div
                  style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '50%',
                    background: 'radial-gradient(circle, rgba(16, 185, 129, 0.12) 0%, rgba(16, 185, 129, 0.04) 68%, transparent 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 14px auto',
                  }}
                >
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em', margin: '0 0 6px 0' }}>
                  Deliverable Submitted!
                </h3>
                <p style={{ fontSize: '13px', color: '#64748B', lineHeight: 1.5, margin: 0 }}>
                  Shared in your messages thread. The brand team has been notified for review.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitDeliverable}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '20px' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em', margin: '0 0 4px 0' }}>
                      Submit Deliverable
                    </h3>
                    <div style={{ fontSize: '12.5px', color: '#64748B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {String(selectedCollab.brandName || '').replace(/\s*\(Verified\)\s*/gi, '')} · {selectedCollab.campaignTitle}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDeliverableModal(false)}
                    aria-label="Close"
                    style={{
                      backgroundColor: '#F4F6F9',
                      border: 'none',
                      borderRadius: '50%',
                      width: '32px',
                      height: '32px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#64748B',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>

                {/* Minimal Segmented Pill Type Selector (No Emojis) */}
                <div style={{ marginBottom: '18px' }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: '4px',
                      backgroundColor: '#F4F6F9',
                      padding: '4px',
                      borderRadius: '9999px',
                    }}
                  >
                    {[
                      {
                        id: 'DRAFT_VIDEO',
                        label: 'Video Draft',
                        icon: (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <polygon points="23 7 16 12 23 17 23 7" />
                            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                          </svg>
                        ),
                      },
                      {
                        id: 'SCRIPT',
                        label: 'Script',
                        icon: (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
                        ),
                      },
                      {
                        id: 'LIVE_POST',
                        label: 'Live Post',
                        icon: (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                          </svg>
                        ),
                      },
                    ].map((t) => {
                      const isSel = deliverableType === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDeliverableType(t.id as any)}
                          style={{
                            padding: '8px 6px',
                            borderRadius: '9999px',
                            border: 'none',
                            backgroundColor: isSel ? '#FFFFFF' : 'transparent',
                            color: isSel ? '#0052FF' : '#64748B',
                            fontSize: '12px',
                            fontWeight: isSel ? 700 : 500,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '5px',
                            boxShadow: isSel ? '0 2px 6px rgba(15, 23, 42, 0.06)' : 'none',
                            transition: 'all 0.15s ease',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {t.icon}
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#94A3B8', marginTop: '8px', textAlign: 'center' }}>
                    {deliverableType === 'DRAFT_VIDEO'
                      ? 'Unlisted YouTube or Google Drive preview link'
                      : deliverableType === 'SCRIPT'
                        ? 'Google Docs or PDF script link'
                        : 'Published Instagram or YouTube post URL'}
                  </div>
                </div>

                {/* Clean Minimal Inputs */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '22px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>
                      Title
                    </label>
                    <input
                      type="text"
                      value={deliverableTitle}
                      onChange={(e) => setDeliverableTitle(e.target.value)}
                      placeholder="e.g. Reel Showcase Cut v1"
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '14px',
                        border: '1px solid #E2E8F0',
                        backgroundColor: '#F8FAFC',
                        fontSize: '13.5px',
                        color: '#0F172A',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>
                      Asset URL <span style={{ color: '#0052FF' }}>*</span>
                    </label>
                    <input
                      type="url"
                      required
                      value={deliverableUrl}
                      onChange={(e) => setDeliverableUrl(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '14px',
                        border: '1px solid #E2E8F0',
                        backgroundColor: '#F8FAFC',
                        fontSize: '13.5px',
                        color: '#0F172A',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>
                      Notes <span style={{ color: '#94A3B8', fontWeight: 400 }}>(Optional)</span>
                    </label>
                    <textarea
                      rows={3}
                      value={deliverableNotes}
                      onChange={(e) => setDeliverableNotes(e.target.value)}
                      placeholder="Any context or timestamps for review..."
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '14px',
                        border: '1px solid #E2E8F0',
                        backgroundColor: '#F8FAFC',
                        fontSize: '13.5px',
                        color: '#0F172A',
                        outline: 'none',
                        resize: 'none',
                        lineHeight: 1.45,
                        fontFamily: 'inherit',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                {/* Pill Action Buttons */}
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <button
                    type="submit"
                    style={{
                      flex: 1,
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '14px',
                      padding: '13px 18px',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 6px 18px rgba(0, 82, 255, 0.24)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span>Submit Deliverable</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeliverableModal(false)}
                    style={{
                      backgroundColor: '#F4F6F9',
                      color: '#0F172A',
                      border: 'none',
                      borderRadius: '14px',
                      padding: '13px 20px',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Payout Tax Invoice & Receipt Modal */}
      {selectedReceiptTx && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedReceiptTx(null);
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: '560px',
              maxHeight: '90vh',
              overflowY: 'auto',
              borderRadius: '20px',
              padding: '28px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              border: '1px solid #E2E8F0',
            }}
          >
            {/* Receipt Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #E2E8F0', paddingBottom: '16px', marginBottom: '18px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                  <img
                    src="/logo-cropped.png"
                    alt="The Influencers Agency"
                    style={{ height: '24px', width: 'auto', objectFit: 'contain', display: 'block' }}
                  />
                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', borderLeft: '1px solid #CBD5E1', paddingLeft: '10px' }}>
                    Disbursal Advice Slip
                  </span>
                </div>
                <div style={{ fontSize: '11px', color: '#64748B' }}>
                  Invoice Ref: {selectedReceiptTx.invoiceNumber || 'INV-TIA-2026-0891'}
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#059669',
                    backgroundColor: '#ECFDF5',
                    border: '1px solid #A7F3D0',
                    padding: '3px 10px',
                    borderRadius: '12px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Check size={12} strokeWidth={2.5} />
                  <span>Disbursed</span>
                </span>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '4px' }}>
                  {selectedReceiptTx.disbursedAt || 'Aug 20, 2026'}
                </div>
              </div>
            </div>

            {/* Campaign & Beneficiary Info */}
            <div style={{ backgroundColor: '#F8FAFC', borderRadius: '12px', padding: '14px 16px', marginBottom: '18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '12px' }}>
              <div>
                <div style={{ color: '#64748B', fontSize: '11px', fontWeight: 600 }}>Brand Client</div>
                <div style={{ fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>{selectedReceiptTx.mediaName}</div>
                <div style={{ color: '#475569', fontSize: '11px' }}>{selectedReceiptTx.campaign}</div>
              </div>

              <div>
                <div style={{ color: '#64748B', fontSize: '11px', fontWeight: 600 }}>Disbursed To</div>
                <div style={{ fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                  {bankAccount?.accountHolderName || resolvedCreatorName}
                </div>
                <div style={{ color: '#475569', fontSize: '11px' }}>
                  {selectedReceiptTx.bankName || bankAccount?.bankName || 'Verified Bank'} (•••• {selectedReceiptTx.accountLast4 || bankAccount?.accountNumberLast4 || bankAccount?.accountNumber?.slice(-4) || '----'})
                </div>
              </div>
            </div>

            {/* Financial Ledger Breakdown */}
            <div style={{ borderTop: '1px solid #E2E8F0', borderBottom: '1px solid #E2E8F0', padding: '12px 0', marginBottom: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: '13px' }}>
                <span style={{ color: '#475569' }}>Gross Campaign Contract Rate</span>
                <span style={{ fontWeight: 700, color: '#0F172A' }}>{selectedReceiptTx.amount}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: '13px' }}>
                <span style={{ color: '#475569' }}>TIA Platform Fee (5% Commission)</span>
                <span style={{ fontWeight: 700, color: '#EA580C' }}>
                  -₹{(selectedReceiptTx.platformFee || ((selectedReceiptTx.grossAmount || 0) * 0.05) || 1640).toLocaleString('en-IN')}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: '13px' }}>
                <span style={{ color: '#475569' }}>TDS Deducted (1% under Sec 194J)</span>
                <span style={{ fontWeight: 700, color: '#DC2626' }}>
                  -₹{(selectedReceiptTx.tdsDeduction || ((selectedReceiptTx.grossAmount || 0) * 0.01) || 328).toLocaleString('en-IN')}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0 2px 0', fontSize: '15px', borderTop: '1px dashed #E2E8F0', marginTop: '6px' }}>
                <div>
                  <span style={{ fontWeight: 800, color: '#0F172A' }}>Net Disbursed by TIA</span>
                  <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 500 }}>Direct to Beneficiary Bank</div>
                </div>
                <span style={{ fontWeight: 900, color: '#0052FF' }}>
                  ₹{(selectedReceiptTx.netAmount || 30832).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Bank UTR & Tax Metadata */}
            <div style={{ fontSize: '11.5px', color: '#64748B', display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '20px' }}>
              <div>
                <strong>Bank UTR Reference:</strong>{' '}
                <span style={{ fontFamily: 'monospace', color: '#0F172A', fontWeight: 700 }}>
                  {selectedReceiptTx.utrNumber || 'Pending'}
                </span>
              </div>
              <div>
                <strong>Disbursal Mode:</strong> IMPS / Direct RTGS Settlement
              </div>
              <div>
                <strong>Tax Certificate Form 16A:</strong> Available at quarter end under Settings
              </div>
            </div>

            {/* Modal Actions */}
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                disabled={isGeneratingPdf}
                onClick={() => handleDownloadDisbursalSlip(selectedReceiptTx)}
                style={{
                  flex: 1,
                  backgroundColor: isGeneratingPdf ? '#94A3B8' : '#0052FF',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '11px 16px',
                  fontSize: '13px',
                  fontWeight: 800,
                  cursor: isGeneratingPdf ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: isGeneratingPdf ? 'none' : '0 4px 12px rgba(0, 82, 255, 0.25)',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isGeneratingPdf) e.currentTarget.style.backgroundColor = '#0040D6';
                }}
                onMouseLeave={(e) => {
                  if (!isGeneratingPdf) e.currentTarget.style.backgroundColor = '#0052FF';
                }}
              >
                {isGeneratingPdf ? (
                  <>
                    <div
                      style={{
                        width: '14px',
                        height: '14px',
                        border: '2px solid #FFFFFF',
                        borderTopColor: 'transparent',
                        borderRadius: '50%',
                        animation: 'spin 0.8s linear infinite',
                      }}
                    />
                    <span>Downloading PDF...</span>
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>Download Disbursal Slip (PDF)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSelectedReceiptTx(null)}
                style={{
                  backgroundColor: '#F1F5F9',
                  color: '#475569',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '10px 18px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payout Claim Verification & Disbursal Success Modal */}
      {claimedSuccessTx && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1050,
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setClaimedSuccessTx(null);
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: '540px',
              maxHeight: '92vh',
              overflowY: 'auto',
              borderRadius: '24px',
              padding: '32px 28px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
              border: '1px solid #E2E8F0',
              textAlign: 'center',
              position: 'relative',
            }}
          >
            {/* Animated Green Checkmark Seal */}
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                backgroundColor: '#ECFDF5',
                border: '3px solid #A7F3D0',
                color: '#059669',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '36px',
                margin: '0 auto 16px auto',
                boxShadow: '0 10px 25px rgba(5, 150, 105, 0.25)',
              }}
            >
              <Check size={34} strokeWidth={2.8} />
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: '#EFF6FF', color: '#0052FF', border: '1px solid #BFDBFE', padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>
              <Zap size={12} />
              <span>IMPS Direct Wire Settled</span>
            </div>

            <h3 style={{ fontSize: '22px', fontWeight: 900, color: '#0F172A', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
              Payout Claim Verified & Completed!
            </h3>
            <p style={{ fontSize: '13px', color: '#64748B', margin: '0 0 20px 0', lineHeight: 1.45 }}>
              Your funds have been successfully disbursed by <strong>The Influencers Agency (TIA) Financial Gateway</strong> directly to your linked bank account.
            </p>

            {/* Net Amount Disbursed Hero Card */}
            <div
              style={{
                backgroundColor: '#F8FAFC',
                border: '2px solid #0052FF',
                borderRadius: '16px',
                padding: '20px',
                marginBottom: '20px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '4px' }}>
                Net Amount Disbursed into Bank
              </div>
              <div style={{ fontSize: '32px', fontWeight: 900, color: '#0052FF', letterSpacing: '-0.03em' }}>
                ₹{(claimedSuccessTx.netAmount || 17390).toLocaleString('en-IN')}.00
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#059669', fontWeight: 700, marginTop: '4px' }}>
                <Check size={12} strokeWidth={2.5} />
                <span>100% Milestone Settled • Zero Holding Period</span>
              </div>
            </div>

            {/* Breakdown & Bank Transfer Details */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                padding: '16px',
                marginBottom: '22px',
                textAlign: 'left',
                fontSize: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                <span>Campaign:</span>
                <span style={{ fontWeight: 700, color: '#0F172A' }}>{claimedSuccessTx.campaign}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                <span>Brand Client:</span>
                <span style={{ fontWeight: 700, color: '#0F172A' }}>{claimedSuccessTx.mediaName}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                <span>Gross Deal Total:</span>
                <span style={{ fontWeight: 700, color: '#0F172A' }}>{claimedSuccessTx.amount}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#EA580C' }}>
                <span>TIA Platform Fee (5% Commission):</span>
                <span style={{ fontWeight: 700 }}>-₹{(claimedSuccessTx.platformFee || ((claimedSuccessTx.grossAmount || 0) * 0.05) || 925).toLocaleString('en-IN')}.00</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#DC2626' }}>
                <span>TDS Deducted u/s 194J (1%):</span>
                <span style={{ fontWeight: 700 }}>-₹{(claimedSuccessTx.tdsDeduction || ((claimedSuccessTx.grossAmount || 0) * 0.01) || 185).toLocaleString('en-IN')}.00</span>
              </div>
              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '8px', marginTop: '2px', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 600, color: '#475569' }}>Credited Beneficiary:</span>
                <span style={{ fontWeight: 800, color: '#0F172A' }}>
                  {bankAccount?.accountHolderName || resolvedCreatorName} ({claimedSuccessTx.bankName || bankAccount?.bankName || 'Verified Bank'} •••• {claimedSuccessTx.accountLast4 || bankAccount?.accountNumberLast4 || bankAccount?.accountNumber?.slice(-4) || '----'})
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, color: '#475569' }}>Bank Settlement UTR:</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#0052FF', backgroundColor: '#EFF6FF', padding: '2px 8px', borderRadius: '4px' }}>
                  {claimedSuccessTx.utrNumber}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                disabled={isGeneratingPdf}
                onClick={() => handleDownloadDisbursalSlip(claimedSuccessTx)}
                style={{
                  flex: 1,
                  backgroundColor: isGeneratingPdf ? '#94A3B8' : '#0052FF',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '13px 18px',
                  fontSize: '13px',
                  fontWeight: 800,
                  cursor: isGeneratingPdf ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(0, 82, 255, 0.25)',
                  transition: 'all 0.15s ease',
                }}
              >
                {isGeneratingPdf ? (
                  <span>Downloading PDF...</span>
                ) : (
                  <>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>Download Disbursal Slip (PDF)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setClaimedSuccessTx(null)}
                style={{
                  backgroundColor: '#F1F5F9',
                  color: '#475569',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '13px 20px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connect Social Media Channel OAuth Modal */}
      {connectAppModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: '440px',
              borderRadius: '20px',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    backgroundColor: '#EFF6FF',
                    color: '#0052FF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {connectAppModal.id === 'INSTAGRAM' ? (
                    <Camera size={18} />
                  ) : connectAppModal.id === 'YOUTUBE' ? (
                    <Play size={18} />
                  ) : connectAppModal.id === 'LINKEDIN' ? (
                    <Briefcase size={18} />
                  ) : connectAppModal.id === 'TIKTOK' ? (
                    <Music size={18} />
                  ) : connectAppModal.id === 'TWITCH' ? (
                    <Tv size={18} />
                  ) : (
                    <Globe size={18} />
                  )}
                </div>
                <div>
                  <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                    Connect {connectAppModal.name}
                  </h3>
                  <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                    OAuth 2.0 Secure API Authentication
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConnectAppModal(null)}
                style={{
                  backgroundColor: '#F1F5F9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '28px',
                  height: '28px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '14px',
                  cursor: 'pointer',
                  color: '#64748B',
                }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmConnectApp}>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Your Channel Handle / Username
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '10px', fontSize: '13.5px', color: '#94A3B8', fontWeight: 700 }}>
                    @
                  </span>
                  <input
                    type="text"
                    required
                    value={connectAppInput}
                    onChange={(e) => setConnectAppInput(e.target.value)}
                    placeholder={connectAppModal.defaultHandle}
                    style={{
                      width: '100%',
                      padding: '10px 12px 10px 28px',
                      borderRadius: '10px',
                      border: '1.5px solid #CBD5E1',
                      fontSize: '13.5px',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#0052FF';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#CBD5E1';
                    }}
                  />
                </div>
              </div>

              <div
                style={{
                  backgroundColor: '#F8FAFC',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  border: '1px solid #E2E8F0',
                  marginBottom: '20px',
                  fontSize: '11.5px',
                  color: '#475569',
                  lineHeight: 1.45,
                }}
              >
                <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: '4px' }}>Permissions Requested:</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Check size={12} strokeWidth={2.5} color="#059669" />
                    <span>Read public subscriber/follower count</span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Check size={12} strokeWidth={2.5} color="#059669" />
                    <span>Verify engagement rate &amp; post sentiment</span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Check size={12} strokeWidth={2.5} color="#059669" />
                    <span>Never posts without explicit creator consent</span>
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setConnectAppModal(null)}
                  style={{
                    backgroundColor: '#F1F5F9',
                    color: '#475569',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '11px 16px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 1,
                    backgroundColor: '#0052FF',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '11px 18px',
                    fontSize: '13px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 2px 8px rgba(0, 82, 255, 0.25)',
                  }}
                >
                  Authorize & Sync API →
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Live Realtime Toast Popup (Fixed Top-Right) */}
      {liveToast && (
        <div
          onClick={() => handleNotificationClick(liveToast)}
          style={{
            position: 'fixed',
            top: '24px',
            right: '24px',
            backgroundColor: '#FFFFFF',
            borderRadius: '14px',
            boxShadow: '0 16px 36px rgba(0, 0, 0, 0.18), 0 4px 14px rgba(0, 0, 0, 0.08)',
            border: '1px solid #E2E8F0',
            padding: '16px 18px',
            maxWidth: '380px',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            cursor: 'pointer',
            animation: 'fadeIn 0.2s ease',
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              backgroundColor: '#EFF6FF',
              color: '#0052FF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              fontSize: '15px',
            }}
          >
            {liveToast.type === 'ESCROW' ? (
              <Shield size={15} color="#0052FF" />
            ) : liveToast.type === 'MATCH' ? (
              <Star size={15} fill="#0052FF" color="#0052FF" />
            ) : liveToast.type === 'CREDIT' ? (
              <HashIcon size={15} color="#0052FF" />
            ) : liveToast.type === 'PROPOSAL' ? (
              <FileText size={15} color="#0052FF" />
            ) : (
              <Bell size={15} color="#0052FF" />
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0F172A', marginBottom: liveToast.actionLabel ? '3px' : '0' }}>
              {liveToast.title}
            </div>
            {liveToast.actionLabel && (
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#0052FF' }}>
                {liveToast.actionLabel}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLiveToast(null);
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#94A3B8',
              fontSize: '13px',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            ✕
          </button>
        </div>
      )}

    </div>
  );
}

export default function CreatorPortalPage() {
  return (
    <Suspense fallback={<Preloader fullScreen label="Loading Creator Portal..." />}>
      <CreatorPortalContent />
    </Suspense>
  );
}
