import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Briefcase,
  Camera,
  Check,
  ChevronRight,
  Globe,
  Info,
  Landmark,
  LogOut,
  Pencil,
  QrCode,
  ShieldCheck,
  User,
} from 'lucide-react';
import { CreatorSettingsProfile, CreatorSettingsRates, CreatorBankAccount } from './types';
import {
  HashIcon,
  InstagramIcon,
  LinkedInIcon,
  XIcon,
  YouTubeIcon,
} from './CreatorIcons';
import { sanitizeAvatarUrl } from '@/lib/auth/avatar';
import { generateQrMatrix } from '@/lib/qr';
import { InfoHint } from '@/components/ui/InfoHint';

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

interface CreatorSettingsTabProps {
  settingsActiveSubTab: 'profile' | 'rates' | 'payouts' | 'notifications' | 'security';
  setSettingsActiveSubTab: (s: 'profile' | 'rates' | 'payouts' | 'notifications' | 'security') => void;
  mobileSettingsSubPage: 'profile' | 'rates' | 'payouts' | 'notifications' | 'security' | null;
  setMobileSettingsSubPage: (s: 'profile' | 'rates' | 'payouts' | 'notifications' | 'security' | null) => void;
  settingsProfile: CreatorSettingsProfile;
  setSettingsProfile: React.Dispatch<React.SetStateAction<CreatorSettingsProfile>>;
  settingsRates: CreatorSettingsRates;
  setSettingsRates: React.Dispatch<React.SetStateAction<CreatorSettingsRates>>;
  settingsNotifications: {
    matchEngineAlerts: boolean;
    milestonePaymentAlerts: boolean;
    directBrandInquiries: boolean;
    weeklyPerformanceDigest: boolean;
    whatsappAlerts: boolean;
  };
  setSettingsNotifications: React.Dispatch<React.SetStateAction<{
    matchEngineAlerts: boolean;
    milestonePaymentAlerts: boolean;
    directBrandInquiries: boolean;
    weeklyPerformanceDigest: boolean;
    whatsappAlerts: boolean;
  }>>;
  settingsSavedSuccess: boolean;
  setSettingsSavedSuccess: (b: boolean) => void;
  bankAccount: CreatorBankAccount | null;
  setShowBankModal: (b: boolean) => void;
  onUpdateAvatar?: (newAvatarUrl: string) => void;
  currentUser: any;
  setCurrentUser: React.Dispatch<React.SetStateAction<any>>;
  customAvatarUrl: string;
  setLiveToast: (toast: any) => void;
  applyCredits?: number;
  onTopUpHashes?: () => void;
  onLogout?: () => void;
}

export function CreatorSettingsTab({
  settingsActiveSubTab,
  setSettingsActiveSubTab,
  mobileSettingsSubPage,
  setMobileSettingsSubPage,
  settingsProfile,
  setSettingsProfile,
  settingsRates,
  setSettingsRates,
  settingsNotifications,
  setSettingsNotifications,
  settingsSavedSuccess,
  setSettingsSavedSuccess,
  bankAccount,
  setShowBankModal,
  onUpdateAvatar,
  currentUser,
  setCurrentUser,
  customAvatarUrl,
  setLiveToast,
  applyCredits = 0,
  onTopUpHashes,
  onLogout,
}: CreatorSettingsTabProps) {
  const router = useRouter();
  const avatarFileInputRef = React.useRef<HTMLInputElement>(null);
  const [focusedRateKey, setFocusedRateKey] = React.useState<string | null>(null);
  const [isSavingSettings, setIsSavingSettings] = React.useState<boolean>(false);
  const [showCreatorPass, setShowCreatorPass] = React.useState<boolean>(false);
  const [passOrigin, setPassOrigin] = React.useState<string>('https://www.theinfluencers.agency');

  React.useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setPassOrigin(window.location.origin);
    }
  }, []);

  const rawPassHandle =
    currentUser?.creatorProfile?.username ||
    settingsProfile.handle ||
    currentUser?.email?.split('@')[0] ||
    settingsProfile.displayName ||
    'creator';
  const cleanPassSlug = String(rawPassHandle).replace(/^@/, '').trim() || 'creator';
  const creatorPassPath = `/creator/${encodeURIComponent(cleanPassSlug)}`;
  const creatorPassUrl = `${passOrigin}${creatorPassPath}`;
  const creatorPassQr = React.useMemo(() => {
    const matrix = generateQrMatrix(creatorPassUrl);
    const quiet = 2;
    const dim = matrix.length;
    const center = Math.floor(dim / 2);
    const clearRadius = Math.max(3, Math.floor(dim * 0.1));
    const parts: string[] = [];
    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        const inCenterLogo = Math.abs(r - center) <= clearRadius && Math.abs(c - center) <= clearRadius;
        if (matrix[r][c] && !inCenterLogo) {
          parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }
    return {
      viewBoxSize: dim + quiet * 2,
      pathData: parts.join(''),
    };
  }, [creatorPassUrl]);

  const compressAvatarDataUrl = (rawDataUrl: string): Promise<string> =>
    new Promise((resolve) => {
      if (typeof window === 'undefined' || rawDataUrl.startsWith('data:image/svg')) {
        resolve(rawDataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 512;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLiveToast?.({ title: 'Invalid File', description: 'Please select a valid image file (PNG or JPG).', type: 'error' });
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLiveToast?.({ title: 'File Too Large', description: 'Profile photo must be under 5 MB.', type: 'error' });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const preparedAvatar = await compressAvatarDataUrl(reader.result);
      onUpdateAvatar?.(preparedAvatar);
      setCurrentUser((prev: any) =>
        prev
          ? {
              ...prev,
              avatarUrl: preparedAvatar,
              imageUrl: preparedAvatar,
            }
          : prev
      );
      try {
        const res = await fetch('/api/creators/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ avatarUrl: preparedAvatar }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setLiveToast?.({
            title: 'Photo Save Failed',
            description: errData?.error || 'Could not save profile photo to database.',
            type: 'error',
          });
          return;
        }
        setLiveToast?.({
          title: 'Photo Updated',
          description: 'Your profile photo has been saved.',
          type: 'success',
        });
        router.refresh();
      } catch {
        setLiveToast?.({
          title: 'Photo Save Failed',
          description: 'Network error saving your profile photo.',
          type: 'error',
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const effectiveAvatarUrl = sanitizeAvatarUrl(customAvatarUrl) || '';

  const displayInitials = (settingsProfile.displayName || 'Creator')
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const creatorNicheOptions = [
    'Technology',
    'Fashion',
    'Beauty',
    'Food',
    'Fitness',
    'Lifestyle',
    'Travel',
    'Gaming',
    'Finance',
    'Health',
    'Music',
    'Sustainability',
  ];

  const handleSaveSettingsProfile = async () => {
    if (isSavingSettings) return;
    setIsSavingSettings(true);
    try {
      if (settingsProfile.contactPhone) {
        localStorage.setItem('tia_user_phone', settingsProfile.contactPhone);
      }
      const cleanHandle = settingsProfile.handle.replace(/^@/, '').trim();
      const res = await fetch('/api/creators/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: settingsProfile.displayName.trim(),
          username: cleanHandle || undefined,
          bio: settingsProfile.bio,
          phone: settingsProfile.contactPhone,
          country: settingsProfile.location,
          categories: settingsProfile.primaryNiches,
          languages: settingsProfile.languages,
          avatarUrl: effectiveAvatarUrl || undefined,
          startingPrice: settingsRates.minCollabBudget,
          deliverablePricing: settingsRates,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLiveToast?.({
          id: `toast-${Date.now()}`,
          type: 'SYSTEM',
          category: 'SYSTEM',
          title: 'Failed to Save Settings',
          message: data?.error || 'Could not update your profile. Please try again.',
          timeAgo: 'Just now',
          timestamp: Date.now(),
          read: false,
        });
        return;
      }

      const savedCreator = data?.creator;
      const savedUser = data?.user;
      if (savedCreator?.username) {
        setSettingsProfile((prev) => ({
          ...prev,
          displayName: savedCreator.displayName || prev.displayName,
          handle: `@${savedCreator.username}`,
        }));
      }

      setCurrentUser((prev: any) =>
        prev
          ? {
              ...prev,
              name: savedUser?.name || settingsProfile.displayName.trim() || prev.name,
              phone: savedUser?.phone ?? settingsProfile.contactPhone,
              country: savedUser?.country ?? prev.country,
              avatarUrl: savedUser?.avatarUrl ?? prev.avatarUrl,
              creatorProfile: {
                ...(prev.creatorProfile || {}),
                ...(savedCreator || {}),
                displayName: savedCreator?.displayName || settingsProfile.displayName.trim(),
                username: savedCreator?.username || cleanHandle || prev.creatorProfile?.username,
                bio: settingsProfile.bio,
                phone: settingsProfile.contactPhone,
                categories: settingsProfile.primaryNiches,
                languages: settingsProfile.languages,
              },
            }
          : prev
      );

      setSettingsSavedSuccess(true);
      router.refresh();
      setLiveToast?.({
        id: `toast-${Date.now()}`,
        type: 'SYSTEM',
        category: 'SYSTEM',
        title: 'Settings Saved Successfully',
        message: 'Your profile, niches, and rates have been updated.',
        timeAgo: 'Just now',
        timestamp: Date.now(),
        read: false,
      });
      setTimeout(() => setSettingsSavedSuccess(false), 3500);
    } catch {
      setLiveToast?.({
        id: `toast-${Date.now()}`,
        type: 'SYSTEM',
        category: 'SYSTEM',
        title: 'Network Error',
        message: 'Unable to save profile updates right now. Please try again.',
        timeAgo: 'Just now',
        timestamp: Date.now(),
        read: false,
      });
    } finally {
      setIsSavingSettings(false);
    }
  };

  const renderNicheSelector = (compact = false) => (
    <div>
      <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: compact ? '6px' : '8px' }}>
        {compact ? 'Content Niches (Used for Campaign Eligibility)' : 'Content Niches (Used for Per-Project Campaign Matching & Eligibility)'}
      </label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? '6px' : '8px' }}>
        {creatorNicheOptions.map((niche) => {
          const selected = (settingsProfile.primaryNiches || []).some(
            (n) => n.toLowerCase() === niche.toLowerCase()
          );
          return (
            <button
              key={niche}
              type="button"
              onClick={() => {
                const curr = settingsProfile.primaryNiches || [];
                const next = selected
                  ? curr.filter((n) => n.toLowerCase() !== niche.toLowerCase())
                  : [...curr, niche];
                setSettingsProfile({ ...settingsProfile, primaryNiches: next });
              }}
              style={{
                padding: compact ? '5px 11px' : '6px 13px',
                borderRadius: '9999px',
                fontSize: compact ? '11.5px' : '12px',
                fontWeight: 600,
                cursor: 'pointer',
                border: selected ? '1px solid #0052FF' : '1px solid #E2E8F0',
                backgroundColor: selected ? '#EFF6FF' : '#FFFFFF',
                color: selected ? '#0052FF' : '#475569',
                transition: 'all 0.15s ease',
              }}
            >
              {niche}
            </button>
          );
        })}
      </div>
    </div>
  );

  const deliverableRateItems = [
    {
      key: 'youtubeDedicated',
      platform: 'YouTube',
      title: 'Dedicated Review',
      iconBg: '#FEF2F2',
      icon: <YouTubeIcon size={18} />,
    },
    {
      key: 'youtubeIntegration',
      platform: 'YouTube',
      title: '60s Integration',
      iconBg: '#FEF2F2',
      icon: <YouTubeIcon size={18} />,
    },
    {
      key: 'instagramReel',
      platform: 'Instagram',
      title: 'Reel (60-90s)',
      iconBg: '#FDF2F8',
      icon: <InstagramIcon size={18} />,
    },
    {
      key: 'instagramStory',
      platform: 'Instagram',
      title: 'Story (3 Slides + Link)',
      iconBg: '#FDF2F8',
      icon: <InstagramIcon size={18} />,
    },
    {
      key: 'linkedinPost',
      platform: 'LinkedIn',
      title: 'Sponsored Post',
      iconBg: '#EFF6FF',
      icon: <LinkedInIcon size={18} />,
    },
    {
      key: 'twitterThread',
      platform: 'X / Twitter',
      title: 'Dedicated Thread',
      iconBg: '#F1F5F9',
      icon: <XIcon size={18} />,
    },
  ] as const;

  const formatInrDigits = (amount: number) => {
    const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
    return safe.toLocaleString('en-IN');
  };

  const renderRateCapsuleInput = ({
    fieldKey,
    ariaLabel,
    value,
    onChange,
    compact = false,
  }: {
    fieldKey: string;
    ariaLabel: string;
    value: number;
    onChange: (nextValue: number) => void;
    compact?: boolean;
  }) => {
    const isFocused = focusedRateKey === fieldKey;
    const numericVal = Number.isFinite(value) ? Math.max(0, value) : 0;

    return (
      <div
        className={`tia-rate-capsule ${isFocused ? 'is-focused' : ''}`}
        style={{
          width: compact ? '114px' : '132px',
          flexShrink: 0,
        }}
      >
        <span className="tia-rate-currency-chip" aria-hidden="true">
          ₹
        </span>

        <input
          type="text"
          inputMode="numeric"
          aria-label={ariaLabel}
          value={isFocused ? (numericVal === 0 ? '' : String(numericVal)) : formatInrDigits(numericVal)}
          placeholder="0"
          onFocus={() => setFocusedRateKey(fieldKey)}
          onBlur={() => setFocusedRateKey((prev) => (prev === fieldKey ? null : prev))}
          onChange={(e) => {
            const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
            onChange(digitsOnly ? Number(digitsOnly) : 0);
          }}
          className="tia-rate-number-input"
          style={{
            fontSize: compact ? '13.5px' : '14px',
          }}
        />

        <span className="tia-rate-focus-bar" aria-hidden="true" />
      </div>
    );
  };

  const renderCommercialRatesSection = (compact = false) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '14px' : '18px' }}>
      {/* Payout & Tax Disclosure */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '10px',
          padding: compact ? '11px 12px' : '12px 14px',
          backgroundColor: '#F8FAFF',
          border: '1px solid #DBEAFE',
          borderRadius: '12px',
        }}
      >
        <Info size={16} color="#0052FF" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div>
          {!compact && (
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#1E3A8A', marginBottom: '2px' }}>
              TIA Fee &amp; Milestone Payout Transparency
            </div>
          )}
          <div style={{ fontSize: compact ? '11.5px' : '12px', color: '#1E3A8A', lineHeight: 1.45 }}>
            Payouts are disbursed directly into your verified bank upon deliverable approval, after{' '}
            <strong>5% TIA fee</strong> and <strong>1% TDS</strong> (Sec 194J).
          </div>
        </div>
      </div>

      {/* Minimum Campaign Budget Highlight Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: compact ? '12px 12px' : '14px 16px',
          backgroundColor: '#F8FAFC',
          border: focusedRateKey === 'minCollabBudget' ? '1px solid #BFDBFE' : '1px solid #E2E8F0',
          borderRadius: '14px',
          transition: 'border-color 0.2s ease, background-color 0.2s ease',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: compact ? '13px' : '13.5px', fontWeight: 700, color: '#0F172A', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span>Minimum Campaign Budget</span>
            <InfoHint
              title="Minimum Budget Preference"
              description="Sets your commercial floor so Marketplace ranking prioritizes campaigns aligned with your rate card."
              size={13}
            />
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
            Briefs below this amount are auto-filtered
          </div>
        </div>
        {renderRateCapsuleInput({
          fieldKey: 'minCollabBudget',
          ariaLabel: 'Minimum Campaign Budget in INR',
          value: settingsRates.minCollabBudget,
          onChange: (nextVal) => setSettingsRates({ ...settingsRates, minCollabBudget: nextVal }),
          compact,
        })}
      </div>

      {/* Deliverable Rate List */}
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 2px',
            marginBottom: '8px',
          }}
        >
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#64748B',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
            }}
          >
            Standard Deliverable Rates
          </span>
          <span style={{ fontSize: '11px', fontWeight: 600, color: '#94A3B8' }}>
            INR / deliverable
          </span>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '14px',
            border: '1px solid #E2E8F0',
            overflow: 'hidden',
          }}
        >
          {deliverableRateItems.map((item, idx) => {
            const rawRate = Number((settingsRates as any)[item.key]) || 0;
            const netPayout = Math.round(rawRate * 0.94);
            const isRowActive = focusedRateKey === item.key;

            return (
              <div
                key={item.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: compact ? '11px 12px' : '12px 16px',
                  backgroundColor: isRowActive ? '#F8FAFF' : '#FFFFFF',
                  borderBottom:
                    idx < deliverableRateItems.length - 1 ? '1px solid #F1F5F9' : 'none',
                  transition: 'background-color 0.22s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '10px',
                      backgroundColor: item.iconBg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      transform: isRowActive ? 'scale(1.06)' : 'scale(1)',
                      transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {item.icon}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: compact ? '13px' : '13.5px',
                        fontWeight: 600,
                        color: '#0F172A',
                        lineHeight: 1.25,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.title}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '1px', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                      <span>{item.platform}</span>
                      {isRowActive && (
                        <span className="tia-net-payout-badge">
                          · Net ₹{formatInrDigits(netPayout)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {renderRateCapsuleInput({
                  fieldKey: item.key,
                  ariaLabel: `${item.platform} ${item.title} rate in INR`,
                  value: rawRate,
                  onChange: (nextVal) =>
                    setSettingsRates({ ...settingsRates, [item.key]: nextVal }),
                  compact,
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <style>{`
        .tia-rate-capsule {
          position: relative;
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 5px 10px 5px 5px;
          border-radius: 12px;
          background: #F1F5FF;
          border: none;
          outline: none;
          overflow: hidden;
          transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
                      box-shadow 0.24s ease,
                      background 0.22s ease;
        }
        .tia-rate-capsule:hover {
          background: #E8F0FE;
        }
        .tia-rate-capsule.is-focused {
          background: #FFFFFF;
          transform: translateY(-1px) scale(1.02);
          box-shadow: 0 8px 20px rgba(0, 82, 255, 0.1);
        }
        .tia-rate-currency-chip {
          width: 24px;
          height: 24px;
          border-radius: 8px;
          background-color: #FFFFFF;
          color: #0052FF;
          font-size: 12px;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          transition: background-color 0.22s ease, color 0.22s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .tia-rate-capsule.is-focused .tia-rate-currency-chip {
          background-color: #0052FF;
          color: #FFFFFF;
          transform: scale(1.06);
        }
        .tia-rate-number-input {
          width: 100%;
          min-width: 0;
          border: none !important;
          background: transparent;
          color: #0F172A;
          font-weight: 700;
          text-align: right;
          font-variant-numeric: tabular-nums;
          letter-spacing: -0.02em;
          outline: none !important;
          box-shadow: none !important;
          padding: 2px 0;
        }
        .tia-rate-number-input:focus,
        .tia-rate-number-input:focus-visible {
          outline: none !important;
          border: none !important;
          box-shadow: none !important;
        }
        .tia-rate-focus-bar {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 2.5px;
          background: linear-gradient(90deg, #0052FF 0%, #38BDF8 100%);
          transform: scaleX(0);
          transform-origin: center;
          transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
          pointer-events: none;
        }
        .tia-rate-capsule.is-focused .tia-rate-focus-bar {
          transform: scaleX(1);
        }
        .tia-net-payout-badge {
          color: #0052FF;
          font-weight: 600;
          animation: tiaNetSlideIn 0.22s cubic-bezier(0.22, 1, 0.36, 1);
        }
        @keyframes tiaNetSlideIn {
          from { opacity: 0; transform: translateY(3px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <input
        ref={avatarFileInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarFileChange}
        style={{ display: 'none' }}
      />

          <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}>
            {/* ------------------------------------------------------------------ */}
            {/* 1. MOBILE VIEW (DEDICATED SUB-PAGE DRILLDOWN NAVIGATION)           */}
            {/* ------------------------------------------------------------------ */}
            <div className="settings-mobile-only">
              {mobileSettingsSubPage === null ? (
                /* MOBILE CLEAN CENTERED PROFILE & SETTINGS HUB */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', paddingBottom: '12px' }}>
                  {/* Centered Identity Header (cardless on canvas) */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: '6px' }}>
                    <div
                      onClick={() => avatarFileInputRef.current?.click()}
                      style={{
                        position: 'relative',
                        width: '78px',
                        height: '78px',
                        borderRadius: '50%',
                        background: effectiveAvatarUrl ? 'transparent' : '#0052FF',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '23px',
                        fontWeight: 700,
                        letterSpacing: '-0.02em',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {effectiveAvatarUrl ? (
                          <img
                            src={effectiveAvatarUrl}
                            alt={settingsProfile.displayName}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <span>{displayInitials || 'CR'}</span>
                        )}
                      </div>
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          bottom: '-1px',
                          right: '-1px',
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E2E8F0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#0052FF',
                          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.1)',
                        }}
                      >
                        <Pencil size={11} strokeWidth={2.4} />
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '12px' }}>
                      <span style={{ fontSize: '18.5px', fontWeight: 700, color: '#0F172A', letterSpacing: '-0.02em' }}>
                        {settingsProfile.displayName}
                      </span>
                      <span
                        title="Verified Creator Account"
                        style={{
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          backgroundColor: '#0052FF',
                          color: '#FFFFFF',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={10} strokeWidth={3} />
                      </span>
                    </div>

                    <div style={{ fontSize: '12.5px', color: '#64748B', fontWeight: 500, marginTop: '3px' }}>
                      {currentUser?.email || settingsProfile.handle}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowCreatorPass((prev) => !prev)}
                      aria-expanded={showCreatorPass}
                      style={{
                        marginTop: '9px',
                        padding: '5px 10px',
                        borderRadius: '999px',
                        border: 'none',
                        backgroundColor: showCreatorPass ? 'rgba(0, 82, 255, 0.08)' : 'transparent',
                        color: '#0052FF',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                        transition: 'background-color 0.2s ease, transform 0.16s ease',
                      }}
                    >
                      <QrCode size={15} strokeWidth={2.2} color="#0052FF" />
                      <span>{showCreatorPass ? 'Hide QR code' : 'Share creator profile'}</span>
                    </button>

                    {/* Smooth Slide-Down QR Code Reveal (pushes menu sections cleanly down) */}
                    <div
                      aria-hidden={!showCreatorPass}
                      style={{
                        width: '100%',
                        height: showCreatorPass ? '248px' : '0px',
                        opacity: showCreatorPass ? 1 : 0,
                        overflow: 'hidden',
                        pointerEvents: showCreatorPass ? 'auto' : 'none',
                        willChange: 'height, opacity',
                        transition:
                          'height 0.48s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.36s cubic-bezier(0.32, 0.72, 0, 1)',
                      }}
                    >
                      <div
                        style={{
                          padding: '18px 0 22px 0',
                          display: 'flex',
                          justifyContent: 'center',
                          transform: showCreatorPass ? 'translateY(0) scale(1)' : 'translateY(-16px) scale(0.92)',
                          transformOrigin: 'top center',
                          willChange: 'transform',
                          transition: 'transform 0.48s cubic-bezier(0.32, 0.72, 0, 1)',
                        }}
                      >
                        <div
                          style={{
                            position: 'relative',
                            padding: '13px',
                            borderRadius: '24px',
                            background:
                              'linear-gradient(145deg, rgba(255, 255, 255, 0.36) 0%, rgba(255, 255, 255, 0.12) 55%, rgba(219, 234, 254, 0.24) 100%)',
                            backdropFilter: 'blur(24px) saturate(190%)',
                            WebkitBackdropFilter: 'blur(24px) saturate(190%)',
                            border: '1.5px solid rgba(255, 255, 255, 0.72)',
                            boxShadow:
                              '0 18px 40px rgba(0, 82, 255, 0.14), inset 0 2px 3px rgba(255, 255, 255, 0.85), inset 0 -2px 8px rgba(0, 82, 255, 0.08)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                          }}
                        >
                          {/* Subtle Diagonal Glass Specular Reflection */}
                          <span
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              inset: 0,
                              background:
                                'linear-gradient(135deg, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0) 46%)',
                              pointerEvents: 'none',
                            }}
                          />

                          <svg
                            width="178"
                            height="178"
                            viewBox={`0 0 ${creatorPassQr.viewBoxSize} ${creatorPassQr.viewBoxSize}`}
                            role="img"
                            aria-label={`QR code for ${settingsProfile.displayName} creator profile`}
                            style={{
                              display: 'block',
                              position: 'relative',
                              zIndex: 1,
                            }}
                          >
                            <defs>
                              <linearGradient id="tiaPassQrGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#0052FF" />
                                <stop offset="100%" stopColor="#1D4ED8" />
                              </linearGradient>
                            </defs>
                            <path
                              d={creatorPassQr.pathData}
                              fill="url(#tiaPassQrGrad)"
                              shapeRendering="crispEdges"
                            />
                          </svg>

                          {/* Centered Square Brand Logo */}
                          <div
                            style={{
                              position: 'absolute',
                              top: '50%',
                              left: '50%',
                              transform: 'translate(-50%, -50%)',
                              zIndex: 2,
                              width: '38px',
                              height: '38px',
                              borderRadius: '8px',
                              background:
                                'linear-gradient(145deg, rgba(255, 255, 255, 0.85) 0%, rgba(239, 246, 255, 0.72) 100%)',
                              backdropFilter: 'blur(12px)',
                              WebkitBackdropFilter: 'blur(12px)',
                              border: '1px solid rgba(255, 255, 255, 0.9)',
                              boxShadow:
                                '0 6px 14px rgba(0, 82, 255, 0.16), inset 0 1px 1px rgba(255, 255, 255, 0.95)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <HashIcon size={21} color="#0052FF" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Grouped Section 1: General */}
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '20px',
                      border: '1px solid rgba(241, 245, 249, 0.95)',
                      boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 700,
                        color: '#0F172A',
                        padding: '15px 18px 8px 18px',
                      }}
                    >
                      General
                    </div>

                    {[
                      { id: 'profile', label: 'Profile & Bio', icon: <User size={17} strokeWidth={1.9} /> },
                      { id: 'rates', label: 'Commercial Rates', icon: <Briefcase size={17} strokeWidth={1.9} /> },
                      { id: 'payouts', label: 'Payout & Taxes', icon: <Landmark size={17} strokeWidth={1.9} /> },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setMobileSettingsSubPage(item.id as any);
                          setSettingsActiveSubTab(item.id as any);
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '13px 18px',
                          backgroundColor: 'transparent',
                          border: 'none',
                          borderBottom: '1px solid #F1F5F9',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '13px', color: '#0F172A' }}>
                          <span style={{ color: '#0F172A', display: 'inline-flex', alignItems: 'center' }}>{item.icon}</span>
                          <span style={{ fontSize: '14px', fontWeight: 500 }}>{item.label}</span>
                        </div>
                        <ChevronRight size={16} color="#94A3B8" strokeWidth={2} />
                      </button>
                    ))}

                    <Link
                      href={creatorPassPath}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '13px 18px',
                        color: '#0F172A',
                        textDecoration: 'none',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '13px' }}>
                        <span style={{ color: '#0F172A', display: 'inline-flex', alignItems: 'center' }}>
                          <Globe size={17} strokeWidth={1.9} />
                        </span>
                        <span style={{ fontSize: '14px', fontWeight: 500 }}>Public Profile</span>
                      </div>
                      <ChevronRight size={16} color="#94A3B8" strokeWidth={2} />
                    </Link>
                  </div>

                  {/* Grouped Section 2: Preferences & Credits */}
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '20px',
                      border: '1px solid rgba(241, 245, 249, 0.95)',
                      boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 700,
                        color: '#0F172A',
                        padding: '15px 18px 8px 18px',
                      }}
                    >
                      Account
                    </div>

                    {[
                      { id: 'notifications', label: 'Notifications', icon: <Bell size={17} strokeWidth={1.9} /> },
                      { id: 'security', label: 'Security', icon: <ShieldCheck size={17} strokeWidth={1.9} /> },
                    ].map((item, idx, arr) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setMobileSettingsSubPage(item.id as any);
                          setSettingsActiveSubTab(item.id as any);
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '13px 18px',
                          backgroundColor: 'transparent',
                          border: 'none',
                          borderBottom: idx === arr.length - 1 && !onTopUpHashes ? 'none' : '1px solid #F1F5F9',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '13px', color: '#0F172A' }}>
                          <span style={{ color: '#0F172A', display: 'inline-flex', alignItems: 'center' }}>{item.icon}</span>
                          <span style={{ fontSize: '14px', fontWeight: 500 }}>{item.label}</span>
                        </div>
                        <ChevronRight size={16} color="#94A3B8" strokeWidth={2} />
                      </button>
                    ))}

                    {onTopUpHashes && (
                      <button
                        type="button"
                        onClick={onTopUpHashes}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '13px 18px',
                          backgroundColor: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '13px', color: '#0F172A' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center' }}>
                            <HashIcon size={16} color="#0052FF" />
                          </span>
                          <span style={{ fontSize: '14px', fontWeight: 500 }}>Hash Credits</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '12px', fontWeight: 700, color: applyCredits === 0 ? '#DC2626' : '#0052FF' }}>
                            {applyCredits} {applyCredits === 1 ? 'Hash' : 'Hashes'}
                          </span>
                          <ChevronRight size={16} color="#94A3B8" strokeWidth={2} />
                        </div>
                      </button>
                    )}
                  </div>

                  {/* Clean Log Out Card */}
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        padding: '14px 18px',
                        backgroundColor: '#FFFFFF',
                        border: '1px solid rgba(241, 245, 249, 0.95)',
                        borderRadius: '20px',
                        fontSize: '14px',
                        fontWeight: 600,
                        color: '#DC2626',
                        cursor: 'pointer',
                        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                      }}
                    >
                      <LogOut size={16} strokeWidth={2.1} />
                      <span>Log Out</span>
                    </button>
                  )}
                </div>
              ) : (
                /* DEDICATED MOBILE SUB-PAGE WITH BACK BUTTON ABOVE CARD */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <button
                      type="button"
                      onClick={() => setMobileSettingsSubPage(null)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 14px',
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8F0',
                        borderRadius: '999px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        color: '#0F172A',
                        cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                      }}
                    >
                      <span>← Back</span>
                    </button>
                  </div>

                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '16px',
                      border: '1px solid #E2E8F0',
                      padding: '18px 18px',
                      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '18px',
                    }}
                  >
                    {/* Top Sub-Page Title Header */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        paddingBottom: '14px',
                        borderBottom: '1px solid #F1F5F9',
                      }}
                    >
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        {getSettingsSvgIcon(mobileSettingsSubPage, 18, '#0052FF')}
                        <span>
                          {mobileSettingsSubPage === 'profile' && 'Profile & Bio'}
                          {mobileSettingsSubPage === 'rates' && 'Commercial Rates'}
                          {mobileSettingsSubPage === 'payouts' && 'Payout & Taxes'}
                          {mobileSettingsSubPage === 'notifications' && 'Notifications'}
                          {mobileSettingsSubPage === 'security' && 'Security'}
                        </span>
                      </h3>
                    </div>

                  {/* Form Component for Active Mobile SubPage */}
                  {mobileSettingsSubPage === 'profile' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', paddingBottom: '14px', borderBottom: '1px solid #F8FAFC' }}>
                        <div
                          style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '14px',
                            backgroundColor: effectiveAvatarUrl ? 'transparent' : '#0052FF',
                            overflow: 'hidden',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            color: '#FFFFFF',
                            fontWeight: 800,
                            fontSize: '18px',
                          }}
                        >
                          {effectiveAvatarUrl ? (
                            <img
                              src={effectiveAvatarUrl}
                              alt="Creator Avatar"
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            <span>
                              {settingsProfile.displayName
                                ? settingsProfile.displayName.split(' ').map((w: string) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()
                                : 'CR'}
                            </span>
                          )}
                        </div>
                        <div>
                          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>Creator Profile Photo</div>
                          <div style={{ fontSize: '11px', color: '#64748B' }}>PNG or JPG up to 5 MB</div>
                          <button
                            type="button"
                            onClick={() => avatarFileInputRef.current?.click()}
                            style={{
                              marginTop: '5px',
                              padding: '5px 12px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              backgroundColor: '#EFF6FF',
                              border: '1px solid #BFDBFE',
                              borderRadius: '6px',
                              color: '#0052FF',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <Camera size={13} />
                            <span>Upload Photo</span>
                          </button>
                        </div>
                      </div>

                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                          Display Name
                        </label>
                        <input
                          type="text"
                          value={settingsProfile.displayName}
                          onChange={(e) => setSettingsProfile({ ...settingsProfile, displayName: e.target.value })}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', color: '#0F172A', outline: 'none', boxSizing: 'border-box' }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'inline-flex', alignItems: 'center', gap: '5px', marginBottom: '5px' }}>
                          <span>Creator Handle / Username</span>
                          <InfoHint
                            title="Shareable Profile Handle"
                            description="Powers your unique public profile link (/creator/yourhandle) and QR Creator Pass. Changing it updates your shareable link immediately."
                            size={12}
                          />
                        </label>
                        <input
                          type="text"
                          value={settingsProfile.handle}
                          onChange={(e) => setSettingsProfile({ ...settingsProfile, handle: e.target.value })}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', color: '#0F172A', outline: 'none', boxSizing: 'border-box' }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                          Profile Tagline / Subtitle
                        </label>
                        <input
                          type="text"
                          value={settingsProfile.tagline}
                          onChange={(e) => setSettingsProfile({ ...settingsProfile, tagline: e.target.value })}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', color: '#0F172A', outline: 'none', boxSizing: 'border-box' }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                          About / Bio
                        </label>
                        <textarea
                          rows={3}
                          value={settingsProfile.bio}
                          onChange={(e) => setSettingsProfile({ ...settingsProfile, bio: e.target.value })}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', color: '#0F172A', outline: 'none', resize: 'vertical', boxSizing: 'border-box' }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                          Location
                        </label>
                        <input
                          type="text"
                          value={settingsProfile.location}
                          onChange={(e) => setSettingsProfile({ ...settingsProfile, location: e.target.value })}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', color: '#0F172A', outline: 'none', boxSizing: 'border-box' }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                          Content Languages
                        </label>
                        <input
                          type="text"
                          value={settingsProfile.languages}
                          onChange={(e) => setSettingsProfile({ ...settingsProfile, languages: e.target.value })}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', color: '#0F172A', outline: 'none', boxSizing: 'border-box' }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                          Collab Contact Email
                        </label>
                        <input
                          type="email"
                          value={settingsProfile.contactEmail}
                          onChange={(e) => setSettingsProfile({ ...settingsProfile, contactEmail: e.target.value })}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', color: '#0F172A', outline: 'none', boxSizing: 'border-box' }}
                        />
                      </div>

                      {renderNicheSelector(true)}
                    </div>
                  )}

                  {mobileSettingsSubPage === 'rates' && renderCommercialRatesSection(true)}

                  {mobileSettingsSubPage === 'payouts' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      {bankAccount && bankAccount.verified ? (
                        <div style={{ padding: '14px', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>
                              {bankAccount.bankName}
                            </span>
                            <span
                              style={{
                                fontSize: '10.5px',
                                fontWeight: 800,
                                color: bankAccount.verified ? '#059669' : '#D97706',
                                backgroundColor: bankAccount.verified ? '#ECFDF5' : '#FEF3C7',
                                padding: '2px 7px',
                                borderRadius: '6px',
                              }}
                            >
                              {bankAccount.verified ? '● Razorpay Verified' : '● Verification Pending'}
                            </span>
                          </div>
                          {bankAccount.branchName && (
                            <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px', fontWeight: 600 }}>
                              {bankAccount.branchName}{bankAccount.branchCity ? `, ${bankAccount.branchCity}` : ''}
                            </div>
                          )}
                          <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '4px' }}>
                            A/C: {bankAccount.accountNumberMasked || `••••••••${bankAccount.accountNumberLast4 || bankAccount.accountNumber?.slice(-4) || '****'}`} • IFSC: {bankAccount.ifscCode}
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                            Beneficiary: {bankAccount.accountHolderName}
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowBankModal(true)}
                            style={{
                              marginTop: '10px',
                              width: '100%',
                              padding: '8px 12px',
                              backgroundColor: '#FFFFFF',
                              border: '1px solid #CBD5E1',
                              borderRadius: '8px',
                              fontSize: '12px',
                              fontWeight: 700,
                              color: '#0052FF',
                              cursor: 'pointer',
                            }}
                          >
                            {bankAccount.verified ? 'Manage Bank Account' : 'Complete Razorpay Verification'}
                          </button>
                        </div>
                      ) : (
                        <div style={{ padding: '18px 14px', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px dashed #CBD5E1', textAlign: 'center' }}>
                          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>No Bank Account Linked</div>
                          <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '4px', lineHeight: 1.45 }}>
                            Link and verify your Indian bank account via Razorpay to enable direct IMPS/NEFT payouts.
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowBankModal(true)}
                            style={{
                              marginTop: '12px',
                              width: '100%',
                              padding: '9px 14px',
                              backgroundColor: '#0052FF',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: '8px',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Link Bank Account via Razorpay
                          </button>
                        </div>
                      )}

                      <div style={{ padding: '14px', backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>PAN Number (TDS Compliance)</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '13.5px', fontWeight: 800, color: bankAccount?.panNumber ? '#0F172A' : '#94A3B8' }}>
                            {bankAccount?.panNumber || 'Not Submitted'}
                          </span>
                          <span style={{ fontSize: '10px', fontWeight: 800, color: '#059669', backgroundColor: '#ECFDF5', padding: '1px 6px', borderRadius: '4px' }}>
                            1% TDS (Sec 194J)
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {mobileSettingsSubPage === 'notifications' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {[
                        { key: 'matchEngineAlerts', title: 'Campaign Match Alerts', desc: 'Instant alert when new briefs match over 80%', checked: settingsNotifications.matchEngineAlerts },
                        { key: 'milestonePaymentAlerts', title: 'Payment Secured Alerts', desc: 'Alerts when client deposits 100% upfront milestone', checked: settingsNotifications.milestonePaymentAlerts },
                        { key: 'directBrandInquiries', title: 'Direct Brand Inquiries', desc: 'Allow verified marketers to send direct collab proposals', checked: settingsNotifications.directBrandInquiries },
                        { key: 'whatsappAlerts', title: 'WhatsApp & SMS Alerts', desc: 'Urgent alerts for deliverable approvals and payouts', checked: settingsNotifications.whatsappAlerts },
                        { key: 'weeklyPerformanceDigest', title: 'Weekly Digest', desc: 'Weekly report on profile views and match ranking', checked: settingsNotifications.weeklyPerformanceDigest },
                      ].map((notif) => (
                        <div key={notif.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #F1F5F9', gap: '12px' }}>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A' }}>{notif.title}</div>
                            <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>{notif.desc}</div>
                          </div>
                          <input
                            type="checkbox"
                            checked={notif.checked}
                            onChange={(e) => setSettingsNotifications({ ...settingsNotifications, [notif.key]: e.target.checked })}
                            style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#0052FF', flexShrink: 0 }}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {mobileSettingsSubPage === 'security' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <div style={{ padding: '14px', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A' }}>Two-Factor Auth (2FA)</div>
                          <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>Authenticator App (TOTP) is active</div>
                        </div>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: '#059669', backgroundColor: '#ECFDF5', padding: '2px 8px', borderRadius: '6px' }}>
                          ● Active
                        </span>
                      </div>

                      <div style={{ padding: '14px', backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A' }}>Account Password</div>
                          <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>Updated 2 weeks ago</div>
                        </div>
                        <button
                          type="button"
                          style={{ padding: '5px 10px', fontSize: '11px', fontWeight: 700, backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', color: '#334155', cursor: 'pointer' }}
                        >
                          Change
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Bottom Navigation Buttons on Mobile */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px', paddingTop: '14px', borderTop: '1px solid #F1F5F9' }}>
                    <button
                      type="button"
                      disabled={isSavingSettings}
                      onClick={() => {
                        void handleSaveSettingsProfile();
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        width: '100%',
                        padding: '10px 16px',
                        backgroundColor: settingsSavedSuccess ? '#059669' : '#0052FF',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: 700,
                        cursor: isSavingSettings ? 'not-allowed' : 'pointer',
                        opacity: isSavingSettings ? 0.75 : 1,
                      }}
                    >
                      {settingsSavedSuccess ? (
                        <>
                          <Check size={14} strokeWidth={2.5} />
                          <span>Changes Saved</span>
                        </>
                      ) : isSavingSettings ? (
                        'Saving...'
                      ) : (
                        'Save Changes'
                      )}
                    </button>
                  </div>
                  </div>
                </div>
              )}
            </div>

            {/* ------------------------------------------------------------------ */}
            {/* 2. DESKTOP & TABLET VIEW (STANDARD UNDERLINE TAB STRIP)             */}
            {/* ------------------------------------------------------------------ */}
            <div
              className="settings-desktop-only"
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '16px',
                border: '1px solid #E2E8F0',
                padding: '20px 24px',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
              }}
            >
              {/* Desktop Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: '16px',
                  borderBottom: '1px solid #F1F5F9',
                  marginBottom: '18px',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <div>
                  <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                    Settings & Preferences
                  </h2>
                  <p style={{ fontSize: '12.5px', color: '#64748B', margin: '2px 0 0 0' }}>
                    Configure your public creator profile, commercial rate card, bank payout details, and security.
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Link
                    href={creatorPassPath}
                    target="_blank"
                    style={{
                      padding: '7px 14px',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#334155',
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    Public Profile ↗
                  </Link>

                  <button
                    type="button"
                    disabled={isSavingSettings}
                    onClick={() => {
                      void handleSaveSettingsProfile();
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 16px',
                      backgroundColor: settingsSavedSuccess ? '#059669' : '#0052FF',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: isSavingSettings ? 'not-allowed' : 'pointer',
                      opacity: isSavingSettings ? 0.75 : 1,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {settingsSavedSuccess ? (
                      <>
                        <Check size={13} strokeWidth={2.5} />
                        <span>Saved!</span>
                      </>
                    ) : isSavingSettings ? (
                      'Saving...'
                    ) : (
                      'Save Changes'
                    )}
                  </button>
                </div>
              </div>

              {/* 2-Column Settings Layout: Left Navigation + Right Content */}
              <div style={{ display: 'flex', gap: '32px', alignItems: 'flex-start' }}>
                {/* Left Vertical Sub-Navigation Sidebar */}
                <div
                  style={{
                    width: '230px',
                    flexShrink: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    paddingRight: '16px',
                    borderRight: '1px solid #F1F5F9',
                  }}
                >
                  {[
                    { id: 'profile', label: 'Profile & Bio' },
                    { id: 'rates', label: 'Commercial Rates' },
                    { id: 'payouts', label: 'Payout & Taxes' },
                    { id: 'notifications', label: 'Notifications' },
                    { id: 'security', label: 'Security' },
                  ].map((subTab) => {
                    const isActive = settingsActiveSubTab === subTab.id;
                    return (
                      <button
                        key={subTab.id}
                        type="button"
                        onClick={() => setSettingsActiveSubTab(subTab.id as any)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '11px 14px',
                          fontSize: '13.5px',
                          fontWeight: isActive ? 700 : 600,
                          color: isActive ? '#0052FF' : '#475569',
                          backgroundColor: isActive ? '#EFF6FF' : 'transparent',
                          border: 'none',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          textAlign: 'left',
                          width: '100%',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '20px', flexShrink: 0 }}>
                          {getSettingsSvgIcon(subTab.id, 17, isActive ? '#0052FF' : '#64748B')}
                        </div>
                        <span>{subTab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Right Form / Sub-Tab Content Area */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  {/* SUB-TAB 1: PROFILE & BIO */}
                  {settingsActiveSubTab === 'profile' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  {/* Avatar + Basic Row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', paddingBottom: '18px', borderBottom: '1px solid #F8FAFC' }}>
                    <div
                      style={{
                        width: '60px',
                        height: '60px',
                        borderRadius: '16px',
                        backgroundColor: effectiveAvatarUrl ? 'transparent' : '#0052FF',
                        overflow: 'hidden',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {effectiveAvatarUrl ? (
                        <img
                          src={effectiveAvatarUrl}
                          alt="Creator Avatar"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div
                          style={{
                            color: '#FFFFFF',
                            fontSize: '20px',
                            fontWeight: 800,
                            letterSpacing: '-0.02em',
                          }}
                        >
                          {(currentUser?.name || settingsProfile.displayName || 'Creator')
                            .split(' ')
                            .map((w: string) => w[0])
                            .filter(Boolean)
                            .slice(0, 2)
                            .join('')
                            .toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A' }}>Creator Profile Photo</div>
                      <div style={{ fontSize: '12px', color: '#64748B' }}>PNG or JPG up to 5 MB</div>
                      <button
                        type="button"
                        onClick={() => avatarFileInputRef.current?.click()}
                        style={{
                          marginTop: '6px',
                          padding: '5px 14px',
                          fontSize: '12px',
                          fontWeight: 700,
                          backgroundColor: '#EFF6FF',
                          border: '1px solid #BFDBFE',
                          borderRadius: '8px',
                          color: '#0052FF',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <Camera size={13} />
                        <span>Upload Photo</span>
                      </button>
                    </div>
                  </div>

                  {/* 2-Column Grid: Name & Handle */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={settingsProfile.displayName}
                        onChange={(e) => setSettingsProfile({ ...settingsProfile, displayName: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          fontSize: '13px',
                          color: '#0F172A',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'inline-flex', alignItems: 'center', gap: '5px', marginBottom: '5px' }}>
                        <span>Creator Handle / Username</span>
                        <InfoHint
                          title="Shareable Profile Handle"
                          description="Powers your unique public profile link (/creator/yourhandle) and QR Creator Pass. Changing it updates your shareable link immediately."
                          size={12}
                        />
                      </label>
                      <input
                        type="text"
                        value={settingsProfile.handle}
                        onChange={(e) => setSettingsProfile({ ...settingsProfile, handle: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          fontSize: '13px',
                          color: '#0F172A',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>

                  {/* Tagline */}
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                      Profile Tagline / Subtitle
                    </label>
                    <input
                      type="text"
                      value={settingsProfile.tagline}
                      onChange={(e) => setSettingsProfile({ ...settingsProfile, tagline: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '13px',
                        color: '#0F172A',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {/* Bio */}
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                      About / Bio
                    </label>
                    <textarea
                      rows={3}
                      value={settingsProfile.bio}
                      onChange={(e) => setSettingsProfile({ ...settingsProfile, bio: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '13px',
                        color: '#0F172A',
                        outline: 'none',
                        resize: 'vertical',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {/* 3-Column Grid: Location, Languages, Contact Email */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                        Location
                      </label>
                      <input
                        type="text"
                        value={settingsProfile.location}
                        onChange={(e) => setSettingsProfile({ ...settingsProfile, location: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          fontSize: '13px',
                          color: '#0F172A',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                        Content Languages
                      </label>
                      <input
                        type="text"
                        value={settingsProfile.languages}
                        onChange={(e) => setSettingsProfile({ ...settingsProfile, languages: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          fontSize: '13px',
                          color: '#0F172A',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                        Collab Contact Email
                      </label>
                      <input
                        type="email"
                        value={settingsProfile.contactEmail}
                        onChange={(e) => setSettingsProfile({ ...settingsProfile, contactEmail: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          fontSize: '13px',
                          color: '#0F172A',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                        Phone Number (for Direct UPI & Instant Payout Alerts)
                      </label>
                      <div style={{ position: 'relative' }}>
                        <span style={{ position: 'absolute', left: '12px', top: '9px', fontSize: '13px', fontWeight: 700, color: '#64748B' }}>+91</span>
                        <input
                          type="tel"
                          placeholder="e.g. 9820198201"
                          maxLength={10}
                          value={settingsProfile.contactPhone?.replace(/^\+91/, '') || ''}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^0-9]/g, '');
                            setSettingsProfile({ ...settingsProfile, contactPhone: val });
                            if (typeof window !== 'undefined') localStorage.setItem('tia_user_phone', val);
                          }}
                          style={{
                            width: '100%',
                            padding: '9px 12px 9px 44px',
                            borderRadius: '8px',
                            border: '1px solid #CBD5E1',
                            fontSize: '13px',
                            color: '#0F172A',
                            outline: 'none',
                            boxSizing: 'border-box',
                          }}
                        />
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B', marginTop: '4px' }}>
                        Auto-fills Razorpay payments so you can pay instantly via UPI without entering contact details.
                      </div>
                    </div>
                  </div>

                  {renderNicheSelector(false)}
                </div>
              )}

              {/* SUB-TAB 2: COMMERCIAL RATES & RATE CARD */}
              {settingsActiveSubTab === 'rates' && renderCommercialRatesSection(false)}

              {/* SUB-TAB 3: PAYOUT & TAXES */}
              {settingsActiveSubTab === 'payouts' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  {bankAccount && bankAccount.verified ? (
                    <div
                      style={{
                        padding: '18px 20px',
                        backgroundColor: '#F8FAFC',
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '14px',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A' }}>
                            {bankAccount.bankName}
                          </span>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 800,
                              color: bankAccount.verified ? '#059669' : '#D97706',
                              backgroundColor: bankAccount.verified ? '#ECFDF5' : '#FEF3C7',
                              padding: '2px 8px',
                              borderRadius: '6px',
                            }}
                          >
                            {bankAccount.verified ? '● Razorpay Verified & Active' : '● Verification Pending'}
                          </span>
                        </div>
                        {bankAccount.branchName && (
                          <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '3px', fontWeight: 600 }}>
                            {bankAccount.branchName}{bankAccount.branchCity ? `, ${bankAccount.branchCity}` : ''}
                          </div>
                        )}
                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px' }}>
                          Account Number: {bankAccount.accountNumberMasked || `••••••••${bankAccount.accountNumberLast4 || bankAccount.accountNumber?.slice(-4) || '****'}`} • IFSC: {bankAccount.ifscCode}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                          Beneficiary: {bankAccount.accountHolderName} • UPI: {bankAccount.upiId || bankAccount.verifiedVpa || 'Optional'}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowBankModal(true)}
                        style={{
                          padding: '7px 14px',
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #CBD5E1',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: 700,
                          color: '#0052FF',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Manage Bank Account
                      </button>
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '28px 24px',
                        backgroundColor: '#F8FAFC',
                        borderRadius: '12px',
                        border: '1px dashed #CBD5E1',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        gap: '12px',
                      }}
                    >
                      <div
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '12px',
                          backgroundColor: '#EFF6FF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#0052FF',
                        }}
                      >
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v4M12 14v4M16 14v4" />
                        </svg>
                      </div>
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A' }}>No Bank Account Linked</div>
                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '3px', maxWidth: '380px', lineHeight: 1.5 }}>
                          Add your bank account details and PAN to receive 100% direct payouts for approved brand collaborations.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowBankModal(true)}
                        style={{
                          padding: '8px 18px',
                          backgroundColor: '#0052FF',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '8px',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: '0 2px 6px rgba(0, 82, 255, 0.25)',
                        }}
                      >
                        + Add Bank Account
                      </button>
                    </div>
                  )}

                  {/* Tax & PAN Card */}
                  <div
                    style={{
                      padding: '18px 20px',
                      backgroundColor: '#FFFFFF',
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: '14px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>PAN Number (TDS Compliance)</div>
                      {bankAccount?.panNumber ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px' }}>
                          <span style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A' }}>{bankAccount.panNumber}</span>
                          <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#059669', backgroundColor: '#ECFDF5', padding: '1px 6px', borderRadius: '4px' }}>
                            1% TDS (Sec 194J)
                          </span>
                        </div>
                      ) : (
                        <div style={{ fontSize: '13px', color: '#94A3B8', fontWeight: 600, marginTop: '3px' }}>
                          Not Registered
                        </div>
                      )}
                    </div>

                    <div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>GST Registration Status</div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: bankAccount ? '#0F172A' : '#94A3B8', marginTop: '3px' }}>
                        {bankAccount ? 'Unregistered (Under ₹20 Lakhs Threshold)' : 'Not Registered'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-TAB 4: NOTIFICATIONS */}
              {settingsActiveSubTab === 'notifications' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {[
                    {
                      key: 'matchEngineAlerts',
                      title: 'High-Match Campaign Alerts',
                      desc: 'Receive instant notifications when new brand briefs match over 80% of your audience.',
                      checked: settingsNotifications.matchEngineAlerts,
                    },
                    {
                      key: 'milestonePaymentAlerts',
                      title: 'Milestone Payment Secured Alerts',
                      desc: 'Instant alerts when enterprise clients fund 100% upfront milestone payments.',
                      checked: settingsNotifications.milestonePaymentAlerts,
                    },
                    {
                      key: 'directBrandInquiries',
                      title: 'Direct Brand Inquiries',
                      desc: 'Allow verified brand marketers to send direct collab proposals to your inbox.',
                      checked: settingsNotifications.directBrandInquiries,
                    },
                    {
                      key: 'whatsappAlerts',
                      title: 'WhatsApp & SMS Urgent Updates',
                      desc: 'Get immediate alerts on WhatsApp for urgent deliverable revisions and payout releases.',
                      checked: settingsNotifications.whatsappAlerts,
                    },
                    {
                      key: 'weeklyPerformanceDigest',
                      title: 'Weekly Performance Digest',
                      desc: 'Weekly report on profile views, match ranking, and creator marketplace trends.',
                      checked: settingsNotifications.weeklyPerformanceDigest,
                    },
                  ].map((notif) => (
                    <div
                      key={notif.key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '14px 0',
                        borderBottom: '1px solid #F1F5F9',
                        gap: '12px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>{notif.title}</div>
                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>{notif.desc}</div>
                      </div>

                      <input
                        type="checkbox"
                        checked={notif.checked}
                        onChange={(e) =>
                          setSettingsNotifications({
                            ...settingsNotifications,
                            [notif.key]: e.target.checked,
                          })
                        }
                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#0052FF', flexShrink: 0 }}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* SUB-TAB 5: SECURITY */}
              {settingsActiveSubTab === 'security' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  <div
                    style={{
                      padding: '16px 18px',
                      backgroundColor: '#F8FAFC',
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>Two-Factor Authentication (2FA)</div>
                      <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                        Authenticator App (TOTP) is active and protecting your creator payout account.
                      </div>
                    </div>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: '#059669', backgroundColor: '#ECFDF5', padding: '3px 8px', borderRadius: '6px', whiteSpace: 'nowrap' }}>
                      ● Enabled
                    </span>
                  </div>

                  <div
                    style={{
                      padding: '16px 18px',
                      backgroundColor: '#FFFFFF',
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>Password</div>
                      <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>Last updated 2 weeks ago</div>
                    </div>
                    <button
                      type="button"
                      style={{
                        padding: '6px 12px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        backgroundColor: '#F8FAFC',
                        border: '1px solid #CBD5E1',
                        borderRadius: '6px',
                        color: '#334155',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Change Password
                    </button>
                  </div>

                  {/* Active Sessions */}
                  <div style={{ padding: '16px 18px', backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>Active Devices & Sessions</div>
                    <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px' }}>
                      Current session: <strong>Chrome on Windows 11</strong> (IP: 103.21.244.18 • Mumbai, India)
                    </div>
                  </div>
                </div>
              )}
                </div>
              </div>
            </div>
          </div>
        
    </>
  );
}
