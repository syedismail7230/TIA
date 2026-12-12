'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReverification, useUser } from '@clerk/nextjs';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  MessageCircle,
  RefreshCw,
  Share2,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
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
    key: 'instagram',
    title: 'Instagram',
    subtitle: 'Direct Instagram Login (no Facebook Page required) or Meta Page link',
    legacyToastKey: 'Instagram',
    strategy: 'oauth_facebook',
    requiredScopes: META_REQUIRED_SCOPES,
    accentBg: '#FDF2F8',
    accentColor: '#DB2777',
  },
  {
    key: 'facebook',
    title: 'Facebook Pages',
    subtitle: 'Synced via Meta Graph API v21.0',
    legacyToastKey: 'Facebook',
    strategy: 'oauth_facebook',
    requiredScopes: META_REQUIRED_SCOPES,
    accentBg: '#EFF6FF',
    accentColor: '#0052FF',
  },
  {
    key: 'youtube',
    title: 'YouTube',
    subtitle: 'YouTube Data & Analytics integration — launching once verification completes',
    legacyToastKey: 'YouTube',
    strategy: 'oauth_google',
    requiredScopes: YOUTUBE_REQUIRED_SCOPES,
    accentBg: '#FEF2F2',
    accentColor: '#DC2626',
    comingSoon: true,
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
  const [selectedInsightsPlatform, setSelectedInsightsPlatform] = useState<PlatformKey | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);
  const autoSyncTriggeredRef = useRef(false);
  const snapshotsRef = useRef(snapshots);
  snapshotsRef.current = snapshots;
  const linkedProvidersRef = useRef(linkedProviders);
  linkedProvidersRef.current = linkedProviders;
  const syncingPlatformRef = useRef(syncingPlatform);
  syncingPlatformRef.current = syncingPlatform;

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

  const runSyncAll = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    setSyncingPlatform('all');
    if (!silent) {
      setBannerMessage(null);
    }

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
      } else if (!silent) {
        if ((data.linkedProviders ?? []).length === 0) {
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
      }
    } catch (err) {
      if (!silent) {
        setBannerMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Failed to sync connected accounts.',
        });
      }
    } finally {
      setSyncingPlatform(null);
    }
  }, []);

  // Hydrate previously persisted analytics snapshots on mount, then auto-sync fresh metrics in background
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;

    async function loadStoredAndAutoSync() {
      try {
        const res = await fetch('/api/social/sync-all', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as SyncAllResult;
        if (cancelled) return;

        if (data?.results) {
          setSnapshots(data.results);
        }
        const providers = Array.isArray(data?.linkedProviders) ? data.linkedProviders : [];
        if (Array.isArray(data?.linkedProviders)) {
          setLinkedProviders(providers);
        }

        const activeProviders = providers.filter(
          (p) => !PLATFORM_CARDS.find((card) => card.key === p)?.comingSoon
        );

        if (activeProviders.length > 0 && !autoSyncTriggeredRef.current) {
          const now = Date.now();
          const hasStaleOrMissing = activeProviders.some((p) => {
            const snap = data.results?.[p];
            if (!snap?.syncedAt) return true;
            return now - new Date(snap.syncedAt).getTime() > 60 * 1000;
          });
          if (hasStaleOrMissing) {
            autoSyncTriggeredRef.current = true;
            void runSyncAll({ silent: true });
          } else {
            autoSyncTriggeredRef.current = true;
          }
        }
      } catch {
        // Non-blocking initial load
      }
    }

    loadStoredAndAutoSync();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, runSyncAll]);

  // Periodically auto-sync while active channels are connected and the tab is visible
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    const maybeAutoSync = () => {
      if (syncingPlatformRef.current !== null) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const active = linkedProvidersRef.current.filter(
        (p) => !PLATFORM_CARDS.find((card) => card.key === p)?.comingSoon
      );
      if (active.length === 0) return;

      const now = Date.now();
      const needsRefresh = active.some((p) => {
        const snap = snapshotsRef.current[p];
        if (!snap?.syncedAt) return true;
        return now - new Date(snap.syncedAt).getTime() > 2 * 60 * 1000;
      });
      if (needsRefresh) {
        void runSyncAll({ silent: true });
      }
    };

    const intervalId = window.setInterval(maybeAutoSync, 120 * 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        maybeAutoSync();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isLoaded, isSignedIn, runSyncAll]);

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
        text: `${cfg.label} account linked! Syncing live metrics...`,
      });
      void handleSyncPlatform(platform, true);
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
        text: `${SOCIAL_PROVIDER_CONFIG[platform].label} permissions updated. Syncing live metrics...`,
      });
      void handleSyncPlatform(platform, true);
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

  const handleSyncPlatform = async (platform: PlatformKey, silent = false) => {
    setSyncingPlatform(platform);
    if (!silent) {
      setBannerMessage(null);
    }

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
        } else if (!silent) {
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
        } else if (!silent) {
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
          } else if (!silent) {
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
        } else if (!silent) {
          setBannerMessage({ type: 'success', text: 'X analytics synced.' });
        }
      }
    } catch (err) {
      if (!silent) {
        setBannerMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Network error while syncing analytics.',
        });
      }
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

  const openChannelInsights = (
    platform: PlatformKey,
    hasConnection: boolean,
    hasSnapshot: boolean
  ) => {
    setSelectedInsightsPlatform(platform);
    const snap = snapshots[platform];
    const isStale =
      !snap?.syncedAt || Date.now() - new Date(snap.syncedAt).getTime() > 30 * 1000;
    if (hasConnection && (!hasSnapshot || isStale) && syncingPlatform === null) {
      void handleSyncPlatform(platform, true);
    }
  };

  const selectedCard = selectedInsightsPlatform
    ? PLATFORM_CARDS.find((c) => c.key === selectedInsightsPlatform) || null
    : null;

  if (selectedCard) {
    const linkedAccount = findExternalAccountForPlatform(
      externalAccounts,
      selectedCard.key
    );
    const snapshot = snapshots[selectedCard.key];
    const isMetaPlatform =
      selectedCard.key === 'facebook' || selectedCard.key === 'instagram';
    const isDirectIg =
      selectedCard.key === 'instagram' &&
      snapshot?.metadata?.authSource === 'instagram_direct';
    const isDirectMetaLinked =
      isMetaPlatform &&
      (linkedProviders.includes(selectedCard.key) ||
        snapshot?.status === 'connected' ||
        snapshot?.status === 'needs_reauthorization' ||
        snapshot?.status === 'not_linked');
    const hasConnection = selectedCard.comingSoon
      ? false
      : Boolean(linkedAccount) || isDirectMetaLinked;
    const approvedScopes = parseScopesString(linkedAccount?.approvedScopes);
    const effectiveScopes =
      approvedScopes.length > 0 ? approvedScopes : snapshot?.grantedScopes ?? [];
    const effectiveRequiredScopes = isDirectIg
      ? (['instagram_business_basic'] as const)
      : selectedCard.requiredScopes;
    const missingRequired = hasConnection
      ? !hasAllRequiredScopes(effectiveScopes, effectiveRequiredScopes)
      : false;
    const needsReauth =
      hasConnection &&
      (snapshot?.status === 'needs_reauthorization' ||
        (effectiveScopes.length > 0 && missingRequired));
    const isNotLinkedPageOrIg = snapshot?.status === 'not_linked';
    const isConnected = hasConnection && !needsReauth && !isNotLinkedPageOrIg;

    const connectedHandle = selectedCard.comingSoon
      ? null
      : snapshot?.handle && snapshot.handle !== 'Not connected'
        ? snapshot.handle
        : linkedAccount?.username || linkedAccount?.emailAddress || null;

    const recentItems = snapshot?.recentContent ?? [];
    const derivedTotalLikes =
      snapshot?.engagementMetrics.likes ??
      recentItems.reduce((sum, item) => sum + (Number(item.likes) || 0), 0);
    const derivedTotalComments =
      snapshot?.engagementMetrics.comments ??
      recentItems.reduce((sum, item) => sum + (Number(item.comments) || 0), 0);
    const derivedTotalShares =
      snapshot?.engagementMetrics.shares ??
      recentItems.reduce((sum, item) => sum + (Number(item.shares) || 0), 0);
    const avgLikesPerPost =
      recentItems.length > 0 ? Math.round(derivedTotalLikes / recentItems.length) : 0;
    const avgCommentsPerPost =
      recentItems.length > 0 ? Math.round(derivedTotalComments / recentItems.length) : 0;

    // Content format breakdown by mediaType
    const formatGroups = recentItems.reduce<
      Record<string, { label: string; count: number; erSum: number; viewsSum: number }>
    >((acc, item) => {
      const rawType = String(item.mediaType || (selectedCard.key === 'youtube' ? 'VIDEO' : 'POST')).toUpperCase();
      const label =
        rawType === 'CAROUSEL_ALBUM'
          ? 'Carousel'
          : rawType === 'REELS' || rawType === 'REEL'
            ? 'Reel'
            : rawType.charAt(0) + rawType.slice(1).toLowerCase();
      if (!acc[label]) {
        acc[label] = { label, count: 0, erSum: 0, viewsSum: 0 };
      }
      acc[label].count += 1;
      acc[label].erSum += Number(item.engagementRate) || 0;
      acc[label].viewsSum += Number(item.views) || 0;
      return acc;
    }, {});
    const formatRows = Object.values(formatGroups).sort((a, b) => b.count - a.count);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Top Back Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            onClick={() => setSelectedInsightsPlatform(null)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '9999px',
              padding: '8px 16px',
              fontSize: '12.5px',
              fontWeight: 700,
              color: '#0F172A',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
            }}
          >
            <ArrowLeft size={14} strokeWidth={2.3} />
            <span>Back to Social Channels</span>
          </button>

          {hasConnection && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              {(syncingPlatform === selectedCard.key || syncingPlatform === 'all') ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#0052FF',
                  }}
                >
                  <RefreshCw size={13} strokeWidth={2.2} className="animate-spin" />
                  <span>Syncing live insights...</span>
                </span>
              ) : (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#15803D',
                  }}
                >
                  <CheckCircle2 size={14} strokeWidth={2.2} />
                  <span>Auto-sync active</span>
                </span>
              )}

              {isDirectMetaLinked && (selectedCard.key === 'facebook' || selectedCard.key === 'instagram') && (
                <button
                  type="button"
                  onClick={async () => {
                    await handleDisconnectPlatform(
                      selectedCard.key as 'facebook' | 'instagram',
                      isDirectIg
                    );
                    setSelectedInsightsPlatform(null);
                  }}
                  disabled={syncingPlatform !== null}
                  style={{
                    padding: '8px 14px',
                    backgroundColor: '#FFFFFF',
                    color: '#DC2626',
                    border: '1px solid #FECACA',
                    borderRadius: '9999px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: syncingPlatform !== null ? 'not-allowed' : 'pointer',
                  }}
                >
                  Disconnect
                </button>
              )}
            </div>
          )}
        </div>

        {/* Profile Overview Card */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '22px',
            border: '1px solid rgba(241, 245, 249, 0.95)',
            padding: '22px',
            boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
              {snapshot?.profileImageUrl ? (
                <img
                  src={snapshot.profileImageUrl}
                  alt={snapshot.displayName || selectedCard.title}
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '16px',
                    objectFit: 'cover',
                    border: '1px solid #E2E8F0',
                    flexShrink: 0,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '16px',
                    backgroundColor: selectedCard.accentBg,
                    color: selectedCard.accentColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {renderPlatformIcon(selectedCard.key)}
                </div>
              )}

              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>
                    {snapshot?.displayName || selectedCard.title}
                  </h2>
                  {isConnected ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 700, color: '#059669' }}>
                      <CheckCircle2 size={14} strokeWidth={2.4} />
                      <span>Connected</span>
                    </span>
                  ) : hasConnection ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 700, color: '#D97706' }}>
                      <AlertCircle size={14} />
                      <span>{isNotLinkedPageOrIg ? 'Setup required' : 'Permissions needed'}</span>
                    </span>
                  ) : (
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748B' }}>Not linked</span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '3px', fontSize: '12.5px', color: '#64748B' }}>
                  {connectedHandle && (
                    <span style={{ color: '#0052FF', fontWeight: 700 }}>
                      {connectedHandle.startsWith('@') || connectedHandle.includes(' ')
                        ? connectedHandle
                        : `@${connectedHandle}`}
                    </span>
                  )}
                  {snapshot?.profileUrl && (
                    <a
                      href={snapshot.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: '#475569',
                        textDecoration: 'none',
                        fontWeight: 600,
                      }}
                    >
                      <span>Open profile</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                  {!hasConnection && <span>{selectedCard.subtitle}</span>}
                </div>
              </div>
            </div>
          </div>

          {/* Unconnected CTA Preview */}
          {!hasConnection ? (
            <div style={{ marginTop: '20px', paddingTop: '18px', borderTop: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.55 }}>
                Connect your <strong>{selectedCard.title}</strong> account to unlock complete verified insights for brands and higher campaign match scores:
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'Verified Followers', sub: 'Real-time audience count', icon: <Users size={15} color="#0052FF" /> },
                  { label: '30-Day Reach & Views', sub: 'Organic reach benchmark', icon: <Eye size={15} color="#0052FF" /> },
                  { label: 'Engagement Rate', sub: 'Likes, comments & ER%', icon: <TrendingUp size={15} color="#0052FF" /> },
                  { label: 'Post-by-Post Analytics', sub: 'Reels, posts & carousels', icon: <BarChart3 size={15} color="#0052FF" /> },
                ].map((feat) => (
                  <div
                    key={feat.label}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '14px',
                      border: '1px solid #F1F5F9',
                      backgroundColor: '#F8FAFC',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                    }}
                  >
                    <div style={{ marginTop: '2px', flexShrink: 0 }}>{feat.icon}</div>
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>{feat.label}</div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>{feat.sub}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => handleConnect(selectedCard.key)}
                  disabled={connectingPlatform !== null}
                  style={{
                    padding: '10px 24px',
                    backgroundColor: '#0052FF',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '9999px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: connectingPlatform !== null ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 14px rgba(0, 82, 255, 0.22)',
                  }}
                >
                  {connectingPlatform === selectedCard.key
                    ? 'Connecting...'
                    : `Connect ${selectedCard.title}`}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Syncing indicator if fetching fresh insights */}
              {!snapshot && syncingPlatform === selectedCard.key && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                    gap: '12px',
                    marginTop: '18px',
                    paddingTop: '18px',
                    borderTop: '1px solid #F1F5F9',
                  }}
                >
                  <Skeleton width="100%" height="64px" borderRadius="14px" />
                  <Skeleton width="100%" height="64px" borderRadius="14px" />
                  <Skeleton width="100%" height="64px" borderRadius="14px" />
                  <Skeleton width="100%" height="64px" borderRadius="14px" />
                </div>
              )}

              {/* Warnings / Scope Reauth Callout */}
              {(snapshot?.warning || snapshot?.errorMessage || needsReauth) && (
                <div
                  style={{
                    marginTop: '16px',
                    paddingTop: '14px',
                    borderTop: '1px solid #F1F5F9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    fontSize: '12.5px',
                    color: snapshot?.status === 'error' ? '#DC2626' : '#B45309',
                    fontWeight: 600,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <AlertCircle size={15} style={{ flexShrink: 0 }} />
                    <span>
                      {snapshot?.errorMessage ||
                        snapshot?.warning ||
                        'Additional analytics permissions are needed for full insights.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleReauthorize(selectedCard.key, linkedAccount, selectedCard.requiredScopes)
                    }
                    disabled={connectingPlatform !== null}
                    style={{
                      padding: '6px 14px',
                      backgroundColor: '#FFFBEB',
                      color: '#B45309',
                      border: '1px solid #FDE68A',
                      borderRadius: '9999px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {connectingPlatform === selectedCard.key ? 'Redirecting...' : 'Grant Access'}
                  </button>
                </div>
              )}

              {/* Primary KPI Grid */}
              {snapshot && (
                <>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                      gap: '12px',
                      marginTop: '18px',
                      paddingTop: '18px',
                      borderTop: '1px solid #F1F5F9',
                    }}
                  >
                    <div style={{ padding: '12px 14px', borderRadius: '14px', backgroundColor: '#F8FAFC' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                        <Users size={13} color="#0052FF" />
                        <span>{selectedCard.key === 'youtube' ? 'Subscribers' : 'Followers'}</span>
                      </div>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', marginTop: '4px', letterSpacing: '-0.02em' }}>
                        {formatCompactNumber(snapshot.followers)}
                      </div>
                    </div>

                    <div style={{ padding: '12px 14px', borderRadius: '14px', backgroundColor: '#F8FAFC' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                        <Eye size={13} color="#0052FF" />
                        <span>{selectedCard.key === 'instagram' ? '30d Reach' : 'Impressions / Views'}</span>
                      </div>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', marginTop: '4px', letterSpacing: '-0.02em' }}>
                        {formatCompactNumber(
                          snapshot.engagementMetrics.reach30d ??
                            snapshot.engagementMetrics.impressions30d ??
                            snapshot.totalViews
                        )}
                      </div>
                    </div>

                    <div style={{ padding: '12px 14px', borderRadius: '14px', backgroundColor: '#EFF6FF' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#1E40AF', fontWeight: 700 }}>
                        <TrendingUp size={13} color="#0052FF" />
                        <span>Engagement Rate</span>
                      </div>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#0052FF', marginTop: '4px', letterSpacing: '-0.02em' }}>
                        {snapshot.engagementMetrics.engagementRate.toFixed(2)}%
                      </div>
                    </div>

                    <div style={{ padding: '12px 14px', borderRadius: '14px', backgroundColor: '#F8FAFC' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                        <BarChart3 size={13} color="#0052FF" />
                        <span>Published Posts</span>
                      </div>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', marginTop: '4px', letterSpacing: '-0.02em' }}>
                        {snapshot.contentCount ?? recentItems.length}
                      </div>
                    </div>
                  </div>

                  {/* Secondary Engagement Breakdown */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                      gap: '12px',
                      marginTop: '14px',
                      paddingTop: '14px',
                      borderTop: '1px solid #F1F5F9',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                        <Heart size={12} color="#DB2777" />
                        <span>Total Likes</span>
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                        {formatCompactNumber(derivedTotalLikes)}
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                        <MessageCircle size={12} color="#0052FF" />
                        <span>Total Comments</span>
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                        {formatCompactNumber(derivedTotalComments)}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                        Avg Likes / Post
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                        {formatCompactNumber(avgLikesPerPost)}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                        Avg Comments / Post
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                        {formatCompactNumber(avgCommentsPerPost)}
                      </div>
                    </div>

                    {derivedTotalShares > 0 && (
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                          <Share2 size={12} color="#059669" />
                          <span>Total Shares</span>
                        </div>
                        <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                          {formatCompactNumber(derivedTotalShares)}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Content Format Breakdown + Post Performance */}
        {snapshot && hasConnection && (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '22px',
              border: '1px solid rgba(241, 245, 249, 0.95)',
              padding: '22px',
              boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
            }}
          >
            {formatRows.length > 0 && (
              <div>
                <h3 style={{ fontSize: '14.5px', fontWeight: 800, color: '#0F172A', margin: '0 0 12px 0' }}>
                  Content Format Breakdown
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
                  {formatRows.map((row) => {
                    const avgEr = row.count > 0 ? row.erSum / row.count : 0;
                    const sharePct = Math.round((row.count / recentItems.length) * 100);
                    return (
                      <div key={row.label} style={{ padding: '10px 12px', borderRadius: '14px', backgroundColor: '#F8FAFC' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700, color: '#0F172A' }}>
                          <span>{row.label}</span>
                          <span style={{ color: '#0052FF' }}>{avgEr.toFixed(2)}% ER</span>
                        </div>
                        <div style={{ width: '100%', height: '6px', backgroundColor: '#E2E8F0', borderRadius: '999px', marginTop: '8px', overflow: 'hidden' }}>
                          <div style={{ width: `${sharePct}%`, height: '100%', backgroundColor: '#0052FF', borderRadius: '999px' }} />
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '6px', fontWeight: 600 }}>
                          {row.count} {row.count === 1 ? 'post' : 'posts'} ({sharePct}%)
                          {row.viewsSum > 0 ? ` · ${formatCompactNumber(row.viewsSum)} views` : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div style={{ borderTop: formatRows.length > 0 ? '1px solid #F1F5F9' : 'none', paddingTop: formatRows.length > 0 ? '16px' : 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <h3 style={{ fontSize: '14.5px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                  Post &amp; Reel Performance ({recentItems.length})
                </h3>
                <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                  Synced {new Date(snapshot.syncedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {recentItems.length === 0 ? (
                <div style={{ fontSize: '12.5px', color: '#64748B', padding: '12px 0' }}>
                  No recent posts returned yet for this account. Insights sync automatically once posts are published.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {recentItems.map((item, idx) => (
                    <div
                      key={`${item.platform}-${item.id}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '12px 0',
                        borderBottom: idx < recentItems.length - 1 ? '1px solid #F1F5F9' : 'none',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '200px', flex: 1 }}>
                        {item.thumbnailUrl && (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            style={{ width: '44px', height: '44px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0, border: '1px solid #E2E8F0' }}
                          />
                        )}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#0052FF', textTransform: 'uppercase' }}>
                              {item.mediaType || 'Post'}
                            </span>
                            <span style={{ color: '#CBD5E1' }}>•</span>
                            <span style={{ fontSize: '11px', color: '#64748B' }}>
                              {new Date(item.publishedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                          </div>
                          {item.url ? (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                fontSize: '13px',
                                fontWeight: 600,
                                color: '#0F172A',
                                textDecoration: 'none',
                                marginTop: '2px',
                                maxWidth: '100%',
                              }}
                            >
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                              <ExternalLink size={12} color="#94A3B8" style={{ flexShrink: 0 }} />
                            </a>
                          ) : (
                            <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A', marginTop: '2px' }}>
                              {item.title}
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '12px', color: '#475569', fontWeight: 600, flexWrap: 'wrap' }}>
                        {item.views > 0 && <span>{formatCompactNumber(item.views)} views</span>}
                        <span>{formatCompactNumber(item.likes)} likes</span>
                        <span>{formatCompactNumber(item.comments)} comments</span>
                        {item.shares > 0 && <span>{formatCompactNumber(item.shares)} shares</span>}
                        <span style={{ color: '#0052FF', fontWeight: 800 }}>{item.engagementRate}% ER</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Connection & Scope Metadata Footer */}
            <div
              style={{
                borderTop: '1px solid #F1F5F9',
                paddingTop: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
                fontSize: '11.5px',
                color: '#64748B',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <ShieldCheck size={14} color="#059669" />
                <span>
                  {isDirectIg ? 'Direct Instagram Business Login' : 'Meta Graph API v21.0'}
                  {effectiveScopes.length > 0 ? ` · Scopes: ${effectiveScopes.join(', ')}` : ''}
                </span>
              </span>
              {snapshot.accountId && (
                <span style={{ fontFamily: 'monospace', fontSize: '11px' }}>ID: {snapshot.accountId}</span>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Clean Header Row */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '22px',
          border: '1px solid rgba(241, 245, 249, 0.95)',
          padding: '20px 22px',
          boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ minWidth: '220px', flex: 1 }}>
            <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>
              Social Channels
            </h2>
            <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0', lineHeight: 1.45 }}>
              Connect Instagram or Facebook Pages to verify live reach and unlock campaign matching.
            </p>
          </div>

          {syncingPlatform !== null ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 600,
                color: '#0052FF',
                whiteSpace: 'nowrap',
              }}
            >
              <RefreshCw size={13} strokeWidth={2.2} className="animate-spin" />
              <span>Syncing live metrics...</span>
            </span>
          ) : linkedProviders.some(
              (p) => !PLATFORM_CARDS.find((card) => card.key === p)?.comingSoon
            ) ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 600,
                color: '#15803D',
                whiteSpace: 'nowrap',
              }}
            >
              <CheckCircle2 size={14} strokeWidth={2.2} />
              <span>Auto-sync active</span>
            </span>
          ) : null}
        </div>

        {/* Inline Status Notice (clean text + icon, no heavy card) */}
        {bannerMessage && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              fontSize: '12.5px',
              fontWeight: 600,
              color:
                bannerMessage.type === 'error'
                  ? '#DC2626'
                  : bannerMessage.type === 'success'
                    ? '#059669'
                    : '#0052FF',
              paddingTop: '2px',
            }}
          >
            {bannerMessage.type === 'success' ? (
              <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
            ) : (
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
            )}
            <span>{bannerMessage.text}</span>
          </div>
        )}

        {!isLoaded ? (
          <SocialAccountsSkeleton count={3} />
        ) : !isSignedIn ? (
          <div style={{ fontSize: '13px', color: '#64748B', padding: '8px 0' }}>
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
              const hasConnection = card.comingSoon ? false : Boolean(linkedAccount) || isDirectMetaLinked;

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

              const connectedHandle = card.comingSoon
                ? null
                : snapshot?.handle && snapshot.handle !== 'Not connected'
                  ? snapshot.handle
                  : linkedAccount?.username || linkedAccount?.emailAddress || null;

              return (
                <div
                  key={card.key}
                  onClick={() => {
                    if (!card.comingSoon) {
                      openChannelInsights(card.key, hasConnection, Boolean(snapshot));
                    }
                  }}
                  style={{
                    borderRadius: '18px',
                    border: isConnected ? '1px solid #DBEAFE' : '1px solid #F1F5F9',
                    padding: '16px 18px',
                    backgroundColor: '#FFFFFF',
                    boxShadow: '0 2px 12px rgba(15, 23, 42, 0.03)',
                    opacity: card.comingSoon ? 0.78 : 1,
                    cursor: card.comingSoon ? 'default' : 'pointer',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    {/* Left: Brand Icon + Channel Title & Clean Inline Status */}
                    <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flex: '1 1 230px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '14px',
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

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A', letterSpacing: '-0.01em' }}>
                            {card.title}
                          </span>
                          {card.comingSoon ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 600, color: '#64748B' }}>
                              <Clock size={12} />
                              <span>Coming soon</span>
                            </span>
                          ) : !hasConnection ? (
                            <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#94A3B8' }}>
                              Not linked
                            </span>
                          ) : isNotLinkedPageOrIg || needsReauth ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700, color: '#D97706' }}>
                              <AlertCircle size={13} />
                              <span>{isNotLinkedPageOrIg ? 'Setup required' : 'Permissions needed'}</span>
                            </span>
                          ) : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700, color: '#059669' }}>
                              <CheckCircle2 size={13} strokeWidth={2.4} />
                              <span>Connected</span>
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '3px', lineHeight: 1.4 }}>
                          {hasConnection && connectedHandle ? (
                            <>
                              <span style={{ color: '#0F172A', fontWeight: 600 }}>
                                {connectedHandle.startsWith('@') || connectedHandle.includes(' ')
                                  ? connectedHandle
                                  : `@${connectedHandle}`}
                              </span>
                              <span> · {card.subtitle}</span>
                            </>
                          ) : (
                            card.subtitle
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Clean Pill Actions */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}
                    >
                      {card.comingSoon ? (
                        <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#94A3B8' }}>
                          Pending approval
                        </span>
                      ) : !hasConnection ? (
                        <button
                          type="button"
                          onClick={() => handleConnect(card.key)}
                          disabled={connectingPlatform !== null}
                          style={{
                            padding: '8px 20px',
                            backgroundColor: '#0052FF',
                            color: '#FFFFFF',
                            border: 'none',
                            borderRadius: '9999px',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: connectingPlatform !== null ? 'not-allowed' : 'pointer',
                            boxShadow: '0 4px 12px rgba(0, 82, 255, 0.18)',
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
                                padding: '7px 14px',
                                backgroundColor: '#FFFBEB',
                                color: '#B45309',
                                border: '1px solid #FDE68A',
                                borderRadius: '9999px',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: connectingPlatform !== null ? 'not-allowed' : 'pointer',
                              }}
                            >
                              {connectingPlatform === card.key
                                ? 'Redirecting...'
                                : 'Grant Access'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openChannelInsights(card.key, hasConnection, Boolean(snapshot))}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '7px 14px',
                              backgroundColor: '#EFF6FF',
                              color: '#0052FF',
                              border: 'none',
                              borderRadius: '9999px',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <span>View Insights</span>
                            <ChevronRight size={13} strokeWidth={2.4} />
                          </button>

                          {isDirectMetaLinked && (card.key === 'facebook' || card.key === 'instagram') && (
                            <button
                              type="button"
                              onClick={() => handleDisconnectPlatform(card.key as 'facebook' | 'instagram', isDirectIg)}
                              disabled={syncingPlatform !== null}
                              style={{
                                padding: '7px 12px',
                                backgroundColor: 'transparent',
                                color: '#64748B',
                                border: '1px solid #E2E8F0',
                                borderRadius: '9999px',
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
                          gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                          gap: '10px',
                          marginTop: '14px',
                          paddingTop: '14px',
                          borderTop: '1px solid #F1F5F9',
                        }}
                      >
                        <Skeleton width="100%" height="36px" borderRadius="10px" />
                        <Skeleton width="100%" height="36px" borderRadius="10px" />
                        <Skeleton width="100%" height="36px" borderRadius="10px" />
                      </div>
                    )}

                  {/* Live Normalized Metrics Row */}
                  {snapshot && (snapshot.followers > 0 || snapshot.totalViews > 0 || snapshot.status === 'connected') && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                        gap: '12px',
                        marginTop: '14px',
                        paddingTop: '14px',
                        borderTop: '1px solid #F1F5F9',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                          {card.key === 'youtube' ? 'Subscribers' : 'Followers'}
                        </div>
                        <div style={{ fontSize: '16px', fontWeight: 800, color: '#0F172A', marginTop: '2px', letterSpacing: '-0.02em' }}>
                          {formatCompactNumber(snapshot.followers)}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                          {card.key === 'instagram' ? '30d Reach' : 'Total Views'}
                        </div>
                        <div style={{ fontSize: '16px', fontWeight: 800, color: '#0F172A', marginTop: '2px', letterSpacing: '-0.02em' }}>
                          {formatCompactNumber(
                            snapshot.engagementMetrics.reach30d ?? snapshot.totalViews
                          )}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                          Engagement Rate
                        </div>
                        <div style={{ fontSize: '16px', fontWeight: 800, color: '#0052FF', marginTop: '2px', letterSpacing: '-0.02em' }}>
                          {snapshot.engagementMetrics.engagementRate.toFixed(2)}%
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                          Last Synced
                        </div>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: '#475569', marginTop: '4px' }}>
                          {new Date(snapshot.syncedAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Inline Setup Hint or Warning (clean text + icon) */}
                  {(snapshot?.warning || snapshot?.errorMessage) && (
                    <div
                      style={{
                        marginTop: '12px',
                        paddingTop: '10px',
                        borderTop: '1px solid #F1F5F9',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        flexWrap: 'wrap',
                        fontSize: '12px',
                        color: snapshot.status === 'error' ? '#DC2626' : '#B45309',
                        fontWeight: 600,
                      }}
                    >
                      <AlertCircle size={14} style={{ flexShrink: 0 }} />
                      <span>{snapshot.errorMessage || snapshot.warning}</span>
                      {isConnected && !needsReauth && (
                        <button
                          type="button"
                          onClick={() =>
                            handleReauthorize(card.key, linkedAccount, card.requiredScopes)
                          }
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#0052FF',
                            fontWeight: 700,
                            textDecoration: 'underline',
                            cursor: 'pointer',
                            fontSize: '12px',
                            padding: 0,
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
      </div>

      {/* Recent Synced Content Feed */}
      {recentFeed.length > 0 && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '22px',
            border: '1px solid rgba(241, 245, 249, 0.95)',
            padding: '20px 22px',
            boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
          }}
        >
          <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', margin: '0 0 12px 0', letterSpacing: '-0.01em' }}>
            Recent Synced Posts
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {recentFeed.map((item, idx) => (
              <div
                key={`${item.platform}-${item.id}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '11px 0',
                  borderBottom: idx < recentFeed.length - 1 ? '1px solid #F1F5F9' : 'none',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 0, flex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#0052FF', flexShrink: 0 }}>
                    {item.platform}
                  </span>
                  <span style={{ color: '#CBD5E1' }}>•</span>
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: '#0F172A',
                        textDecoration: 'none',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                      <ExternalLink size={12} color="#94A3B8" style={{ flexShrink: 0 }} />
                    </a>
                  ) : (
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>
                      {item.title}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {item.views > 0 ? `${formatCompactNumber(item.views)} views · ` : ''}
                  {formatCompactNumber(item.likes)} likes · {formatCompactNumber(item.comments)} comments ·{' '}
                  <span style={{ color: '#0052FF', fontWeight: 700 }}>{item.engagementRate}% ER</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
