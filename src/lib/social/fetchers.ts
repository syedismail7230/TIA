import { fetchWithTimeout } from '@/lib/http/fetch-with-timeout';
import { circuitBreakers } from '@/lib/resilience/circuit-breaker';
import type { OAuthProvider } from '@clerk/shared/types';
import { getClerkOAuthToken, SocialTokenError } from './clerk-tokens';
import {
  getStoredDirectInstagramToken,
  INSTAGRAM_BUSINESS_REQUIRED_SCOPES,
} from './instagram-oauth';
import {
  META_REQUIRED_SCOPES,
  X_REQUIRED_SCOPES,
  YOUTUBE_REQUIRED_SCOPES,
} from './scopes';
import type {
  MetaAnalyticsBundle,
  NormalizedContentItem,
  NormalizedSocialAnalytics,
  SupportedSocialProvider,
} from './types';

function toInt(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num) : 0;
}

function toFloat(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? num : 0;
}

function formatIsoDateDaysAgo(daysAgo: number): string {
  const date = new Date(Date.now() - daysAgo * 86_400_000);
  return date.toISOString().slice(0, 10);
}

function computeContentEngagementRate(
  items: NormalizedContentItem[],
  followersFallback: number
): number {
  if (items.length === 0) return 0;
  const rates = items.map((item) => {
    const interactions = item.likes + item.comments + item.shares;
    const denominator = item.views > 0 ? item.views : Math.max(followersFallback, 1);
    return (interactions / denominator) * 100;
  });
  const avg = rates.reduce((sum, r) => sum + r, 0) / rates.length;
  return Number(avg.toFixed(2));
}

async function fetchJsonSafe<T>(
  url: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T | null; rawText: string }> {
  const breaker = url.includes('googleapis.com') ? circuitBreakers.youtubeApi : circuitBreakers.metaApi;
  const response = await breaker.execute((signal) =>
    fetchWithTimeout(
      url,
      {
        ...init,
        signal,
        cache: 'no-store',
      },
      9000
    )
  );
  const rawText = await response.text();
  let data: T | null = null;
  try {
    data = rawText ? (JSON.parse(rawText) as T) : null;
  } catch {
    data = null;
  }
  return {
    ok: response.ok,
    status: response.status,
    data,
    rawText,
  };
}

function buildErrorSnapshot(
  platform: SupportedSocialProvider,
  err: unknown,
  requiredScopes?: readonly string[]
): NormalizedSocialAnalytics {
  const now = new Date().toISOString();
  if (err instanceof SocialTokenError) {
    return {
      platform,
      status:
        err.code === 'NOT_CONNECTED'
          ? 'not_connected'
          : err.code === 'MISSING_SCOPES'
            ? 'needs_reauthorization'
            : 'error',
      handle: 'Not connected',
      followers: 0,
      totalViews: 0,
      engagementMetrics: { engagementRate: 0 },
      recentContent: [],
      grantedScopes: [],
      requiredScopes: requiredScopes ? [...requiredScopes] : undefined,
      syncedAt: now,
      errorCode: err.code,
      errorMessage: err.message,
    };
  }

  const message =
    err instanceof Error ? err.message : 'Unexpected upstream analytics error.';
  return {
    platform,
    status: 'error',
    handle: 'Sync error',
    followers: 0,
    totalViews: 0,
    engagementMetrics: { engagementRate: 0 },
    recentContent: [],
    grantedScopes: [],
    requiredScopes: requiredScopes ? [...requiredScopes] : undefined,
    syncedAt: now,
    errorCode: 'UPSTREAM_ERROR',
    errorMessage: message,
  };
}

// ---------------------------------------------------------------------------
// 1. YOUTUBE (Google OAuth -> YouTube Data API v3 + YouTube Analytics API v2)
// ---------------------------------------------------------------------------

interface YouTubeChannelsResponse {
  items?: Array<{
    id: string;
    snippet?: {
      title?: string;
      customUrl?: string;
      thumbnails?: { default?: { url?: string }; medium?: { url?: string } };
    };
    statistics?: {
      viewCount?: string;
      subscriberCount?: string;
      videoCount?: string;
    };
    contentDetails?: {
      relatedPlaylists?: { uploads?: string };
    };
  }>;
  error?: { code?: number; message?: string; status?: string };
}

interface YouTubePlaylistResponse {
  items?: Array<{
    contentDetails?: { videoId?: string };
  }>;
}

interface YouTubeSearchResponse {
  items?: Array<{
    id?: { videoId?: string };
  }>;
}

interface YouTubeVideosResponse {
  items?: Array<{
    id: string;
    snippet?: {
      title?: string;
      publishedAt?: string;
      thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
    };
    statistics?: {
      viewCount?: string;
      likeCount?: string;
      commentCount?: string;
    };
  }>;
}

interface YouTubeAnalyticsResponse {
  columnHeaders?: Array<{ name: string }>;
  rows?: Array<Array<string | number>>;
  error?: { code?: number; message?: string; status?: string };
}

export async function fetchYouTubeAnalytics(
  userId: string
): Promise<NormalizedSocialAnalytics> {
  const syncedAt = new Date().toISOString();

  let tokenInfo;
  try {
    tokenInfo = await getClerkOAuthToken({
      userId,
      provider: 'google',
      fallbackProviders: ['oauth_google' as OAuthProvider],
      logicalPlatform: 'youtube',
      requiredScopes: YOUTUBE_REQUIRED_SCOPES,
    });
  } catch (err) {
    return buildErrorSnapshot('youtube', err, YOUTUBE_REQUIRED_SCOPES);
  }

  const headers = {
    Authorization: `Bearer ${tokenInfo.token}`,
    Accept: 'application/json',
  };

  // Query YouTube Data API v3 channel info
  const channelRes = await fetchJsonSafe<YouTubeChannelsResponse>(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true',
    { headers }
  );

  if (!channelRes.ok) {
    const apiMsg = channelRes.data?.error?.message || channelRes.rawText;
    const isScopeError =
      channelRes.status === 401 ||
      channelRes.status === 403 ||
      /insufficient|scope|permission|unauthorized/i.test(apiMsg);

    return {
      platform: 'youtube',
      status: isScopeError ? 'needs_reauthorization' : 'error',
      handle: 'Google connected',
      followers: 0,
      totalViews: 0,
      engagementMetrics: { engagementRate: 0 },
      recentContent: [],
      grantedScopes: tokenInfo.scopes,
      requiredScopes: [...YOUTUBE_REQUIRED_SCOPES],
      syncedAt,
      errorCode: isScopeError ? 'MISSING_SCOPES' : `YOUTUBE_${channelRes.status}`,
      errorMessage: isScopeError
        ? 'YouTube Analytics & Data permissions are required. Click "Reauthorize / Grant Analytics Access".'
        : `YouTube Data API error (${channelRes.status}): ${apiMsg}`,
    };
  }

  const channel = channelRes.data?.items?.[0];
  if (!channel) {
    return {
      platform: 'youtube',
      status: 'not_linked',
      handle: 'No YouTube channel',
      followers: 0,
      totalViews: 0,
      engagementMetrics: { engagementRate: 0 },
      recentContent: [],
      grantedScopes: tokenInfo.scopes,
      requiredScopes: [...YOUTUBE_REQUIRED_SCOPES],
      syncedAt,
      errorCode: 'NO_CHANNEL',
      errorMessage:
        'The linked Google account does not have an active YouTube channel.',
    };
  }

  const followers = toInt(channel.statistics?.subscriberCount);
  const totalViews = toInt(channel.statistics?.viewCount);
  const contentCount = toInt(channel.statistics?.videoCount);
  const handle =
    channel.snippet?.customUrl || channel.snippet?.title || channel.id;
  const profileImageUrl =
    channel.snippet?.thumbnails?.medium?.url ||
    channel.snippet?.thumbnails?.default?.url;

  // Discover recent video IDs via uploads playlist (fast, quota-light) or fallback to search?forMine=true
  let videoIds: string[] = [];
  const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads;
  if (uploadsPlaylistId) {
    const playlistRes = await fetchJsonSafe<YouTubePlaylistResponse>(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&playlistId=${encodeURIComponent(
        uploadsPlaylistId
      )}&maxResults=8`,
      { headers }
    );
    videoIds = (playlistRes.data?.items ?? [])
      .map((item) => item.contentDetails?.videoId)
      .filter((id): id is string => Boolean(id));
  }

  if (videoIds.length === 0) {
    const searchRes = await fetchJsonSafe<YouTubeSearchResponse>(
      'https://www.googleapis.com/youtube/v3/search?part=snippet&forMine=true&type=video&order=date&maxResults=8',
      { headers }
    );
    videoIds = (searchRes.data?.items ?? [])
      .map((item) => item.id?.videoId)
      .filter((id): id is string => Boolean(id));
  }

  let recentContent: NormalizedContentItem[] = [];
  if (videoIds.length > 0) {
    const videosRes = await fetchJsonSafe<YouTubeVideosResponse>(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(
        videoIds.join(',')
      )}`,
      { headers }
    );
    recentContent = (videosRes.data?.items ?? []).map((video) => {
      const views = toInt(video.statistics?.viewCount);
      const likes = toInt(video.statistics?.likeCount);
      const comments = toInt(video.statistics?.commentCount);
      const er =
        views > 0
          ? Number((((likes + comments) / views) * 100).toFixed(2))
          : 0;
      return {
        id: video.id,
        platform: 'youtube',
        title: video.snippet?.title || 'Untitled Video',
        url: `https://www.youtube.com/watch?v=${video.id}`,
        thumbnailUrl:
          video.snippet?.thumbnails?.medium?.url ||
          video.snippet?.thumbnails?.default?.url,
        publishedAt: video.snippet?.publishedAt || syncedAt,
        views,
        likes,
        comments,
        shares: 0,
        engagementRate: er,
        mediaType: 'VIDEO',
      };
    });
  }

  // Query YouTube Analytics API v2 for the last 30 days
  const startDate = formatIsoDateDaysAgo(30);
  const endDate = formatIsoDateDaysAgo(0);
  const analyticsRes = await fetchJsonSafe<YouTubeAnalyticsResponse>(
    `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}&metrics=views,estimatedMinutesWatched,averageViewDuration,subscribersGained`,
    { headers }
  );

  let views30d: number | undefined;
  let estimatedMinutesWatched: number | undefined;
  let averageViewDuration: number | undefined;
  let subscribersGained: number | undefined;
  let warning: string | undefined;
  let status: NormalizedSocialAnalytics['status'] = 'connected';

  if (analyticsRes.ok && analyticsRes.data?.rows?.length) {
    const colNames = (analyticsRes.data.columnHeaders ?? []).map((h) => h.name);
    const row = analyticsRes.data.rows[0] ?? [];
    const getMetric = (name: string): number => {
      const idx = colNames.indexOf(name);
      return idx >= 0 ? toFloat(row[idx]) : 0;
    };
    views30d = toInt(getMetric('views'));
    estimatedMinutesWatched = toInt(getMetric('estimatedMinutesWatched'));
    averageViewDuration = Math.round(getMetric('averageViewDuration'));
    subscribersGained = toInt(getMetric('subscribersGained'));
  } else if (!analyticsRes.ok) {
    const msg = analyticsRes.data?.error?.message || analyticsRes.rawText;
    if (analyticsRes.status === 401 || analyticsRes.status === 403) {
      status = 'needs_reauthorization';
      warning =
        'Channel stats synced, but YouTube Analytics API (30d watch time) needs yt-analytics.readonly permission.';
    } else {
      warning = `YouTube Analytics 30d report unavailable: ${msg}`;
    }
  }

  const totalLikes = recentContent.reduce((sum, item) => sum + item.likes, 0);
  const totalComments = recentContent.reduce((sum, item) => sum + item.comments, 0);

  return {
    platform: 'youtube',
    status,
    accountId: channel.id,
    handle,
    displayName: channel.snippet?.title,
    profileUrl: channel.snippet?.customUrl
      ? `https://www.youtube.com/${channel.snippet.customUrl}`
      : `https://www.youtube.com/channel/${channel.id}`,
    profileImageUrl,
    followers,
    totalViews,
    contentCount,
    engagementMetrics: {
      engagementRate: computeContentEngagementRate(recentContent, followers),
      likes: totalLikes,
      comments: totalComments,
      estimatedMinutesWatched,
      averageViewDuration,
      subscribersGained,
      impressions30d: views30d,
    },
    recentContent,
    grantedScopes: tokenInfo.scopes,
    requiredScopes: [...YOUTUBE_REQUIRED_SCOPES],
    syncedAt,
    warning,
    metadata: {
      channelId: channel.id,
      views30d,
      analyticsWindow: { startDate, endDate },
    },
  };
}

// ---------------------------------------------------------------------------
// 2. META (Facebook Pages + Instagram Business / Creator via Graph API v21.0)
// ---------------------------------------------------------------------------

interface MetaPageAccount {
  id: string;
  name?: string;
  username?: string;
  link?: string;
  access_token?: string;
  fan_count?: number;
  followers_count?: number;
  picture?: { data?: { url?: string } };
  instagram_business_account?: {
    id: string;
    username?: string;
    name?: string;
    profile_picture_url?: string;
    followers_count?: number;
    media_count?: number;
  };
}

interface MetaAccountsResponse {
  data?: MetaPageAccount[];
  error?: { message?: string; code?: number; type?: string };
}

interface MetaPagePostsResponse {
  data?: Array<{
    id: string;
    message?: string;
    created_time?: string;
    permalink_url?: string;
    shares?: { count?: number };
    likes?: { summary?: { total_count?: number } };
    comments?: { summary?: { total_count?: number } };
  }>;
}

interface MetaIgInsightsResponse {
  data?: Array<{
    name: string;
    values?: Array<{ value?: number; end_time?: string }>;
  }>;
  error?: { message?: string; code?: number };
}

function extractDailyReachSeries(
  values?: Array<{ value?: number; end_time?: string }>
): { reach30d: number; dailyReach: Array<{ date: string; reach: number }> } {
  if (!Array.isArray(values) || values.length === 0) {
    return { reach30d: 0, dailyReach: [] };
  }
  const now = Date.now();
  const dailyReach = values
    .map((entry, idx) => {
      const reach = toInt(entry.value);
      const fallbackDate = new Date(
        now - (values.length - 1 - idx) * 86_400_000
      ).toISOString();
      const rawDate = entry.end_time ? new Date(entry.end_time) : null;
      const date =
        rawDate && !Number.isNaN(rawDate.getTime())
          ? rawDate.toISOString()
          : fallbackDate;
      return { date, reach };
    })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const reach30d = dailyReach.reduce((sum, pt) => sum + pt.reach, 0);
  return { reach30d, dailyReach };
}

interface MetaIgMediaResponse {
  data?: Array<{
    id: string;
    caption?: string;
    like_count?: number;
    comments_count?: number;
    media_type?: string;
    permalink?: string;
    thumbnail_url?: string;
    media_url?: string;
    timestamp?: string;
  }>;
  error?: { message?: string; code?: number };
}

interface InstagramDirectMeResponse {
  id?: string;
  user_id?: string;
  username?: string;
  name?: string;
  profile_picture_url?: string;
  followers_count?: number;
  follows_count?: number;
  media_count?: number;
  error?: { message?: string; code?: number };
}

function mapInstagramMediaItems(
  items: NonNullable<MetaIgMediaResponse['data']>,
  followers: number,
  syncedAt: string
): NormalizedContentItem[] {
  return items.map((m) => {
    const likes = toInt(m.like_count);
    const comments = toInt(m.comments_count);
    const er =
      followers > 0
        ? Number((((likes + comments) / followers) * 100).toFixed(2))
        : 0;
    return {
      id: m.id,
      platform: 'instagram',
      title: (m.caption || `Instagram ${m.media_type || 'Post'}`).slice(0, 120),
      url: m.permalink,
      thumbnailUrl: m.thumbnail_url || m.media_url,
      publishedAt: m.timestamp || syncedAt,
      views: 0,
      likes,
      comments,
      shares: 0,
      engagementRate: er,
      mediaType: m.media_type || 'POST',
    };
  });
}

export async function fetchDirectInstagramAnalytics(
  userId: string
): Promise<NormalizedSocialAnalytics> {
  const syncedAt = new Date().toISOString();
  const directIg = await getStoredDirectInstagramToken(userId);

  // If no standalone Instagram Login token exists, fall back to Meta Page-linked IG discovery
  if (!directIg?.accessToken) {
    const bundle = await fetchMetaAnalytics(userId);
    return bundle.instagram;
  }

  const encodedToken = encodeURIComponent(directIg.accessToken);
  const meUrl =
    `https://graph.instagram.com/v21.0/me` +
    `?fields=id,user_id,username,name,profile_picture_url,followers_count,follows_count,media_count` +
    `&access_token=${encodedToken}`;

  const meRes = await fetchJsonSafe<InstagramDirectMeResponse>(meUrl);

  if (!meRes.ok || meRes.data?.error || (!meRes.data?.id && !meRes.data?.user_id)) {
    const msg =
      meRes.data?.error?.message ||
      meRes.rawText ||
      'Unable to query Instagram Graph API.';
    const isPermError =
      meRes.status === 401 ||
      meRes.status === 403 ||
      meRes.data?.error?.code === 190 ||
      meRes.data?.error?.code === 200 ||
      /permission|oauth|scope|access token/i.test(msg);

    return {
      platform: 'instagram',
      status: isPermError ? 'needs_reauthorization' : 'error',
      handle: directIg.accountName || 'Instagram connected',
      followers: 0,
      totalViews: 0,
      engagementMetrics: { engagementRate: 0 },
      recentContent: [],
      grantedScopes: directIg.scopes,
      requiredScopes: [...INSTAGRAM_BUSINESS_REQUIRED_SCOPES],
      syncedAt,
      errorCode: isPermError ? 'MISSING_SCOPES' : `IG_${meRes.status}`,
      errorMessage: msg,
    };
  }

  const igProfile = meRes.data;
  const igUserId = igProfile.user_id || igProfile.id || directIg.accountId || 'me';
  const followers = toInt(igProfile.followers_count);

  const mediaUrl =
    `https://graph.instagram.com/v21.0/me/media` +
    `?fields=id,caption,like_count,comments_count,media_type,permalink,thumbnail_url,media_url,timestamp` +
    `&limit=10&access_token=${encodedToken}`;

  const hasInsightsScope = directIg.scopes.some((s) =>
    s.toLowerCase().includes('manage_insights')
  );
  const sinceUnix = Math.floor((Date.now() - 28 * 86_400_000) / 1000);
  const untilUnix = Math.floor(Date.now() / 1000);

  const [mediaRes, insightsRes] = await Promise.all([
    fetchJsonSafe<MetaIgMediaResponse>(mediaUrl),
    hasInsightsScope
      ? fetchJsonSafe<MetaIgInsightsResponse>(
          `https://graph.instagram.com/v21.0/${encodeURIComponent(
            igUserId
          )}/insights?metric=reach&period=day&since=${sinceUnix}&until=${untilUnix}&access_token=${encodedToken}`
        )
      : Promise.resolve(null),
  ]);

  let reach30d = 0;
  let dailyReach: Array<{ date: string; reach: number }> = [];
  if (insightsRes?.ok && insightsRes.data?.data) {
    const reachMetric = insightsRes.data.data.find((m) => m.name === 'reach');
    const extracted = extractDailyReachSeries(reachMetric?.values);
    reach30d = extracted.reach30d;
    dailyReach = extracted.dailyReach;
  }

  let igMedia: NormalizedContentItem[] = [];
  let igWarning: string | undefined;
  if (mediaRes.ok && mediaRes.data?.data) {
    igMedia = mapInstagramMediaItems(mediaRes.data.data, followers, syncedAt);
  } else if (mediaRes.data?.error) {
    igWarning = mediaRes.data.error.message;
  }

  return {
    platform: 'instagram',
    status: 'connected',
    accountId: igUserId,
    handle: igProfile.username ? `@${igProfile.username}` : igUserId,
    displayName: igProfile.name,
    profileUrl: igProfile.username
      ? `https://www.instagram.com/${igProfile.username}/`
      : undefined,
    profileImageUrl: igProfile.profile_picture_url,
    followers,
    totalViews: reach30d || followers,
    contentCount: toInt(igProfile.media_count) || igMedia.length,
    engagementMetrics: {
      engagementRate: computeContentEngagementRate(igMedia, followers),
      likes: igMedia.reduce((s, item) => s + item.likes, 0),
      comments: igMedia.reduce((s, item) => s + item.comments, 0),
      reach30d: reach30d || undefined,
      dailyReach: dailyReach.length > 0 ? dailyReach : undefined,
    },
    recentContent: igMedia,
    grantedScopes: directIg.scopes,
    requiredScopes: [...INSTAGRAM_BUSINESS_REQUIRED_SCOPES],
    syncedAt,
    warning: igWarning,
    metadata: {
      authSource: 'instagram_direct',
      followsCount: toInt(igProfile.follows_count),
    },
  };
}

export async function fetchMetaAnalytics(
  userId: string
): Promise<MetaAnalyticsBundle> {
  const syncedAt = new Date().toISOString();

  let tokenInfo;
  try {
    tokenInfo = await getClerkOAuthToken({
      userId,
      provider: 'facebook',
      fallbackProviders: ['instagram', 'oauth_facebook' as OAuthProvider],
      logicalPlatform: 'facebook',
      requiredScopes: [],
    });
  } catch (err) {
    const fbErr = buildErrorSnapshot('facebook', err, META_REQUIRED_SCOPES);
    const igErr = buildErrorSnapshot('instagram', err, META_REQUIRED_SCOPES);
    return {
      platform: 'meta',
      facebook: fbErr,
      instagram: igErr,
      pagesCount: 0,
      syncedAt,
    };
  }

  const hasIgBasic = tokenInfo.scopes.some((s) => s.toLowerCase() === 'instagram_basic');
  const encodedToken = encodeURIComponent(tokenInfo.token);
  const pageFields = hasIgBasic
    ? 'id,name,username,link,access_token,picture{url},fan_count,followers_count,instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}'
    : 'id,name,username,link,access_token,picture{url},fan_count,followers_count';
  const accountsUrl =
    `https://graph.facebook.com/v21.0/me/accounts` +
    `?fields=${pageFields}` +
    `&access_token=${encodedToken}`;

  const pagesRes = await fetchJsonSafe<MetaAccountsResponse>(accountsUrl);

  if (!pagesRes.ok || pagesRes.data?.error) {
    const msg =
      pagesRes.data?.error?.message ||
      pagesRes.rawText ||
      'Unable to query Meta Graph API.';
    const isPermError =
      pagesRes.status === 401 ||
      pagesRes.status === 403 ||
      pagesRes.data?.error?.code === 190 ||
      pagesRes.data?.error?.code === 200 ||
      /permission|oauth|scope|access token/i.test(msg);

    const errSnapshot: Omit<NormalizedSocialAnalytics, 'platform'> = {
      status: isPermError ? 'needs_reauthorization' : 'error',
      handle: 'Meta connected',
      followers: 0,
      totalViews: 0,
      engagementMetrics: { engagementRate: 0 },
      recentContent: [],
      grantedScopes: tokenInfo.scopes,
      requiredScopes: [...META_REQUIRED_SCOPES],
      syncedAt,
      errorCode: isPermError ? 'MISSING_SCOPES' : `META_${pagesRes.status}`,
      errorMessage: msg,
    };

    return {
      platform: 'meta',
      facebook: { platform: 'facebook', ...errSnapshot },
      instagram: { platform: 'instagram', ...errSnapshot },
      pagesCount: 0,
      syncedAt,
    };
  }

  const pages = pagesRes.data?.data ?? [];

  if (pages.length === 0) {
    return {
      platform: 'meta',
      facebook: {
        platform: 'facebook',
        status: 'not_linked',
        handle: 'No Facebook Page found',
        followers: 0,
        totalViews: 0,
        engagementMetrics: { engagementRate: 0 },
        recentContent: [],
        grantedScopes: tokenInfo.scopes,
        requiredScopes: [...META_REQUIRED_SCOPES],
        syncedAt,
        errorCode: 'NO_FACEBOOK_PAGES',
        errorMessage:
          'No Facebook Pages were returned. Create or select a Facebook Page during Meta OAuth consent and grant pages_show_list.',
      },
      instagram: {
        platform: 'instagram',
        status: 'not_linked',
        handle: 'No linked Instagram Business account',
        followers: 0,
        totalViews: 0,
        engagementMetrics: { engagementRate: 0 },
        recentContent: [],
        grantedScopes: tokenInfo.scopes,
        requiredScopes: [...META_REQUIRED_SCOPES],
        syncedAt,
        errorCode: 'NO_IG_BUSINESS_LINKED',
        errorMessage:
          'No Instagram Business or Creator account is linked to a Facebook Page yet. Convert to a Professional account and connect it to your Facebook Page.',
      },
      pagesCount: 0,
      syncedAt,
    };
  }

  // Primary Facebook Page + aggregated follower count
  const primaryPage = pages[0];
  const fbFollowers = pages.reduce(
    (sum, p) => sum + toInt(p.followers_count ?? p.fan_count),
    0
  );
  const pageToken = primaryPage.access_token || tokenInfo.token;

  const hasReadEngagement = tokenInfo.scopes.some(
    (s) => s.toLowerCase() === 'pages_read_engagement'
  );
  let fbPosts: NormalizedContentItem[] = [];
  let fbWarning: string | undefined;
  let fbReach30d = 0;
  let fbDailyReach: Array<{ date: string; reach: number }> = [];

  if (hasReadEngagement) {
    const fbSinceUnix = Math.floor((Date.now() - 28 * 86_400_000) / 1000);
    const fbUntilUnix = Math.floor(Date.now() / 1000);
    const [fbPostsRes, fbInsightsRes] = await Promise.all([
      fetchJsonSafe<MetaPagePostsResponse>(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          primaryPage.id
        )}/posts?fields=id,message,created_time,permalink_url,shares,likes.summary(true),comments.summary(true)&limit=6&access_token=${encodeURIComponent(
          pageToken
        )}`
      ),
      fetchJsonSafe<MetaIgInsightsResponse>(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          primaryPage.id
        )}/insights?metric=page_impressions_unique&period=day&since=${fbSinceUnix}&until=${fbUntilUnix}&access_token=${encodeURIComponent(
          pageToken
        )}`
      ),
    ]);

    if (fbInsightsRes.ok && fbInsightsRes.data?.data) {
      const reachMetric = fbInsightsRes.data.data.find(
        (m) => m.name === 'page_impressions_unique'
      );
      const extracted = extractDailyReachSeries(reachMetric?.values);
      fbReach30d = extracted.reach30d;
      fbDailyReach = extracted.dailyReach;
    }

    if (fbPostsRes.ok && fbPostsRes.data?.data) {
      fbPosts = fbPostsRes.data.data.map((post) => {
        const likes = toInt(post.likes?.summary?.total_count);
        const comments = toInt(post.comments?.summary?.total_count);
        const shares = toInt(post.shares?.count);
        const er =
          fbFollowers > 0
            ? Number((((likes + comments + shares) / fbFollowers) * 100).toFixed(2))
            : 0;
        return {
          id: post.id,
          platform: 'facebook',
          title: (post.message || 'Facebook Page Post').slice(0, 120),
          url: post.permalink_url,
          publishedAt: post.created_time || syncedAt,
          views: 0,
          likes,
          comments,
          shares,
          engagementRate: er,
          mediaType: 'POST',
        };
      });
    } else if (!fbPostsRes.ok) {
      fbWarning = 'Facebook Page posts require pages_read_engagement approval.';
    }
  }

  const facebookAnalytics: NormalizedSocialAnalytics = {
    platform: 'facebook',
    status: 'connected',
    accountId: primaryPage.id,
    handle: primaryPage.username ? `@${primaryPage.username}` : primaryPage.name || primaryPage.id,
    displayName: primaryPage.name,
    profileUrl: primaryPage.link || `https://facebook.com/${primaryPage.id}`,
    profileImageUrl: primaryPage.picture?.data?.url,
    followers: fbFollowers,
    totalViews: fbReach30d || fbFollowers,
    contentCount: fbPosts.length,
    engagementMetrics: {
      engagementRate: computeContentEngagementRate(fbPosts, fbFollowers),
      likes: fbPosts.reduce((s, p) => s + p.likes, 0),
      comments: fbPosts.reduce((s, p) => s + p.comments, 0),
      shares: fbPosts.reduce((s, p) => s + p.shares, 0),
      reach30d: fbReach30d || undefined,
      dailyReach: fbDailyReach.length > 0 ? fbDailyReach : undefined,
    },
    recentContent: fbPosts,
    grantedScopes: tokenInfo.scopes,
    requiredScopes: [...META_REQUIRED_SCOPES],
    syncedAt,
    warning: fbWarning,
    metadata: {
      pages: pages.map((p) => ({
        id: p.id,
        name: p.name,
        followers: toInt(p.followers_count ?? p.fan_count),
        hasInstagramBusiness: Boolean(p.instagram_business_account?.id),
      })),
    },
  };

  // Discover linked Instagram Business/Creator accounts only when instagram_basic was granted
  const igPage = hasIgBasic
    ? pages.find((p) => Boolean(p.instagram_business_account?.id))
    : undefined;
  const igAccount = igPage?.instagram_business_account;

  if (!igAccount?.id) {
    return {
      platform: 'meta',
      facebook: facebookAnalytics,
      instagram: hasIgBasic
        ? {
            platform: 'instagram',
            status: 'not_linked',
            handle: 'Not linked to Facebook Page',
            followers: 0,
            totalViews: 0,
            engagementMetrics: { engagementRate: 0 },
            recentContent: [],
            grantedScopes: tokenInfo.scopes,
            requiredScopes: [...META_REQUIRED_SCOPES],
            syncedAt,
            errorCode: 'NO_IG_BUSINESS_LINKED',
            errorMessage:
              'Your Facebook Page is connected, but no Instagram Business or Creator account is linked to it. Link an Instagram Professional account to your Facebook Page to unlock Instagram analytics.',
          }
        : {
            platform: 'instagram',
            status: 'not_connected',
            handle: 'Not connected',
            followers: 0,
            totalViews: 0,
            engagementMetrics: { engagementRate: 0 },
            recentContent: [],
            grantedScopes: [],
            requiredScopes: [...INSTAGRAM_BUSINESS_REQUIRED_SCOPES],
            syncedAt,
            errorCode: 'NOT_CONNECTED',
            errorMessage: 'Connect Instagram Business / Creator directly via Instagram Login.',
          },
      pagesCount: pages.length,
      syncedAt,
    };
  }

  const igToken = igPage?.access_token || tokenInfo.token;
  const encodedIgToken = encodeURIComponent(igToken);
  const sinceUnix = Math.floor((Date.now() - 28 * 86_400_000) / 1000);
  const untilUnix = Math.floor(Date.now() / 1000);

  const [insightsRes, mediaRes] = await Promise.all([
    fetchJsonSafe<MetaIgInsightsResponse>(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(
        igAccount.id
      )}/insights?metric=reach,follower_count&period=day&since=${sinceUnix}&until=${untilUnix}&access_token=${encodedIgToken}`
    ),
    fetchJsonSafe<MetaIgMediaResponse>(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(
        igAccount.id
      )}/media?fields=id,caption,like_count,comments_count,media_type,permalink,thumbnail_url,media_url,timestamp&limit=10&access_token=${encodedIgToken}`
    ),
  ]);

  let reach30d = 0;
  let dailyReach: Array<{ date: string; reach: number }> = [];
  let igStatus: NormalizedSocialAnalytics['status'] = 'connected';
  let igWarning: string | undefined;

  if (insightsRes.ok && insightsRes.data?.data) {
    const reachMetric = insightsRes.data.data.find((m) => m.name === 'reach');
    const extracted = extractDailyReachSeries(reachMetric?.values);
    reach30d = extracted.reach30d;
    dailyReach = extracted.dailyReach;
  } else if (insightsRes.data?.error) {
    if (
      insightsRes.status === 401 ||
      insightsRes.status === 403 ||
      insightsRes.data.error.code === 200
    ) {
      igStatus = 'needs_reauthorization';
      igWarning =
        'Instagram insights require instagram_manage_insights permission. Click Reauthorize to grant insights access.';
    } else {
      igWarning = insightsRes.data.error.message;
    }
  }

  let igMedia: NormalizedContentItem[] = [];
  const igFollowers = toInt(igAccount.followers_count);

  if (mediaRes.ok && mediaRes.data?.data) {
    igMedia = mapInstagramMediaItems(mediaRes.data.data, igFollowers, syncedAt);
  } else if (mediaRes.data?.error && !igWarning) {
    igWarning = mediaRes.data.error.message;
  }

  const instagramAnalytics: NormalizedSocialAnalytics = {
    platform: 'instagram',
    status: igStatus,
    accountId: igAccount.id,
    handle: igAccount.username ? `@${igAccount.username}` : igAccount.id,
    displayName: igAccount.name,
    profileUrl: igAccount.username
      ? `https://www.instagram.com/${igAccount.username}/`
      : undefined,
    profileImageUrl: igAccount.profile_picture_url,
    followers: igFollowers,
    totalViews: reach30d || igFollowers,
    contentCount: toInt(igAccount.media_count) || igMedia.length,
    engagementMetrics: {
      engagementRate: computeContentEngagementRate(igMedia, igFollowers),
      likes: igMedia.reduce((s, item) => s + item.likes, 0),
      comments: igMedia.reduce((s, item) => s + item.comments, 0),
      reach30d: reach30d || undefined,
      dailyReach: dailyReach.length > 0 ? dailyReach : undefined,
    },
    recentContent: igMedia,
    grantedScopes: tokenInfo.scopes,
    requiredScopes: [...META_REQUIRED_SCOPES],
    syncedAt,
    warning: igWarning,
    metadata: {
      linkedFacebookPageId: igPage?.id,
      linkedFacebookPageName: igPage?.name,
    },
  };

  return {
    platform: 'meta',
    facebook: facebookAnalytics,
    instagram: instagramAnalytics,
    pagesCount: pages.length,
    syncedAt,
  };
}

// ---------------------------------------------------------------------------
// 3. X (TWITTER) (X OAuth -> X API v2 /2/users/me & /2/users/{id}/tweets)
// ---------------------------------------------------------------------------

interface XUserMeResponse {
  data?: {
    id: string;
    name?: string;
    username?: string;
    profile_image_url?: string;
    public_metrics?: {
      followers_count?: number;
      following_count?: number;
      tweet_count?: number;
      listed_count?: number;
    };
  };
  title?: string;
  detail?: string;
  status?: number;
}

interface XTweetsResponse {
  data?: Array<{
    id: string;
    text?: string;
    created_at?: string;
    public_metrics?: {
      impression_count?: number;
      like_count?: number;
      reply_count?: number;
      retweet_count?: number;
      quote_count?: number;
    };
  }>;
  title?: string;
  detail?: string;
  status?: number;
}

export async function fetchXAnalytics(
  userId: string
): Promise<NormalizedSocialAnalytics> {
  const syncedAt = new Date().toISOString();

  let tokenInfo;
  try {
    tokenInfo = await getClerkOAuthToken({
      userId,
      provider: 'x',
      fallbackProviders: ['twitter', 'oauth_x' as OAuthProvider],
      logicalPlatform: 'x',
      requiredScopes: X_REQUIRED_SCOPES,
    });
  } catch (err) {
    return buildErrorSnapshot('x', err, X_REQUIRED_SCOPES);
  }

  const headers = {
    Authorization: `Bearer ${tokenInfo.token}`,
    Accept: 'application/json',
  };

  const meRes = await fetchJsonSafe<XUserMeResponse>(
    'https://api.x.com/2/users/me?user.fields=public_metrics,profile_image_url,username,name',
    { headers }
  );

  if (!meRes.ok || !meRes.data?.data) {
    const detail = meRes.data?.detail || meRes.data?.title || meRes.rawText;
    const isRateLimit = meRes.status === 429;
    const isForbidden = meRes.status === 403 || meRes.status === 401;

    return {
      platform: 'x',
      status: isForbidden ? 'needs_reauthorization' : 'error',
      handle: 'X connected',
      followers: 0,
      totalViews: 0,
      engagementMetrics: { engagementRate: 0 },
      recentContent: [],
      grantedScopes: tokenInfo.scopes,
      requiredScopes: [...X_REQUIRED_SCOPES],
      syncedAt,
      errorCode: isRateLimit
        ? 'X_RATE_LIMITED'
        : isForbidden
          ? 'X_TIER_OR_SCOPE_RESTRICTED'
          : `X_${meRes.status}`,
      errorMessage: isRateLimit
        ? 'X API rate limit reached. Please wait a few minutes before syncing again.'
        : isForbidden
          ? `X API access restricted (403): ${detail || 'Check X API tier or reauthorize tweet.read & users.read scopes.'}`
          : `X API error (${meRes.status}): ${detail}`,
    };
  }

  const xUser = meRes.data.data;
  const followers = toInt(xUser.public_metrics?.followers_count);
  const tweetCount = toInt(xUser.public_metrics?.tweet_count);
  const handle = xUser.username ? `@${xUser.username}` : xUser.id;

  const tweetsRes = await fetchJsonSafe<XTweetsResponse>(
    `https://api.x.com/2/users/${encodeURIComponent(
      xUser.id
    )}/tweets?tweet.fields=public_metrics,created_at&max_results=10`,
    { headers }
  );

  let recentContent: NormalizedContentItem[] = [];
  let warning: string | undefined;

  if (tweetsRes.ok && tweetsRes.data?.data) {
    recentContent = tweetsRes.data.data.map((tweet) => {
      const views = toInt(tweet.public_metrics?.impression_count);
      const likes = toInt(tweet.public_metrics?.like_count);
      const comments = toInt(tweet.public_metrics?.reply_count);
      const shares =
        toInt(tweet.public_metrics?.retweet_count) +
        toInt(tweet.public_metrics?.quote_count);
      const denominator = views > 0 ? views : Math.max(followers, 1);
      const er = Number(
        (((likes + comments + shares) / denominator) * 100).toFixed(2)
      );
      return {
        id: tweet.id,
        platform: 'x',
        title: (tweet.text || 'Post').slice(0, 140),
        url: xUser.username
          ? `https://x.com/${xUser.username}/status/${tweet.id}`
          : undefined,
        publishedAt: tweet.created_at || syncedAt,
        views,
        likes,
        comments,
        shares,
        engagementRate: er,
        mediaType: 'POST',
      };
    });
  } else if (!tweetsRes.ok) {
    const detail =
      tweetsRes.data?.detail || tweetsRes.data?.title || tweetsRes.rawText;
    if (tweetsRes.status === 429) {
      warning =
        'Profile metrics synced, but recent tweets hit X API rate limits (429). Try again shortly.';
    } else if (tweetsRes.status === 403 || tweetsRes.status === 402) {
      warning = `Profile metrics synced, but recent tweets require an upgraded X API tier or tweet.read scope (${tweetsRes.status}: ${detail || 'Access restricted'}).`;
    } else {
      warning = `Profile synced; recent tweets unavailable (${tweetsRes.status}).`;
    }
  }

  const totalViews = recentContent.reduce((sum, item) => sum + item.views, 0);

  return {
    platform: 'x',
    status: 'connected',
    accountId: xUser.id,
    handle,
    displayName: xUser.name,
    profileUrl: xUser.username ? `https://x.com/${xUser.username}` : undefined,
    profileImageUrl: xUser.profile_image_url,
    followers,
    totalViews,
    contentCount: tweetCount,
    engagementMetrics: {
      engagementRate: computeContentEngagementRate(recentContent, followers),
      likes: recentContent.reduce((s, item) => s + item.likes, 0),
      comments: recentContent.reduce((s, item) => s + item.comments, 0),
      shares: recentContent.reduce((s, item) => s + item.shares, 0),
      impressions30d: totalViews || undefined,
    },
    recentContent,
    grantedScopes: tokenInfo.scopes,
    requiredScopes: [...X_REQUIRED_SCOPES],
    syncedAt,
    warning,
    metadata: {
      followingCount: xUser.public_metrics?.following_count,
      listedCount: xUser.public_metrics?.listed_count,
    },
  };
}
