import crypto from 'node:crypto';
import type {
  NormalizedContentItem,
  NormalizedSocialAnalytics,
  SupportedSocialProvider,
} from './types';

export const BIO_VERIFICATION_PLATFORMS: readonly SupportedSocialProvider[] = [
  'instagram',
  'facebook',
  'youtube',
  'x',
] as const;

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const DEFAULT_TIMEOUT_MS = 10_000;

export interface ParsedSocialTarget {
  platform: SupportedSocialProvider;
  handle: string;
  lookupType: 'handle' | 'channel_id' | 'custom_path' | 'profile_id';
  lookupValue: string;
  profileUrl: string;
}

export interface FetchedPublicProfile {
  platform: SupportedSocialProvider;
  accountId: string;
  handle: string;
  displayName: string;
  bio: string;
  profileUrl: string;
  profileImageUrl?: string;
  followers: number;
  totalViews: number;
  contentCount?: number;
  recentContent: NormalizedContentItem[];
  source: string;
}

export type BioVerificationErrorCode =
  | 'INVALID_HANDLE'
  | 'NOT_FOUND'
  | 'LOGIN_WALL'
  | 'RATE_LIMITED'
  | 'FETCH_FAILED'
  | 'CODE_NOT_FOUND';

export interface BioVerificationOutcome {
  verified: boolean;
  platform: SupportedSocialProvider;
  expectedCode: string;
  profile?: FetchedPublicProfile;
  snapshot?: NormalizedSocialAnalytics;
  errorCode?: BioVerificationErrorCode;
  errorMessage?: string;
}

function getBioSecret(): string {
  return (
    process.env.BIO_VERIFICATION_SECRET ||
    process.env.CLERK_SECRET_KEY ||
    process.env.JWT_SECRET ||
    'tia-bio-verification-dev-secret'
  );
}

/**
 * Deterministically derives a unique, unguessable `TIA-XXXXXX` verification code
 * scoped to a signed-in Creator + social platform without requiring extra DB columns.
 */
export function generateBioVerificationCode(
  userId: string,
  platform: SupportedSocialProvider
): string {
  const digest = crypto
    .createHmac('sha256', getBioSecret())
    .update(`${userId}:${platform}`)
    .digest();

  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[digest[i]! % CODE_ALPHABET.length];
  }
  return `TIA-${code}`;
}

export function getAllBioVerificationCodes(
  userId: string
): Record<SupportedSocialProvider, string> {
  return {
    instagram: generateBioVerificationCode(userId, 'instagram'),
    facebook: generateBioVerificationCode(userId, 'facebook'),
    youtube: generateBioVerificationCode(userId, 'youtube'),
    x: generateBioVerificationCode(userId, 'x'),
  };
}

export function normalizeBioText(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function bioContainsCode(
  bioText: string | null | undefined,
  expectedCode: string
): boolean {
  const normalizedBio = normalizeBioText(bioText).toUpperCase();
  const normalizedCode = expectedCode.trim().toUpperCase();
  if (!normalizedBio || !normalizedCode) return false;
  return normalizedBio.includes(normalizedCode);
}

/**
 * Parses compact human-formatted numbers such as "1.24M", "45.2K", "12,340", "890".
 */
export function parseCompactCount(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  }
  if (!raw) return 0;

  const cleaned = String(raw).replace(/,/g, '').trim();
  const match = cleaned.match(/(\d+(?:\.\d+)?)\s*([KMB])?\b/i);
  if (!match) return 0;

  const base = Number.parseFloat(match[1]!);
  if (!Number.isFinite(base)) return 0;

  const suffix = (match[2] || '').toUpperCase();
  const multiplier =
    suffix === 'B' ? 1_000_000_000 : suffix === 'M' ? 1_000_000 : suffix === 'K' ? 1_000 : 1;

  return Math.round(base * multiplier);
}

/**
 * Normalizes a handle or full profile URL across Instagram, Facebook, YouTube, and X.
 */
export function parseSocialHandleOrUrl(
  platform: SupportedSocialProvider,
  rawInput: string
): ParsedSocialTarget {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Please enter your channel handle or public profile URL.');
  }

  let candidateUrl: URL | null = null;
  if (/^https?:\/\//i.test(trimmed) || /^(?:www\.|m\.|mbasic\.)?(?:instagram\.com|instagr\.am|facebook\.com|fb\.com|youtube\.com|youtu\.be|x\.com|twitter\.com)\//i.test(trimmed)) {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      candidateUrl = new URL(withProtocol);
    } catch {
      throw new Error('That does not look like a valid profile URL.');
    }
  }

  if (platform === 'youtube') {
    if (candidateUrl) {
      const segments = candidateUrl.pathname.split('/').filter(Boolean);
      const first = segments[0] || '';
      const second = segments[1] || '';

      if (first.startsWith('@')) {
        const clean = first.slice(1).replace(/[^A-Za-z0-9._-]/g, '');
        if (!clean) throw new Error('Invalid YouTube handle.');
        return {
          platform,
          handle: `@${clean}`,
          lookupType: 'handle',
          lookupValue: clean,
          profileUrl: `https://www.youtube.com/@${clean}`,
        };
      }
      if (first === 'channel' && second.startsWith('UC')) {
        return {
          platform,
          handle: second,
          lookupType: 'channel_id',
          lookupValue: second,
          profileUrl: `https://www.youtube.com/channel/${second}`,
        };
      }
      if ((first === 'c' || first === 'user') && second) {
        return {
          platform,
          handle: second,
          lookupType: 'custom_path',
          lookupValue: `${first}/${second}`,
          profileUrl: `https://www.youtube.com/${first}/${second}`,
        };
      }
      if (first) {
        const clean = first.replace(/^@/, '');
        return {
          platform,
          handle: `@${clean}`,
          lookupType: 'handle',
          lookupValue: clean,
          profileUrl: `https://www.youtube.com/@${clean}`,
        };
      }
      throw new Error('Could not find a YouTube channel or @handle in that URL.');
    }

    const stripped = trimmed.replace(/^@/, '').replace(/\/+$/, '');
    if (stripped.startsWith('UC') && stripped.length >= 20 && /^[A-Za-z0-9_-]+$/.test(stripped)) {
      return {
        platform,
        handle: stripped,
        lookupType: 'channel_id',
        lookupValue: stripped,
        profileUrl: `https://www.youtube.com/channel/${stripped}`,
      };
    }
    if (!/^[A-Za-z0-9._-]{2,60}$/.test(stripped)) {
      throw new Error('Enter a valid YouTube @handle or full channel URL.');
    }
    return {
      platform,
      handle: `@${stripped}`,
      lookupType: 'handle',
      lookupValue: stripped,
      profileUrl: `https://www.youtube.com/@${stripped}`,
    };
  }

  if (platform === 'instagram') {
    let rawHandle = trimmed;
    if (candidateUrl) {
      const segments = candidateUrl.pathname.split('/').filter(Boolean);
      rawHandle = segments[0] || '';
    }
    const clean = rawHandle.replace(/^@/, '').split(/[/?#]/)[0]?.trim() || '';
    if (!/^[A-Za-z0-9._]{1,30}$/.test(clean) || clean === 'accounts' || clean === 'p' || clean === 'reel') {
      throw new Error('Enter a valid Instagram @username or profile URL.');
    }
    return {
      platform,
      handle: `@${clean}`,
      lookupType: 'handle',
      lookupValue: clean,
      profileUrl: `https://www.instagram.com/${clean}/`,
    };
  }

  if (platform === 'x') {
    let rawHandle = trimmed;
    if (candidateUrl) {
      const segments = candidateUrl.pathname.split('/').filter(Boolean);
      rawHandle = segments[0] || '';
    }
    const clean = rawHandle.replace(/^@/, '').split(/[/?#]/)[0]?.trim() || '';
    if (!/^[A-Za-z0-9_]{1,15}$/.test(clean)) {
      throw new Error('Enter a valid X (Twitter) @username (1-15 letters, numbers, underscores).');
    }
    return {
      platform,
      handle: `@${clean}`,
      lookupType: 'handle',
      lookupValue: clean,
      profileUrl: `https://x.com/${clean}`,
    };
  }

  // Facebook Pages / Profiles
  if (candidateUrl) {
    if (candidateUrl.pathname.includes('profile.php')) {
      const id = candidateUrl.searchParams.get('id')?.trim();
      if (!id || !/^\d+$/.test(id)) {
        throw new Error('Invalid Facebook profile.php?id=... URL.');
      }
      return {
        platform,
        handle: `fb_${id}`,
        lookupType: 'profile_id',
        lookupValue: id,
        profileUrl: `https://www.facebook.com/profile.php?id=${id}`,
      };
    }
    const segments = candidateUrl.pathname.split('/').filter(Boolean);
    const slug = segments[0] || '';
    if (!slug || slug === 'login' || slug === 'share.php') {
      throw new Error('Enter a valid Facebook Page URL or username.');
    }
    const cleanSlug = slug.replace(/^@/, '');
    return {
      platform,
      handle: `@${cleanSlug}`,
      lookupType: 'handle',
      lookupValue: cleanSlug,
      profileUrl: `https://www.facebook.com/${cleanSlug}`,
    };
  }

  const fbClean = trimmed.replace(/^@/, '').split(/[/?#]/)[0]?.trim() || '';
  if (!/^[A-Za-z0-9._-]{2,80}$/.test(fbClean)) {
    throw new Error('Enter a valid Facebook Page username or URL.');
  }
  return {
    platform,
    handle: `@${fbClean}`,
    lookupType: 'handle',
    lookupValue: fbClean,
    profileUrl: `https://www.facebook.com/${fbClean}`,
  };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

export function extractMetaTags(html: string): Record<string, string> {
  const tags: Record<string, string> = {};
  const metaRegex = /<meta\s+([^>]*?)>/gi;
  let match: RegExpExecArray | null;

  while ((match = metaRegex.exec(html)) !== null) {
    const attrs = match[1]!;
    const nameMatch = attrs.match(/(?:property|name)=["']([^"']+)["']/i);
    const contentMatch = attrs.match(/content=["']([^"']*)["']/i);
    if (nameMatch?.[1] && contentMatch?.[1] !== undefined) {
      tags[nameMatch[1].toLowerCase()] = decodeHtmlEntities(contentMatch[1]);
    }
  }

  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch?.[1]) {
    tags.title = decodeHtmlEntities(titleMatch[1].trim());
  }

  return tags;
}

function extractBalancedJsonObject(
  source: string,
  marker: string
): Record<string, unknown> | null {
  const markerIdx = source.indexOf(marker);
  if (markerIdx === -1) return null;

  const startIdx = source.indexOf('{', markerIdx + marker.length);
  if (startIdx === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIdx; i < source.length; i++) {
    const ch = source[i]!;
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(source.slice(startIdx, i + 1)) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function collectStringsByKey(
  root: unknown,
  targetKeys: Set<string>,
  out: string[] = [],
  depth = 0
): string[] {
  if (!root || typeof root !== 'object' || depth > 14) return out;
  if (Array.isArray(root)) {
    for (const item of root) collectStringsByKey(item, targetKeys, out, depth + 1);
    return out;
  }
  for (const [key, val] of Object.entries(root as Record<string, unknown>)) {
    if (targetKeys.has(key) && typeof val === 'string' && val.trim()) {
      out.push(val.trim());
    }
    if (val && typeof val === 'object') {
      collectStringsByKey(val, targetKeys, out, depth + 1);
    }
  }
  return out;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  try {
    return await fetchImpl(url, {
      ...init,
      redirect: 'follow',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

const PUBLIC_META_HEADERS: Record<string, string> = {
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

const BROWSER_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  ...PUBLIC_META_HEADERS,
};

const BRIGHTDATA_TIMEOUT_MS = 25_000;
const BRIGHTDATA_MCP_URL = 'https://mcp.brightdata.com/mcp';
const BRIGHTDATA_IG_DATASET_ID = 'gd_l1vikfch901nx3by4';
const BRIGHTDATA_FB_DATASET_ID = 'gd_mf124a0511bauquyow';

function getBrightDataToken(): string | undefined {
  return (
    process.env.BRIGHTDATA_API_KEY?.trim() ||
    process.env.BRIGHTDATA_API_TOKEN?.trim() ||
    undefined
  );
}

function parseBrightDataMcpText(rawSseOrJson: string): string {
  const dataLines = rawSseOrJson
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data: '))
    .map((line) => line.slice(6).trim());

  const payloadStr =
    dataLines.length > 0 ? dataLines[dataLines.length - 1]! : rawSseOrJson.trim();
  const parsed = JSON.parse(payloadStr) as {
    error?: { message?: string };
    result?: { content?: Array<{ type?: string; text?: string }>; isError?: boolean };
  };

  if (parsed.error?.message) {
    throw new Error(parsed.error.message);
  }
  const text = parsed.result?.content?.[0]?.text || '';
  if (parsed.result?.isError) {
    throw new Error(text || 'Bright Data tool returned an error.');
  }

  // Strip Bright Data SECURITY NOTICE / UNTRUSTED marker envelope if present
  const beginIdx = text.indexOf('BEGIN=====\n');
  if (beginIdx !== -1) {
    const start = beginIdx + 'BEGIN=====\n'.length;
    const endIdx = text.lastIndexOf('\n=====UNTRUSTED_');
    return endIdx > start ? text.slice(start, endIdx) : text.slice(start);
  }
  return text;
}

async function callBrightDataMcp(params: {
  apiKey: string;
  method: string;
  rpcParams: Record<string, unknown>;
  sessionId?: string;
  fetchImpl: typeof fetch;
}): Promise<{ sessionId?: string; text: string }> {
  const endpoint = `${BRIGHTDATA_MCP_URL}?token=${encodeURIComponent(params.apiKey)}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (params.sessionId) {
    headers['mcp-session-id'] = params.sessionId;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BRIGHTDATA_TIMEOUT_MS);
  try {
    const res = await params.fetchImpl(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: params.method,
        params: params.rpcParams,
      }),
    });

    if (!res.ok) {
      throw new Error(`Bright Data HTTP ${res.status}`);
    }

    const raw = await res.text();
    return {
      sessionId: res.headers.get('mcp-session-id') || params.sessionId,
      text: parseBrightDataMcpText(raw),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchViaBrightData(
  platform: 'instagram' | 'facebook',
  target: ParsedSocialTarget,
  fetchImpl: typeof fetch = fetch
): Promise<FetchedPublicProfile | null> {
  const apiKey = getBrightDataToken();
  if (!apiKey) return null;

  try {
    const init = await callBrightDataMcp({
      apiKey,
      method: 'initialize',
      rpcParams: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'tia-bio-verifier', version: '1.0' },
      },
      fetchImpl,
    });
    const sessionId = init.sessionId;

    const datasetId =
      platform === 'instagram' ? BRIGHTDATA_IG_DATASET_ID : BRIGHTDATA_FB_DATASET_ID;

    const runRes = await callBrightDataMcp({
      apiKey,
      sessionId,
      method: 'tools/call',
      rpcParams: {
        name: 'run_scraper',
        arguments: {
          dataset_id: datasetId,
          method: 'collect_by_url',
          input: [{ url: target.profileUrl }],
        },
      },
      fetchImpl,
    });

    let scraperPayload = JSON.parse(runRes.text) as {
      snapshot_id?: string;
      status?: string;
      data?: Array<Record<string, unknown>>;
    };

    // Poll briefly if Bright Data returned an async snapshot_id still in progress
    if (
      (!Array.isArray(scraperPayload.data) || scraperPayload.data.length === 0) &&
      scraperPayload.snapshot_id
    ) {
      for (let attempt = 0; attempt < 4; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        const progRes = await callBrightDataMcp({
          apiKey,
          sessionId,
          method: 'tools/call',
          rpcParams: {
            name: 'get_scraper_progress',
            arguments: { snapshot_id: scraperPayload.snapshot_id },
          },
          fetchImpl,
        });
        const progJson = JSON.parse(progRes.text) as { status?: string };
        if (progJson.status === 'ready') {
          const dataRes = await callBrightDataMcp({
            apiKey,
            sessionId,
            method: 'tools/call',
            rpcParams: {
              name: 'get_scraper_results',
              arguments: { snapshot_id: scraperPayload.snapshot_id },
            },
            fetchImpl,
          });
          const rawResults = JSON.parse(dataRes.text) as
            | Array<Record<string, unknown>>
            | { data?: Array<Record<string, unknown>> };
          scraperPayload = {
            status: 'ready',
            data: Array.isArray(rawResults) ? rawResults : rawResults.data || [],
          };
          break;
        }
        if (progJson.status === 'failed') break;
      }
    }

    const row = Array.isArray(scraperPayload.data) ? scraperPayload.data[0] : undefined;
    if (row && !row.error) {
      if (platform === 'instagram') {
        const handleRaw =
          (typeof row.account === 'string' && row.account) || target.lookupValue;
        const followers = Number(row.followers ?? row.followers_count) || 0;
        const postsRaw = Array.isArray(row.posts)
          ? (row.posts as Array<Record<string, unknown>>)
          : [];

        const recentContent: NormalizedContentItem[] = postsRaw.slice(0, 6).map((p, idx) => {
          const likes = Number(p.likes ?? p.likes_count) || 0;
          const comments = Number(p.num_comments ?? p.comments_count ?? p.comments) || 0;
          const views = Number(p.video_view_count ?? p.views ?? p.play_count) || 0;
          const caption = typeof p.caption === 'string' ? p.caption : '';
          const er =
            followers > 0 ? Number((((likes + comments) / followers) * 100).toFixed(2)) : 0;

          return {
            id: String(p.id || p.shortcode || `bd_ig_${idx}`),
            platform: 'instagram',
            title: caption ? caption.slice(0, 90) : 'Instagram Post',
            mediaType: views > 0 || p.content_type === 'Video' ? 'REELS' : 'IMAGE',
            url: typeof p.url === 'string' ? p.url : target.profileUrl,
            thumbnailUrl: typeof p.image_url === 'string' ? p.image_url : undefined,
            publishedAt:
              typeof p.datetime === 'string' ? p.datetime : new Date().toISOString(),
            views,
            likes,
            comments,
            shares: 0,
            engagementRate: er,
          };
        });

        const totalViews = recentContent.reduce((sum, item) => sum + item.views, 0);
        return {
          platform: 'instagram',
          accountId: String(row.id || row.fbid || handleRaw),
          handle: `@${handleRaw.replace(/^@/, '')}`,
          displayName:
            (typeof row.full_name === 'string' && row.full_name) || `@${handleRaw}`,
          bio:
            (typeof row.biography === 'string' && row.biography) ||
            (typeof row.bio === 'string' ? row.bio : ''),
          profileUrl: `https://www.instagram.com/${handleRaw.replace(/^@/, '')}/`,
          profileImageUrl:
            typeof row.profile_image_link === 'string' ? row.profile_image_link : undefined,
          followers,
          totalViews,
          contentCount: Number(row.posts_count) || undefined,
          recentContent,
          source: 'brightdata_instagram_profile',
        };
      }

      // Facebook Pages & Profiles
      const pageName =
        (typeof row.page_name === 'string' && row.page_name) ||
        (typeof row.name === 'string' && row.name) ||
        (typeof row.title === 'string' && row.title) ||
        target.handle;
      const fbBio = [row.about, row.intro, row.bio, row.description, row.page_intro]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .join('\n');
      const fbFollowers =
        parseCompactCount(
          (row.followers as string | number | undefined) ??
            (row.followers_count as string | number | undefined) ??
            (row.likes as string | number | undefined) ??
            (row.likes_count as string | number | undefined)
        ) || 0;

      return {
        platform: 'facebook',
        accountId: String(row.page_id || row.id || target.lookupValue),
        handle: target.handle,
        displayName: pageName,
        bio: fbBio,
        profileUrl:
          (typeof row.url === 'string' && row.url) || target.profileUrl,
        profileImageUrl:
          (typeof row.avatar_image_url === 'string' && row.avatar_image_url) ||
          (typeof row.profile_image_link === 'string' && row.profile_image_link) ||
          undefined,
        followers: fbFollowers,
        totalViews: 0,
        recentContent: [],
        source: 'brightdata_facebook_page',
      };
    }

    // Secondary Bright Data fallback: web_fetch HTML parser
    const wfRes = await callBrightDataMcp({
      apiKey,
      sessionId,
      method: 'tools/call',
      rpcParams: {
        name: 'web_fetch',
        arguments: { url: target.profileUrl, format: 'html' },
      },
      fetchImpl,
    });
    const wfJson = JSON.parse(wfRes.text) as { title?: string; content?: string };
    const html = wfJson.content || '';
    if (html) {
      const meta = extractMetaTags(html);
      const metaDesc = meta.description || '';
      const ogDesc = meta['og:description'] || '';
      const combinedMeta = [metaDesc, ogDesc].filter(Boolean).join('\n');
      const followerMatch = combinedMeta.match(/([\d.,]+\s*[KMB]?)\s+(?:Followers?|likes?)/i);
      const followers = followerMatch?.[1] ? parseCompactCount(followerMatch[1]) : 0;
      const metaBioMatch = metaDesc.match(/on Instagram:\s*"([\s\S]*)"$/i);
      const bio = [metaBioMatch?.[1] || '', metaDesc, ogDesc]
        .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
        .join('\n');

      if (bio || (wfJson.title && !/^log\s*in/i.test(wfJson.title))) {
        return {
          platform,
          accountId: target.lookupValue,
          handle: target.handle,
          displayName:
            (wfJson.title || meta['og:title'] || target.handle)
              .replace(/\s*\(@[^)]+\)\s*[•·-]\s*Instagram.*$/i, '')
              .replace(/\s*\|\s*Facebook$/i, '')
              .trim() || target.handle,
          bio,
          profileUrl: target.profileUrl,
          profileImageUrl: meta['og:image'],
          followers,
          totalViews: 0,
          recentContent: [],
          source: 'brightdata_web_fetch',
        };
      }
    }
  } catch (err) {
    console.warn(`[BrightData ${platform}] fallback error:`, err);
    return null;
  }

  return null;
}

class PublicFetchError extends Error {
  constructor(
    public readonly code: Exclude<BioVerificationErrorCode, 'CODE_NOT_FOUND'>,
    message: string
  ) {
    super(message);
    this.name = 'PublicFetchError';
  }
}

async function fetchYouTubePublicProfile(
  target: ParsedSocialTarget,
  fetchImpl: typeof fetch = fetch
): Promise<FetchedPublicProfile> {
  const apiKey = process.env.YOUTUBE_API_KEY || process.env.GOOGLE_API_KEY;
  if (apiKey) {
    const queryParam =
      target.lookupType === 'channel_id'
        ? `id=${encodeURIComponent(target.lookupValue)}`
        : target.lookupType === 'handle'
          ? `forHandle=${encodeURIComponent(target.lookupValue)}`
          : `forUsername=${encodeURIComponent(target.lookupValue.split('/').pop() || target.lookupValue)}`;

    const apiRes = await fetchWithTimeout(
      `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&${queryParam}&key=${encodeURIComponent(apiKey)}`,
      {},
      fetchImpl
    );

    if (apiRes.ok) {
      const json = (await apiRes.json()) as {
        items?: Array<{
          id: string;
          snippet?: {
            title?: string;
            description?: string;
            customUrl?: string;
            thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
          };
          statistics?: {
            subscriberCount?: string;
            viewCount?: string;
            videoCount?: string;
          };
        }>;
      };
      const ch = json.items?.[0];
      if (ch) {
        const handle = ch.snippet?.customUrl || target.handle;
        return {
          platform: 'youtube',
          accountId: ch.id,
          handle: handle.startsWith('@') ? handle : `@${handle}`,
          displayName: ch.snippet?.title || target.handle,
          bio: ch.snippet?.description || '',
          profileUrl: ch.snippet?.customUrl
            ? `https://www.youtube.com/${ch.snippet.customUrl.replace(/^\/*/, '')}`
            : `https://www.youtube.com/channel/${ch.id}`,
          profileImageUrl:
            ch.snippet?.thumbnails?.high?.url ||
            ch.snippet?.thumbnails?.medium?.url ||
            ch.snippet?.thumbnails?.default?.url,
          followers: Number(ch.statistics?.subscriberCount) || 0,
          totalViews: Number(ch.statistics?.viewCount) || 0,
          contentCount: Number(ch.statistics?.videoCount) || 0,
          recentContent: [],
          source: 'youtube_data_api_public',
        };
      }
    }
  }

  // Zero-cost fallback: fetch public YouTube channel page
  const res = await fetchWithTimeout(target.profileUrl, { headers: BROWSER_HEADERS }, fetchImpl);
  if (res.status === 404) {
    throw new PublicFetchError('NOT_FOUND', `YouTube channel "${target.handle}" was not found.`);
  }
  if (res.status === 429) {
    throw new PublicFetchError('RATE_LIMITED', 'YouTube temporarily rate-limited profile checks. Please try again in a minute.');
  }
  if (!res.ok) {
    throw new PublicFetchError('FETCH_FAILED', `Could not read YouTube channel page (HTTP ${res.status}).`);
  }

  const html = await res.text();
  const meta = extractMetaTags(html);
  const ytData =
    extractBalancedJsonObject(html, 'var ytInitialData = ') ||
    extractBalancedJsonObject(html, 'window["ytInitialData"] = ');

  const metadataRenderer = (
    ytData?.metadata as {
      channelMetadataRenderer?: {
        externalId?: string;
        title?: string;
        description?: string;
        channelUrl?: string;
        vanityChannelUrl?: string;
        avatar?: { thumbnails?: Array<{ url?: string }> };
      };
    } | undefined
  )?.channelMetadataRenderer;

  const channelId =
    metadataRenderer?.externalId ||
    html.match(/"externalId":"(UC[^"]+)"/)?.[1] ||
    target.lookupValue;

  const displayName =
    metadataRenderer?.title ||
    meta['og:title'] ||
    (meta.title ? meta.title.replace(/\s*-\s*YouTube$/i, '').trim() : '') ||
    target.handle;

  const bio =
    metadataRenderer?.description ||
    meta['og:description'] ||
    meta.description ||
    '';

  const avatar =
    metadataRenderer?.avatar?.thumbnails?.slice(-1)[0]?.url ||
    meta['og:image'];

  let followers = 0;
  let contentCount: number | undefined;

  if (ytData?.header) {
    const headerTexts = collectStringsByKey(
      ytData.header,
      new Set(['content', 'simpleText']),
      []
    );
    for (const txt of headerTexts) {
      if (/subscriber/i.test(txt) && followers === 0) {
        followers = parseCompactCount(txt);
      }
      if (/\bvideos?\b/i.test(txt) && contentCount === undefined) {
        const parsed = parseCompactCount(txt);
        if (parsed > 0) contentCount = parsed;
      }
    }
  }

  if (followers === 0) {
    const subMatch = html.match(/([\d.,]+\s*[KMB]?)\s+subscribers?/i);
    if (subMatch?.[1]) {
      followers = parseCompactCount(subMatch[1]);
    }
  }

  return {
    platform: 'youtube',
    accountId: channelId,
    handle: target.handle,
    displayName,
    bio,
    profileUrl: metadataRenderer?.vanityChannelUrl || target.profileUrl,
    profileImageUrl: avatar,
    followers,
    totalViews: 0,
    contentCount,
    recentContent: [],
    source: 'youtube_public_page',
  };
}

async function fetchInstagramPublicProfile(
  target: ParsedSocialTarget,
  fetchImpl: typeof fetch = fetch,
  allowThirdPartyLookup = true
): Promise<FetchedPublicProfile> {
  const username = target.lookupValue;

  // 1. Fetch public Instagram profile HTML with standard headers FIRST.
  // Note: Sending a generic desktop Chrome UA without session cookies causes Instagram
  // to serve an empty SPA shell without SSR meta tags; standard Accept headers receive
  // the public SSR <meta name="description"> & <meta property="og:description"> tags.
  let sawLoginWall = false;
  for (const headers of [PUBLIC_META_HEADERS, BROWSER_HEADERS]) {
    const htmlRes = await fetchWithTimeout(target.profileUrl, { headers }, fetchImpl);
    if (htmlRes.status === 404) {
      throw new PublicFetchError('NOT_FOUND', `Instagram account @${username} was not found.`);
    }
    if (htmlRes.status === 429) {
      throw new PublicFetchError(
        'RATE_LIMITED',
        'Instagram temporarily rate-limited public profile checks from this server. Please wait 1–2 minutes and try again.'
      );
    }

    const contentType = (htmlRes.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('application/json')) {
      continue;
    }

    const finalUrl = htmlRes.url || target.profileUrl;
    const html = await htmlRes.text();
    if (html.trimStart().startsWith('{')) {
      continue;
    }
    if (finalUrl.includes('/accounts/login') || /"require_login":true/i.test(html)) {
      sawLoginWall = true;
      continue;
    }

    const meta = extractMetaTags(html);
    const metaDesc = meta.description || '';
    const ogDesc = meta['og:description'] || '';
    const ogTitle = meta['og:title'] || meta.title || '';

    const combinedMetaDesc = [metaDesc, ogDesc].filter(Boolean).join('\n');
    const followerMatch = combinedMetaDesc.match(/([\d.,]+\s*[KMB]?)\s+Followers?/i);
    const postMatch = combinedMetaDesc.match(/([\d.,]+\s*[KMB]?)\s+Posts?/i);
    const followers = followerMatch?.[1] ? parseCompactCount(followerMatch[1]) : 0;
    const contentCount = postMatch?.[1] ? parseCompactCount(postMatch[1]) : undefined;

    // Extract bio quoted in Instagram meta description: `... on Instagram: "bio text"`
    const metaBioMatch = metaDesc.match(/on Instagram:\s*"([\s\S]*)"$/i);
    const jsonBioMatch = html.match(/"biography":"((?:[^"\\]|\\.)*)"/);
    let decodedJsonBio = '';
    if (jsonBioMatch?.[1]) {
      try {
        decodedJsonBio = JSON.parse(`"${jsonBioMatch[1]}"`) as string;
      } catch {
        decodedJsonBio = jsonBioMatch[1];
      }
    }

    const combinedBio = [
      decodedJsonBio,
      metaBioMatch?.[1] || '',
      metaDesc,
      ogDesc,
    ]
      .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
      .join('\n');

    if (combinedBio || ogTitle.toLowerCase().includes(username.toLowerCase())) {
      const displayName =
        ogTitle.replace(/\s*\(@[^)]+\)\s*[•·-]\s*Instagram.*$/i, '').trim() ||
        `@${username}`;

      return {
        platform: 'instagram',
        accountId: username,
        handle: `@${username}`,
        displayName,
        bio: combinedBio,
        profileUrl: target.profileUrl,
        profileImageUrl: meta['og:image'],
        followers,
        totalViews: 0,
        contentCount,
        recentContent: [],
        source: 'instagram_public_html',
      };
    }
  }

  // 2. Secondary fallback: try web_profile_info JSON (used in unit tests or unlocked sessions)
  try {
    const apiRes = await fetchWithTimeout(
      `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
      {
        headers: {
          ...BROWSER_HEADERS,
          Accept: 'application/json, text/plain, */*',
          'X-IG-App-ID': '936619743392459',
          Referer: `https://www.instagram.com/${username}/`,
        },
      },
      fetchImpl
    );

    if (apiRes.ok) {
      const payload = (await apiRes.json()) as {
        data?: {
          user?: {
            id?: string;
            username?: string;
            full_name?: string;
            biography?: string;
            profile_pic_url_hd?: string;
            profile_pic_url?: string;
            edge_followed_by?: { count?: number };
            edge_owner_to_timeline_media?: {
              count?: number;
              edges?: Array<{
                node?: {
                  id?: string;
                  shortcode?: string;
                  is_video?: boolean;
                  video_view_count?: number;
                  taken_at_timestamp?: number;
                  display_url?: string;
                  edge_liked_by?: { count?: number };
                  edge_media_preview_like?: { count?: number };
                  edge_media_to_comment?: { count?: number };
                  edge_media_to_caption?: { edges?: Array<{ node?: { text?: string } }> };
                };
              }>;
            };
          };
        };
      };

      const user = payload.data?.user;
      if (user) {
        const followers = Number(user.edge_followed_by?.count) || 0;
        const edges = user.edge_owner_to_timeline_media?.edges ?? [];
        const recentContent: NormalizedContentItem[] = edges.slice(0, 6).map((e) => {
          const node = e.node || {};
          const likes =
            Number(node.edge_liked_by?.count ?? node.edge_media_preview_like?.count) || 0;
          const comments = Number(node.edge_media_to_comment?.count) || 0;
          const views = Number(node.video_view_count) || 0;
          const caption = node.edge_media_to_caption?.edges?.[0]?.node?.text || '';
          const er =
            followers > 0 ? Number((((likes + comments) / followers) * 100).toFixed(2)) : 0;

          return {
            id: node.id || node.shortcode || String(Math.random()),
            platform: 'instagram',
            title: caption ? caption.slice(0, 90) : 'Instagram Post',
            mediaType: node.is_video ? 'REELS' : 'IMAGE',
            url: node.shortcode
              ? `https://www.instagram.com/p/${node.shortcode}/`
              : target.profileUrl,
            thumbnailUrl: node.display_url,
            publishedAt: node.taken_at_timestamp
              ? new Date(node.taken_at_timestamp * 1000).toISOString()
              : new Date().toISOString(),
            views,
            likes,
            comments,
            shares: 0,
            engagementRate: er,
          };
        });

        const totalViews = recentContent.reduce((sum, item) => sum + item.views, 0);
        return {
          platform: 'instagram',
          accountId: user.id || username,
          handle: `@${user.username || username}`,
          displayName: user.full_name || `@${user.username || username}`,
          bio: user.biography || '',
          profileUrl: `https://www.instagram.com/${user.username || username}/`,
          profileImageUrl: user.profile_pic_url_hd || user.profile_pic_url,
          followers,
          totalViews,
          contentCount: Number(user.edge_owner_to_timeline_media?.count) || undefined,
          recentContent,
          source: 'instagram_public_web_info',
        };
      }
    }
  } catch {
    // Fall through to explicit LOGIN_WALL error below
  }

  // 3. Production fallback: Bright Data free-tier lookup when direct cloud IP is login-walled
  if (allowThirdPartyLookup) {
    const bdProfile = await fetchViaBrightData('instagram', target, fetchImpl);
    if (bdProfile) {
      return bdProfile;
    }
  }

  throw new PublicFetchError(
    'LOGIN_WALL',
    sawLoginWall
      ? 'Instagram blocked automated lookup from this server IP. Click "Submit for Manual Bio Check" below for fast free verification.'
      : 'Instagram did not expose public profile metadata from this server. Click "Submit for Manual Bio Check" below for fast free verification.'
  );
}

async function fetchFacebookPublicProfile(
  target: ParsedSocialTarget,
  fetchImpl: typeof fetch = fetch,
  allowThirdPartyLookup = true
): Promise<FetchedPublicProfile> {
  const urlsToTry = [
    target.profileUrl,
    target.profileUrl.replace('https://www.facebook.com', 'https://mbasic.facebook.com'),
  ];

  let lastLoginWall = false;
  let lastNotFound = false;

  for (const url of urlsToTry) {
    const res = await fetchWithTimeout(url, { headers: PUBLIC_META_HEADERS }, fetchImpl);
    if (res.status === 404) {
      lastNotFound = true;
      continue;
    }
    if (res.status === 429) {
      throw new PublicFetchError(
        'RATE_LIMITED',
        'Facebook temporarily rate-limited public page lookup. Please retry in 1–2 minutes.'
      );
    }
    if (!res.ok) continue;

    const finalUrl = res.url || url;
    const html = await res.text();
    const meta = extractMetaTags(html);

    if (
      finalUrl.includes('/login') ||
      (/^log in or sign up/i.test(meta.title || '') && !meta['og:description'])
    ) {
      lastLoginWall = true;
      continue;
    }

    if (/page not found|this content isn['’]t available/i.test(meta.title || '')) {
      lastNotFound = true;
      continue;
    }

    const ogDesc = meta['og:description'] || meta.description || '';
    const ogTitle = meta['og:title'] || meta.title || target.handle;
    const followerMatch =
      ogDesc.match(/([\d.,]+\s*[KMB]?)\s+followers?/i) ||
      html.match(/([\d.,]+\s*[KMB]?)\s+(?:people follow this|followers?)/i);
    const likesMatch =
      ogDesc.match(/([\d.,]+\s*[KMB]?)\s+likes?/i) ||
      html.match(/([\d.,]+\s*[KMB]?)\s+(?:people like this|likes?)/i);

    const followers = parseCompactCount(followerMatch?.[1] || likesMatch?.[1]);

    // Extract full non-truncated intro/bio blocks present in Facebook HTML JSON
    // (og:description truncates bios around ~140 chars; full Page Intros live inside
    //  ProfileCometTileView / "bio_text":{"text":"..."} or "text":"..." JSON nodes)
    const fbJsonTexts: string[] = [];
    const textRegex = /"(?:bio_text"\s*:\s*\{\s*")?text"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
    let textMatch: RegExpExecArray | null;
    while ((textMatch = textRegex.exec(html)) !== null) {
      if (!textMatch[1]) continue;
      try {
        const decoded = JSON.parse(`"${textMatch[1]}"`) as string;
        if (decoded && decoded.trim().length > 2) {
          fbJsonTexts.push(decoded.trim());
        }
      } catch {
        // Ignore unparseable fragment
      }
    }

    const bio = [...fbJsonTexts, ogDesc]
      .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
      .join('\n');
    if (!bio && /^facebook$/i.test(ogTitle.trim())) {
      lastLoginWall = true;
      continue;
    }

    return {
      platform: 'facebook',
      accountId: target.lookupValue,
      handle: target.handle,
      displayName: ogTitle.replace(/\s*\|\s*Facebook$/i, '').trim() || target.handle,
      bio,
      profileUrl: target.profileUrl,
      profileImageUrl: meta['og:image'],
      followers,
      totalViews: 0,
      recentContent: [],
      source: 'facebook_public_page',
    };
  }

  if (lastNotFound) {
    throw new PublicFetchError(
      'NOT_FOUND',
      `Facebook Page "${target.handle}" was not found or is not publicly visible.`
    );
  }

  if (allowThirdPartyLookup) {
    const bdProfile = await fetchViaBrightData('facebook', target, fetchImpl);
    if (bdProfile) {
      return bdProfile;
    }
  }

  if (lastLoginWall) {
    throw new PublicFetchError(
      'LOGIN_WALL',
      'Facebook blocked automated lookup from this server IP. Click "Submit for Manual Bio Check" below for fast free verification.'
    );
  }

  throw new PublicFetchError(
    'FETCH_FAILED',
    'Could not read public bio metadata for that Facebook Page.'
  );
}

async function fetchXPublicProfile(
  target: ParsedSocialTarget,
  fetchImpl: typeof fetch = fetch
): Promise<FetchedPublicProfile> {
  const username = target.lookupValue;
  const bearerToken = process.env.X_BEARER_TOKEN;

  if (bearerToken) {
    try {
      const apiRes = await fetchWithTimeout(
        `https://api.twitter.com/2/users/by/username/${encodeURIComponent(username)}?user.fields=description,public_metrics,profile_image_url,name`,
        {
          headers: {
            Authorization: `Bearer ${bearerToken}`,
          },
        },
        fetchImpl
      );

      if (apiRes.status === 404) {
        throw new PublicFetchError('NOT_FOUND', `X account @${username} was not found.`);
      }

      if (apiRes.ok) {
        const json = (await apiRes.json()) as {
          data?: {
            id: string;
            name?: string;
            username?: string;
            description?: string;
            profile_image_url?: string;
            public_metrics?: {
              followers_count?: number;
              tweet_count?: number;
            };
          };
          errors?: Array<{ detail?: string; title?: string }>;
        };

        if (json.data) {
          return {
            platform: 'x',
            accountId: json.data.id,
            handle: `@${json.data.username || username}`,
            displayName: json.data.name || `@${username}`,
            bio: json.data.description || '',
            profileUrl: `https://x.com/${json.data.username || username}`,
            profileImageUrl: json.data.profile_image_url?.replace('_normal.', '_400x400.'),
            followers: Number(json.data.public_metrics?.followers_count) || 0,
            totalViews: 0,
            contentCount: Number(json.data.public_metrics?.tweet_count) || undefined,
            recentContent: [],
            source: 'x_api_v2_public',
          };
        }

        if (json.errors?.length) {
          throw new PublicFetchError(
            'NOT_FOUND',
            json.errors[0]?.detail || `X account @${username} was not found.`
          );
        }
      }
    } catch (err) {
      if (err instanceof PublicFetchError) {
        throw err;
      }
    }
  }

  // Fallback to public HTML / syndication profile check
  const res = await fetchWithTimeout(
    `https://x.com/${encodeURIComponent(username)}`,
    { headers: BROWSER_HEADERS },
    fetchImpl
  );
  if (res.status === 404) {
    throw new PublicFetchError('NOT_FOUND', `X account @${username} was not found.`);
  }
  if (res.status === 429) {
    throw new PublicFetchError(
      'RATE_LIMITED',
      'X temporarily rate-limited public lookups. Please retry shortly.'
    );
  }
  if (!res.ok) {
    throw new PublicFetchError(
      'FETCH_FAILED',
      `Could not read X public profile for @${username} (HTTP ${res.status}).`
    );
  }

  const html = await res.text();
  const meta = extractMetaTags(html);
  const bio = meta['og:description'] || meta.description || '';
  if (!bio && !meta['og:title']) {
    throw new PublicFetchError(
      'LOGIN_WALL',
      'X did not return public bio metadata without authentication (configure a valid X_BEARER_TOKEN on the server if X blocks public HTML).'
    );
  }

  return {
    platform: 'x',
    accountId: username,
    handle: `@${username}`,
    displayName: meta['og:title']?.replace(/\s*\(@[^)]+\)\s*\/\s*X.*$/i, '').trim() || `@${username}`,
    bio,
    profileUrl: target.profileUrl,
    profileImageUrl: meta['og:image'],
    followers: 0,
    totalViews: 0,
    recentContent: [],
    source: 'x_public_page',
  };
}

export async function fetchPublicSocialProfile(
  platform: SupportedSocialProvider,
  rawHandleOrUrl: string,
  fetchImpl: typeof fetch = fetch,
  options: { allowThirdPartyLookup?: boolean } = {}
): Promise<FetchedPublicProfile> {
  const target = parseSocialHandleOrUrl(platform, rawHandleOrUrl);
  const allowThirdParty = options.allowThirdPartyLookup ?? true;

  switch (platform) {
    case 'youtube':
      return fetchYouTubePublicProfile(target, fetchImpl);
    case 'instagram':
      return fetchInstagramPublicProfile(target, fetchImpl, allowThirdParty);
    case 'facebook':
      return fetchFacebookPublicProfile(target, fetchImpl, allowThirdParty);
    case 'x':
      return fetchXPublicProfile(target, fetchImpl);
  }
}

export function buildPendingReviewSnapshot(params: {
  platform: SupportedSocialProvider;
  handleOrUrl: string;
  bioCode: string;
}): NormalizedSocialAnalytics {
  const target = parseSocialHandleOrUrl(params.platform, params.handleOrUrl);
  const now = new Date().toISOString();

  return {
    platform: params.platform,
    status: 'pending_review',
    accountId: target.lookupValue,
    handle: target.handle,
    displayName: target.handle,
    profileUrl: target.profileUrl,
    followers: 0,
    totalViews: 0,
    engagementMetrics: {
      engagementRate: 0,
    },
    recentContent: [],
    grantedScopes: ['bio_code_pending_review'],
    syncedAt: now,
    metadata: {
      authSource: 'bio_code',
      bioCode: params.bioCode,
      pendingReview: true,
      submittedAt: now,
      requestedInput: params.handleOrUrl.trim(),
    },
  };
}

export function buildBioVerifiedSnapshot(params: {
  profile: FetchedPublicProfile;
  bioCode: string;
  verifiedAt?: string;
}): NormalizedSocialAnalytics {
  const { profile, bioCode } = params;
  const now = params.verifiedAt || new Date().toISOString();

  const totalLikes = profile.recentContent.reduce((sum, item) => sum + item.likes, 0);
  const totalComments = profile.recentContent.reduce((sum, item) => sum + item.comments, 0);
  const totalShares = profile.recentContent.reduce((sum, item) => sum + item.shares, 0);
  const avgEr =
    profile.recentContent.length > 0
      ? Number(
          (
            profile.recentContent.reduce((sum, item) => sum + item.engagementRate, 0) /
            profile.recentContent.length
          ).toFixed(2)
        )
      : 0;

  return {
    platform: profile.platform,
    status: 'connected',
    accountId: profile.accountId,
    handle: profile.handle,
    displayName: profile.displayName,
    profileUrl: profile.profileUrl,
    profileImageUrl: profile.profileImageUrl,
    followers: profile.followers,
    totalViews: profile.totalViews,
    contentCount: profile.contentCount,
    engagementMetrics: {
      engagementRate: avgEr,
      likes: totalLikes > 0 ? totalLikes : undefined,
      comments: totalComments > 0 ? totalComments : undefined,
      shares: totalShares > 0 ? totalShares : undefined,
      reach30d: profile.totalViews > 0 ? profile.totalViews : undefined,
    },
    recentContent: profile.recentContent,
    grantedScopes: ['bio_code_verified'],
    syncedAt: now,
    metadata: {
      authSource: 'bio_code',
      bioCode,
      verifiedAt: now,
      publicSource: profile.source,
      bioExcerpt: normalizeBioText(profile.bio).slice(0, 220),
    },
  };
}

export async function verifyBioOwnership(params: {
  userId: string;
  platform: SupportedSocialProvider;
  handleOrUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<BioVerificationOutcome> {
  const expectedCode = generateBioVerificationCode(params.userId, params.platform);

  try {
    const profile = await fetchPublicSocialProfile(
      params.platform,
      params.handleOrUrl,
      params.fetchImpl ?? fetch
    );

    if (!bioContainsCode(profile.bio, expectedCode)) {
      const bioPreview = normalizeBioText(profile.bio).slice(0, 140);
      return {
        verified: false,
        platform: params.platform,
        expectedCode,
        profile,
        errorCode: 'CODE_NOT_FOUND',
        errorMessage: bioPreview
          ? `Found ${profile.handle}, but code ${expectedCode} wasn't visible yet (read: "${bioPreview}${profile.bio.length > 140 ? '…' : ''}"). Please make sure it's saved in your public bio and try again after some time.`
          : `Found ${profile.handle}, but no public bio containing ${expectedCode} was visible yet. Make sure your bio is saved as Public and try again after some time.`,
      };
    }

    const snapshot = buildBioVerifiedSnapshot({
      profile,
      bioCode: expectedCode,
    });

    return {
      verified: true,
      platform: params.platform,
      expectedCode,
      profile,
      snapshot,
    };
  } catch (err) {
    if (err instanceof PublicFetchError) {
      return {
        verified: false,
        platform: params.platform,
        expectedCode,
        errorCode: err.code,
        errorMessage: err.message,
      };
    }

    const msg = err instanceof Error ? err.message : 'Unable to verify public profile.';
    return {
      verified: false,
      platform: params.platform,
      expectedCode,
      errorCode: msg.toLowerCase().includes('enter a valid') ? 'INVALID_HANDLE' : 'FETCH_FAILED',
      errorMessage: msg,
    };
  }
}

export async function refreshBioVerifiedSnapshot(params: {
  existingSnapshot: NormalizedSocialAnalytics;
  fetchImpl?: typeof fetch;
}): Promise<NormalizedSocialAnalytics> {
  const existing = params.existingSnapshot;
  const target = existing.profileUrl || existing.handle;
  const bioCode =
    typeof existing.metadata?.bioCode === 'string' ? existing.metadata.bioCode : '';
  const verifiedAt =
    typeof existing.metadata?.verifiedAt === 'string'
      ? existing.metadata.verifiedAt
      : existing.syncedAt;

  try {
    const fresh = await fetchPublicSocialProfile(
      existing.platform,
      target,
      params.fetchImpl ?? fetch,
      { allowThirdPartyLookup: false }
    );
    const updated = buildBioVerifiedSnapshot({
      profile: {
        ...fresh,
        followers: fresh.followers > 0 ? fresh.followers : existing.followers,
        totalViews: fresh.totalViews > 0 ? fresh.totalViews : existing.totalViews,
        contentCount: fresh.contentCount ?? existing.contentCount,
        recentContent:
          fresh.recentContent.length > 0 ? fresh.recentContent : existing.recentContent,
      },
      bioCode,
      verifiedAt,
    });
    return {
      ...updated,
      metadata: {
        ...updated.metadata,
        verifiedAt,
        lastRefreshedAt: new Date().toISOString(),
      },
    };
  } catch {
    // Public rate-limit / temporary login-wall during background refresh:
    // preserve the already-verified snapshot instead of breaking connected status.
    return existing;
  }
}
