'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useReverification, useUser } from '@clerk/nextjs';
import {
  hasAllRequiredScopes,
  isVerifiedExternalAccount,
  matchesSocialPlatform,
  META_REQUIRED_SCOPES,
  SOCIAL_PROVIDER_CONFIG,
  YOUTUBE_REQUIRED_SCOPES,
} from '@/lib/social/scopes';
import {
  linkExternalAccountWithFallback,
  sanitizeSocialUiError,
} from '@/lib/social/client-oauth';
import type {
  ClerkStrategyName,
  MetaAnalyticsBundle,
  NormalizedSocialAnalytics,
  SupportedSocialProvider,
  SyncAllResult,
} from '@/lib/social/types';
import { Skeleton, SocialAccountsSkeleton } from '@/components/ui/Skeleton';

export interface ConnectedAccountsProps {
  onStatusChange?: (platformLabel: string, connected: boolean) => void;
}

type PlatformKey = SupportedSocialProvider;

interface ExternalAccountLike {
  id: string;
  provider: string;
  emailAddress?: string | null;
  username?: string | null;
  approvedScopes?: string;
  verification?: {
    status?: string | null;
    externalVerificationRedirectURL?: URL | null;
  } | null;
  reauthorize: (params: {
    additionalScopes?: string[];
    redirectUrl?: string;
  }) => Promise<ExternalAccountLike>;
  destroy?: () => Promise<void>;
}

const PLATFORM_CARDS: Array<{
  key: PlatformKey;
  title: string;
  subtitle: string;
  legacyToastKey: string;
  strategy: ClerkStrategyName;
  requiredScopes: readonly string[];
  accentBg: string;
  accentColor: string;
  comingSoon?: boolean;
}> = [
  {
    key: 'youtube',
    title: 'YouTube',
    subtitle: 'YouTube Data & Analytics integration',
    legacyToastKey: 'YouTube',
    strategy: 'oauth_google',
    requiredScopes: YOUTUBE_REQUIRED_SCOPES,
    accentBg: '#FEF2F2',
    accentColor: '#DC2626',
    comingSoon: true,
  },
  {
    key: 'instagram',
    title: 'Instagram Business / Creator',
    subtitle: 'Direct Instagram Login (no Facebook account required) or Meta Page link',
    legacyToastKey: 'Instagram',
    strategy: 'oauth_facebook',
    requiredScopes: META_REQUIRED_SCOPES,
    accentBg: '#FDF2F8',
    accentColor: '#DB2777',
  },
  {
    key: 'facebook',
    title: 'Facebook Pages',
    subtitle: 'Connected via Meta Graph API v21.0',
    legacyToastKey: 'Facebook',
    strategy: 'oauth_facebook',
    requiredScopes: META_REQUIRED_SCOPES,
    accentBg: '#EFF6FF',
    accentColor: '#1D4ED8',
  },
];

function formatCompactNumber(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return String(Math.round(val));
}

function parseScopesString(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function findExternalAccountForPlatform(
  accounts: ExternalAccountLike[],
  platform: PlatformKey
): ExternalAccountLike | undefined {
  return accounts.find(
    (acc) =>
      isVerifiedExternalAccount(acc) && matchesSocialPlatform(acc.provider, platform)
  );
}

function renderPlatformIcon(platform: PlatformKey) {
  if (platform === 'youtube') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    );
  }
  if (platform === 'instagram') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  if (platform === 'facebook') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M22.675 0h-21.35C.597 0 0 .597 0 1.326v21.348C0 23.403.597 24 1.326 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.597 1.323-1.326V1.326C24 .597 23.405 0 22.675 0z" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function ConnectedAccounts({ onStatusChange }: ConnectedAccountsProps) {
  const { user, isLoaded, isSignedIn } = useUser();

  const createExternalAccountWithReverify = useReverification(
    (params: {
      strategy: ClerkStrategyName;
      redirectUrl: string;
      additionalScopes?: string[];
    }) => {
      if (!user) {
        throw new Error('Please sign in before linking social accounts.');
      }
      return user.createExternalAccount(params);
    }
  );

  const reauthorizeAccountWithReverify = useReverification(
    (
      account: ExternalAccountLike,
      params: { additionalScopes: string[]; redirectUrl: string }
    ) => account.reauthorize(params)
  );
  const [snapshots, setSnapshots] = useState<
    Partial<Record<PlatformKey, NormalizedSocialAnalytics>>
  >({});
  const [linkedProviders, setLinkedProviders] = useState<PlatformKey[]>([]);
  const [syncingPlatform, setSyncingPlatform] = useState<PlatformKey | 'all' | null>(null);
  const [connectingPlatform, setConnectingPlatform] = useState<PlatformKey | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);

  const externalAccounts = useMemo(
    () => (user?.externalAccounts ?? []) as unknown as ExternalAccountLike[],
    [user?.externalAccounts]
  );

  // Surface Meta / Instagram direct OAuth callback feedback and clean URL query params
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const metaConnected = params.get('meta_connected');
    const metaError = params.get('meta_error');
    const igConnected = params.get('ig_connected');
    const igError = params.get('ig_error');

    if (metaConnected || metaError || igConnected || igError) {
      if (igError) {
        setBannerMessage({
          type: 'error',
          text: `Instagram connection failed: ${igError}`,
        });
      } else if (metaError) {
        setBannerMessage({
          type: 'error',
          text: `Meta connection failed: ${metaError}`,
        });
      } else if (igConnected) {
        setBannerMessage({
          type: 'success',
          text: 'Instagram Business / Creator connected! Live analytics have been synced.',
        });
        onStatusChange?.('Instagram', true);
      } else if (metaConnected) {
        setBannerMessage({
          type: 'success',
          text: 'Facebook Pages connected! Live analytics have been synced.',
        });
        onStatusChange?.('Facebook', true);
      }
      params.delete('meta_connected');
      params.delete('meta_error');
      params.delete('ig_connected');
      params.delete('ig_error');
      const nextQuery = params.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [onStatusChange]);

  // Hydrate previously persisted analytics snapshots on mount
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;

    async function loadStored() {
      try {
        const res = await fetch('/api/social/sync-all', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as SyncAllResult;
        if (!cancelled) {
          if (data?.results) {
            setSnapshots(data.results);
          }
          if (Array.isArray(data?.linkedProviders)) {
            setLinkedProviders(data.linkedProviders);
          }
        }
      } catch {
        // Non-blocking initial load
      }
    }

    loadStored();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn]);

  const getRedirectUrl = useCallback(() => {
    if (typeof window === 'undefined') return '/creator?tab=social-media';
    if (window.location.pathname.startsWith('/creator')) {
      return `${window.location.origin}/creator?tab=social-media`;
    }
    return window.location.href;
  }, []);

  const getDirectOAuthConnectUrl = useCallback(
    (platform: 'facebook' | 'instagram', reauthorize = false) => {
      const returnTo =
        typeof window === 'undefined'
          ? '/creator?tab=social-media'
          : window.location.pathname.startsWith('/creator')
            ? '/creator?tab=social-media'
            : `${window.location.pathname}${window.location.search}`;
      const params = new URLSearchParams({ returnTo });
      if (reauthorize) {
        params.set('reauthorize', '1');
      }
      if (platform === 'instagram') {
        return `/api/social/instagram/connect?${params.toString()}`;
      }
      params.set('platform', 'facebook');
      return `/api/social/meta/connect?${params.toString()}`;
    },
    []
  );

  const handleConnect = async (platform: PlatformKey) => {
    if (!user) {
      setBannerMessage({
        type: 'error',
        text: 'Please sign in before linking social accounts.',
      });
      return;
    }

    if (platform === 'facebook' || platform === 'instagram') {
      setConnectingPlatform(platform);
      setBannerMessage(null);
      window.location.href = getDirectOAuthConnectUrl(platform, false);
      return;
    }

    const cfg = SOCIAL_PROVIDER_CONFIG[platform];
    setConnectingPlatform(platform);
    setBannerMessage(null);

    try {
      const existingMatching = externalAccounts.find((acc) =>
        matchesSocialPlatform(acc.provider, platform)
      );

      const externalAccount = existingMatching
        ? await reauthorizeAccountWithReverify(existingMatching, {
            additionalScopes: [...cfg.requiredScopes],
            redirectUrl: getRedirectUrl(),
          })
        : await linkExternalAccountWithFallback(
            createExternalAccountWithReverify,
            {
              strategy: cfg.strategy,
              redirectUrl: getRedirectUrl(),
              additionalScopes: cfg.requiredScopes,
            }
          );

      const redirectTarget =
        externalAccount?.verification?.externalVerificationRedirectURL;
      if (redirectTarget) {
        window.location.href = redirectTarget.toString();
        return;
      }

      await user.reload();
      onStatusChange?.(cfg.label, true);
      setBannerMessage({
        type: 'success',
        text: `${cfg.label} account linked! Click "Sync Analytics Now" to fetch metrics.`,
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'reverification_cancelled') {
        setBannerMessage({
          type: 'info',
          text: `${cfg.label} verification was cancelled.`,
        });
        return;
      }
      const msg = sanitizeSocialUiError(
        err,
        `Unable to start ${cfg.label} OAuth connection.`
      );
      setBannerMessage({
        type: 'error',
        text: `${cfg.label} connection failed: ${msg}`,
      });
    } finally {
      setConnectingPlatform(null);
    }
  };

  const handleReauthorize = async (
    platform: PlatformKey,
    account: ExternalAccountLike | null | undefined,
    requiredScopes: readonly string[]
  ) => {
    setConnectingPlatform(platform);
    setBannerMessage(null);

    if (platform === 'facebook' || platform === 'instagram') {
      window.location.href = getDirectOAuthConnectUrl(platform, true);
      return;
    }

    if (!account) {
      setConnectingPlatform(null);
      setBannerMessage({
        type: 'error',
        text: `Please connect ${SOCIAL_PROVIDER_CONFIG[platform].label} first.`,
      });
      return;
    }

    try {
      const updated = await reauthorizeAccountWithReverify(account, {
        additionalScopes: [...requiredScopes],
        redirectUrl: getRedirectUrl(),
      });

      const redirectTarget = updated?.verification?.externalVerificationRedirectURL;
      if (redirectTarget) {
        window.location.href = redirectTarget.toString();
        return;
      }

      await user?.reload();
      setBannerMessage({
        type: 'success',
        text: `${SOCIAL_PROVIDER_CONFIG[platform].label} permissions updated. You can sync analytics now.`,
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'reverification_cancelled') {
        setBannerMessage({
          type: 'info',
          text: 'Reauthorization verification was cancelled.',
        });
        return;
      }
      const msg = sanitizeSocialUiError(err, 'Unable to reauthorize OAuth scopes.');
      setBannerMessage({
        type: 'error',
        text: `Reauthorization failed: ${msg}`,
      });
    } finally {
      setConnectingPlatform(null);
    }
  };

  const handleDisconnectPlatform = async (
    platform: 'facebook' | 'instagram',
    isDirectIg: boolean
  ) => {
    setSyncingPlatform(platform);
    setBannerMessage(null);
    try {
      if (platform === 'instagram' && isDirectIg) {
        const res = await fetch('/api/social/instagram/disconnect', { method: 'POST' });
        if (!res.ok) {
          throw new Error('Unable to disconnect Instagram account.');
        }
        setSnapshots((prev) => {
          const next = { ...prev };
          delete next.instagram;
          return next;
        });
        setLinkedProviders((prev) => prev.filter((p) => p !== 'instagram'));
        onStatusChange?.('Instagram', false);
        setBannerMessage({
          type: 'info',
          text: 'Instagram Business / Creator disconnected.',
        });
      } else {
        const res = await fetch('/api/social/meta/disconnect', { method: 'POST' });
        if (!res.ok) {
          throw new Error('Unable to disconnect Meta connection.');
        }
        setSnapshots((prev) => {
          const next = { ...prev };
          delete next.facebook;
          if (!isDirectIg) {
            delete next.instagram;
          }
          return next;
        });
        setLinkedProviders((prev) => prev.filter((p) => p !== 'facebook' && p !== 'instagram'));
        onStatusChange?.('Facebook', false);
        if (!isDirectIg) {
          onStatusChange?.('Instagram', false);
        }
        setBannerMessage({
          type: 'info',
          text: 'Meta Facebook connection disconnected.',
        });
      }
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Disconnect failed.',
      });
    } finally {
      setSyncingPlatform(null);
    }
  };

  const handleSyncPlatform = async (platform: PlatformKey) => {
    setSyncingPlatform(platform);
    setBannerMessage(null);

    try {
      if (platform === 'youtube') {
        const res = await fetch('/api/social/youtube/analytics', { cache: 'no-store' });
        const data = (await res.json()) as NormalizedSocialAnalytics;
        setSnapshots((prev) => ({ ...prev, youtube: data }));
        onStatusChange?.('YouTube', data.status === 'connected');
        if (data.errorMessage) {
          setBannerMessage({ type: 'error', text: data.errorMessage });
        } else if (data.warning) {
          setBannerMessage({ type: 'info', text: data.warning });
        } else {
          setBannerMessage({ type: 'success', text: 'YouTube analytics synced.' });
        }
      } else if (platform === 'instagram') {
        const res = await fetch('/api/social/instagram/analytics', { cache: 'no-store' });
        const data = (await res.json()) as NormalizedSocialAnalytics;
        setSnapshots((prev) => ({ ...prev, instagram: data }));
        onStatusChange?.('Instagram', data.status === 'connected');
        if (data.errorMessage) {
          setBannerMessage({ type: 'info', text: data.errorMessage });
        } else if (data.warning) {
          setBannerMessage({ type: 'info', text: data.warning });
        } else {
          setBannerMessage({
            type: 'success',
            text: 'Instagram analytics synced.',
          });
        }
      } else if (platform === 'facebook') {
        const res = await fetch('/api/social/meta/analytics', { cache: 'no-store' });
        const bundle = (await res.json()) as MetaAnalyticsBundle & {
          errorMessage?: string;
        };
        if (bundle.facebook && bundle.instagram) {
          setSnapshots((prev) => ({
            ...prev,
            facebook: bundle.facebook,
            instagram:
              prev.instagram?.metadata?.authSource === 'instagram_direct' ||
              bundle.instagram.status === 'not_connected'
                ? prev.instagram
                : bundle.instagram,
          }));
          onStatusChange?.('Facebook', bundle.facebook.status === 'connected');
          const msg = bundle.facebook.errorMessage || bundle.facebook.warning;
          if (msg) {
            setBannerMessage({ type: 'info', text: msg });
          } else {
            setBannerMessage({
              type: 'success',
              text: 'Facebook Pages analytics synced.',
            });
          }
        } else if (bundle.errorMessage) {
          setBannerMessage({ type: 'error', text: bundle.errorMessage });
        }
      } else if (platform === 'x') {
        const res = await fetch('/api/social/x/analytics', { cache: 'no-store' });
        const data = (await res.json()) as NormalizedSocialAnalytics;
        setSnapshots((prev) => ({ ...prev, x: data }));
        if (data.errorMessage) {
          setBannerMessage({ type: 'error', text: data.errorMessage });
        } else if (data.warning) {
          setBannerMessage({ type: 'info', text: data.warning });
        } else {
          setBannerMessage({ type: 'success', text: 'X analytics synced.' });
        }
      }
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Network error while syncing analytics.',
      });
    } finally {
      setSyncingPlatform(null);
    }
  };

  const handleSyncAll = async () => {
    setSyncingPlatform('all');
    setBannerMessage(null);

    try {
      const res = await fetch('/api/social/sync-all', {
        method: 'POST',
        cache: 'no-store',
      });
      const data = (await res.json()) as SyncAllResult & { errorMessage?: string };

      if (data.results) {
        setSnapshots((prev) => ({ ...prev, ...data.results }));
      }
      if (Array.isArray(data.linkedProviders)) {
        setLinkedProviders(data.linkedProviders);
      }

      if (data.errorMessage) {
        setBannerMessage({ type: 'error', text: data.errorMessage });
      } else if (data.errors && data.errors.length > 0) {
        setBannerMessage({
          type: 'info',
          text: `Sync finished with ${data.errors.length} notice(s): ${data.errors
            .map((e) => `${e.platform}: ${e.message}`)
            .join(' | ')}`,
        });
      } else if ((data.linkedProviders ?? []).length === 0) {
        setBannerMessage({
          type: 'info',
          text: 'No social OAuth accounts linked yet. Connect Instagram Business or Facebook below.',
        });
      } else {
        setBannerMessage({
          type: 'success',
          text: `Synced analytics for ${data.linkedProviders.join(', ')}.`,
        });
      }
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to run Sync All.',
      });
    } finally {
      setSyncingPlatform(null);
    }
  };

  const recentFeed = useMemo(() => {
    const items = Object.values(snapshots)
      .flatMap((s) => s?.recentContent ?? [])
      .sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    return items.slice(0, 8);
  }, [snapshots]);

  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '16px',
        border: '1px solid #E2E8F0',
        padding: '20px 24px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
            Connected Social Accounts
          </h2>
          <p style={{ fontSize: '12px', color: '#64748B', margin: '3px 0 0 0' }}>
            Link Instagram Business and Facebook Pages to sync verified live metrics (YouTube coming soon)
          </p>
        </div>

        <button
          type="button"
          onClick={handleSyncAll}
          disabled={!isLoaded || !isSignedIn || syncingPlatform !== null}
          style={{
            padding: '8px 14px',
            backgroundColor: syncingPlatform === 'all' ? '#93C5FD' : '#0052FF',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: 700,
            cursor: !isLoaded || !isSignedIn || syncingPlatform !== null ? 'not-allowed' : 'pointer',
          }}
        >
          {syncingPlatform === 'all' ? 'Syncing All...' : 'Sync All Connected'}
        </button>
      </div>

      {/* Feedback Banner */}
      {bannerMessage && (
        <div
          style={{
            marginBottom: '14px',
            padding: '10px 14px',
            borderRadius: '10px',
            fontSize: '12px',
            fontWeight: 600,
            backgroundColor:
              bannerMessage.type === 'error'
                ? '#FEF2F2'
                : bannerMessage.type === 'success'
                  ? '#ECFDF5'
                  : '#EFF6FF',
            color:
              bannerMessage.type === 'error'
                ? '#B91C1C'
                : bannerMessage.type === 'success'
                  ? '#047857'
                  : '#1D4ED8',
            border:
              bannerMessage.type === 'error'
                ? '1px solid #FECACA'
                : bannerMessage.type === 'success'
                  ? '1px solid #A7F3D0'
                  : '1px solid #BFDBFE',
          }}
        >
          {bannerMessage.text}
        </div>
      )}

      {!isLoaded ? (
        <SocialAccountsSkeleton count={3} />
      ) : !isSignedIn ? (
        <div style={{ fontSize: '13px', color: '#64748B', padding: '12px 0' }}>
          Sign in with your TIA creator account to connect social channels.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {PLATFORM_CARDS.map((card) => {
            const linkedAccount = findExternalAccountForPlatform(
              externalAccounts,
              card.key
            );
            const snapshot = snapshots[card.key];
            const isMetaPlatform = card.key === 'facebook' || card.key === 'instagram';
            const isDirectIg =
              card.key === 'instagram' &&
              snapshot?.metadata?.authSource === 'instagram_direct';
            const isDirectMetaLinked =
              isMetaPlatform &&
              (linkedProviders.includes(card.key) ||
                snapshot?.status === 'connected' ||
                snapshot?.status === 'needs_reauthorization' ||
                snapshot?.status === 'not_linked');
            const hasConnection = Boolean(linkedAccount) || isDirectMetaLinked;

            const approvedScopes = parseScopesString(linkedAccount?.approvedScopes);
            const effectiveScopes =
              approvedScopes.length > 0 ? approvedScopes : snapshot?.grantedScopes ?? [];
            const effectiveRequiredScopes = isDirectIg
              ? (['instagram_business_basic'] as const)
              : card.requiredScopes;
            const missingRequired = hasConnection
              ? !hasAllRequiredScopes(effectiveScopes, effectiveRequiredScopes)
              : false;

            const needsReauth =
              hasConnection &&
              (snapshot?.status === 'needs_reauthorization' ||
                (effectiveScopes.length > 0 && missingRequired));

            const isNotLinkedPageOrIg = snapshot?.status === 'not_linked';
            const isConnected = hasConnection && !needsReauth && !isNotLinkedPageOrIg;

            const statusBadge = card.comingSoon
              ? { label: 'Coming Soon', bg: '#F1F5F9', color: '#475569' }
              : !hasConnection
                ? { label: 'Not Connected', bg: '#F1F5F9', color: '#475569' }
                : isNotLinkedPageOrIg
                  ? { label: 'Setup Required', bg: '#FFFBEB', color: '#B45309' }
                  : needsReauth
                    ? { label: 'Needs Reauthorization', bg: '#FFFBEB', color: '#B45309' }
                    : { label: 'Connected', bg: '#ECFDF5', color: '#047857' };

            const accountIdentity = card.comingSoon
              ? 'Available once verification is approved'
              : snapshot?.handle && snapshot.handle !== 'Not connected'
                ? snapshot.handle
                : linkedAccount?.username ||
                  linkedAccount?.emailAddress ||
                  (isDirectMetaLinked ? 'Meta connected' : 'Not linked');

            return (
              <div
                key={card.key}
                style={{
                  border: '1px solid #E2E8F0',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  backgroundColor: '#FAFAFC',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  {/* Left: Icon + Details */}
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', flex: 1, minWidth: '240px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        backgroundColor: card.accentBg,
                        color: card.accentColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {renderPlatformIcon(card.key)}
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>
                          {card.title}
                        </span>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            backgroundColor: statusBadge.bg,
                            color: statusBadge.color,
                          }}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px', fontWeight: 600 }}>
                        {accountIdentity}
                        {!card.comingSoon &&
                        linkedAccount?.emailAddress &&
                        accountIdentity !== linkedAccount.emailAddress
                          ? ` (${linkedAccount.emailAddress})`
                          : ''}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B', marginTop: '1px' }}>
                        {card.subtitle}
                      </div>

                      {/* Approved Scopes */}
                      {!card.comingSoon && hasConnection && effectiveScopes.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                          {effectiveScopes.map((scope) => (
                            <span
                              key={scope}
                              style={{
                                fontSize: '10px',
                                padding: '2px 6px',
                                borderRadius: '6px',
                                backgroundColor: '#E2E8F0',
                                color: '#334155',
                                fontFamily: 'monospace',
                              }}
                            >
                              {scope.replace('https://www.googleapis.com/auth/', '')}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Action Buttons */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {card.comingSoon ? (
                      <button
                        type="button"
                        disabled
                        style={{
                          padding: '7px 14px',
                          backgroundColor: '#F1F5F9',
                          color: '#64748B',
                          border: '1px solid #E2E8F0',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'not-allowed',
                        }}
                      >
                        Coming Soon
                      </button>
                    ) : !hasConnection ? (
                      <button
                        type="button"
                        onClick={() => handleConnect(card.key)}
                        disabled={connectingPlatform !== null}
                        style={{
                          padding: '7px 14px',
                          backgroundColor: '#0052FF',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: connectingPlatform !== null ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {connectingPlatform === card.key ? 'Connecting...' : 'Connect'}
                      </button>
                    ) : (
                      <>
                        {needsReauth && (
                          <button
                            type="button"
                            onClick={() =>
                              handleReauthorize(card.key, linkedAccount, card.requiredScopes)
                            }
                            disabled={connectingPlatform !== null}
                            style={{
                              padding: '7px 12px',
                              backgroundColor: '#FEF3C7',
                              color: '#92400E',
                              border: '1px solid #FDE68A',
                              borderRadius: '8px',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: connectingPlatform !== null ? 'not-allowed' : 'pointer',
                            }}
                          >
                            {connectingPlatform === card.key
                              ? 'Redirecting...'
                              : 'Reauthorize / Grant Analytics Access'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleSyncPlatform(card.key)}
                          disabled={syncingPlatform !== null}
                          style={{
                            padding: '7px 12px',
                            backgroundColor: '#FFFFFF',
                            color: '#0F172A',
                            border: '1px solid #CBD5E1',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: syncingPlatform !== null ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {syncingPlatform === card.key
                            ? 'Syncing...'
                            : 'Sync Analytics Now'}
                        </button>

                        {isDirectMetaLinked && (card.key === 'facebook' || card.key === 'instagram') && (
                          <button
                            type="button"
                            onClick={() => handleDisconnectPlatform(card.key as 'facebook' | 'instagram', isDirectIg)}
                            disabled={syncingPlatform !== null}
                            style={{
                              padding: '7px 10px',
                              backgroundColor: '#FFFFFF',
                              color: '#64748B',
                              border: '1px solid #E2E8F0',
                              borderRadius: '8px',
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: syncingPlatform !== null ? 'not-allowed' : 'pointer',
                            }}
                          >
                            Disconnect
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Syncing Metrics Skeleton */}
                {!card.comingSoon &&
                  !snapshot &&
                  (syncingPlatform === card.key || syncingPlatform === 'all') && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                        gap: '10px',
                        marginTop: '12px',
                        paddingTop: '12px',
                        borderTop: '1px solid #E2E8F0',
                      }}
                    >
                      <Skeleton width="100%" height="36px" borderRadius="8px" />
                      <Skeleton width="100%" height="36px" borderRadius="8px" />
                      <Skeleton width="100%" height="36px" borderRadius="8px" />
                    </div>
                  )}

                {/* Live Normalized Metrics Row */}
                {snapshot && (snapshot.followers > 0 || snapshot.totalViews > 0 || snapshot.status === 'connected') && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                      gap: '10px',
                      marginTop: '12px',
                      paddingTop: '12px',
                      borderTop: '1px solid #E2E8F0',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                        {card.key === 'youtube' ? 'Subscribers' : 'Followers'}
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>
                        {formatCompactNumber(snapshot.followers)}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                        {card.key === 'instagram' ? '30d Reach' : 'Total Views / Imp.'}
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>
                        {formatCompactNumber(
                          snapshot.engagementMetrics.reach30d ?? snapshot.totalViews
                        )}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                        Engagement Rate
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#0052FF' }}>
                        {snapshot.engagementMetrics.engagementRate.toFixed(2)}%
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                        Last Synced
                      </div>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', marginTop: '2px' }}>
                        {new Date(snapshot.syncedAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                )}

                {/* Non-fatal warning or setup hint */}
                {(snapshot?.warning || snapshot?.errorMessage) && (
                  <div
                    style={{
                      marginTop: '10px',
                      fontSize: '11.5px',
                      color: snapshot.status === 'error' ? '#B91C1C' : '#B45309',
                      backgroundColor: snapshot.status === 'error' ? '#FEF2F2' : '#FFFBEB',
                      borderRadius: '8px',
                      padding: '8px 10px',
                    }}
                  >
                    {snapshot.errorMessage || snapshot.warning}
                    {isConnected && !needsReauth && (
                      <button
                        type="button"
                        onClick={() =>
                          handleReauthorize(card.key, linkedAccount, card.requiredScopes)
                        }
                        style={{
                          marginLeft: '8px',
                          background: 'none',
                          border: 'none',
                          color: '#0052FF',
                          fontWeight: 700,
                          textDecoration: 'underline',
                          cursor: 'pointer',
                          fontSize: '11.5px',
                        }}
                      >
                        Grant scopes
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Synced Content Feed */}
      {recentFeed.length > 0 && (
        <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #E2E8F0' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: '0 0 10px 0' }}>
            Recent Synced Posts & Videos
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {recentFeed.map((item) => (
              <div
                key={`${item.platform}-${item.id}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        color: '#0052FF',
                        backgroundColor: '#EFF6FF',
                        padding: '2px 6px',
                        borderRadius: '6px',
                      }}
                    >
                      {item.platform}
                    </span>
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontSize: '12.5px',
                          fontWeight: 700,
                          color: '#0F172A',
                          textDecoration: 'none',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.title}
                      </a>
                    ) : (
                      <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>
                        {item.title}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ fontSize: '11.5px', color: '#475569', fontWeight: 600 }}>
                  {item.views > 0 ? `${formatCompactNumber(item.views)} views • ` : ''}
                  {formatCompactNumber(item.likes)} likes • {formatCompactNumber(item.comments)} comments •{' '}
                  <span style={{ color: '#0052FF' }}>{item.engagementRate}% ER</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
