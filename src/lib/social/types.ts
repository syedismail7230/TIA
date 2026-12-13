export type SupportedSocialProvider = 'youtube' | 'facebook' | 'instagram' | 'x';

export type ClerkStrategyName =
  | 'oauth_google'
  | 'oauth_facebook'
  | 'oauth_instagram'
  | 'oauth_x';

export interface NormalizedContentItem {
  id: string;
  platform: SupportedSocialProvider;
  title: string;
  url?: string;
  thumbnailUrl?: string;
  publishedAt: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  engagementRate: number;
  mediaType?: string;
}

export interface DailyReachPoint {
  date: string;
  reach: number;
}

export interface EngagementMetricsSummary {
  engagementRate: number;
  likes?: number;
  comments?: number;
  shares?: number;
  estimatedMinutesWatched?: number;
  averageViewDuration?: number;
  subscribersGained?: number;
  reach30d?: number;
  impressions30d?: number;
  dailyReach?: DailyReachPoint[];
}

export interface NormalizedSocialAnalytics {
  platform: SupportedSocialProvider;
  status: 'connected' | 'pending_review' | 'needs_reauthorization' | 'not_connected' | 'not_linked' | 'error';
  accountId?: string;
  handle: string;
  displayName?: string;
  profileUrl?: string;
  profileImageUrl?: string;
  followers: number;
  totalViews: number;
  contentCount?: number;
  engagementMetrics: EngagementMetricsSummary;
  recentContent: NormalizedContentItem[];
  grantedScopes: string[];
  requiredScopes?: string[];
  syncedAt: string;
  persisted?: boolean;
  warning?: string;
  errorCode?: string;
  errorMessage?: string;
  metadata?: Record<string, unknown>;
}

export interface MetaAnalyticsBundle {
  platform: 'meta';
  facebook: NormalizedSocialAnalytics;
  instagram: NormalizedSocialAnalytics;
  pagesCount: number;
  syncedAt: string;
}

export interface SyncAllResult {
  syncedAt: string;
  linkedProviders: SupportedSocialProvider[];
  results: {
    youtube?: NormalizedSocialAnalytics;
    facebook?: NormalizedSocialAnalytics;
    instagram?: NormalizedSocialAnalytics;
    x?: NormalizedSocialAnalytics;
  };
  errors: Array<{
    platform: SupportedSocialProvider | 'meta';
    code: string;
    message: string;
    needsReauthorization?: boolean;
  }>;
}
