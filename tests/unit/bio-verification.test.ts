import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bioContainsCode,
  buildPendingReviewSnapshot,
  generateBioVerificationCode,
  parseCompactCount,
  parseSocialHandleOrUrl,
  refreshBioVerifiedSnapshot,
  verifyBioOwnership,
} from '../../src/lib/social/bio-verification';

test('generateBioVerificationCode produces deterministic, per-platform TIA codes', () => {
  const igCode1 = generateBioVerificationCode('user_abc123', 'instagram');
  const igCode2 = generateBioVerificationCode('user_abc123', 'instagram');
  const ytCode = generateBioVerificationCode('user_abc123', 'youtube');
  const fbCode = generateBioVerificationCode('user_abc123', 'facebook');
  const xCode = generateBioVerificationCode('user_abc123', 'x');
  const otherUserCode = generateBioVerificationCode('user_xyz999', 'instagram');

  assert.equal(igCode1, igCode2);
  assert.match(igCode1, /^TIA-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
  assert.notEqual(igCode1, ytCode);
  assert.notEqual(igCode1, fbCode);
  assert.notEqual(igCode1, xCode);
  assert.notEqual(igCode1, otherUserCode);
});

test('bioContainsCode matches case-insensitively and strips zero-width chars', () => {
  assert.equal(bioContainsCode('Creator & designer · TIA-7k9m2p · Collabs', 'TIA-7K9M2P'), true);
  assert.equal(bioContainsCode('Bio\u200BTIA-7K9M2P\uFEFFhere', 'TIA-7K9M2P'), true);
  assert.equal(bioContainsCode('Creator bio without code', 'TIA-7K9M2P'), false);
  assert.equal(bioContainsCode('', 'TIA-7K9M2P'), false);
});

test('parseCompactCount parses compact follower & subscriber strings accurately', () => {
  assert.equal(parseCompactCount('12.4K Followers'), 12400);
  assert.equal(parseCompactCount('1.25M subscribers'), 1250000);
  assert.equal(parseCompactCount('45,890'), 45890);
  assert.equal(parseCompactCount('980'), 980);
  assert.equal(parseCompactCount(''), 0);
});

test('parseSocialHandleOrUrl normalizes handles and URLs across all 4 platforms', () => {
  const yt1 = parseSocialHandleOrUrl('youtube', '@mkbhd');
  assert.equal(yt1.handle, '@mkbhd');
  assert.equal(yt1.profileUrl, 'https://www.youtube.com/@mkbhd');

  const yt2 = parseSocialHandleOrUrl('youtube', 'https://www.youtube.com/channel/UCBJycsmduvYEL83R_U4JriQ');
  assert.equal(yt2.lookupType, 'channel_id');
  assert.equal(yt2.profileUrl, 'https://www.youtube.com/channel/UCBJycsmduvYEL83R_U4JriQ');

  const ig = parseSocialHandleOrUrl('instagram', 'https://www.instagram.com/sydart.studio/?hl=en');
  assert.equal(ig.handle, '@sydart.studio');
  assert.equal(ig.profileUrl, 'https://www.instagram.com/sydart.studio/');

  const fb = parseSocialHandleOrUrl('facebook', 'https://facebook.com/profile.php?id=100064891234567');
  assert.equal(fb.lookupType, 'profile_id');
  assert.equal(fb.lookupValue, '100064891234567');

  const x = parseSocialHandleOrUrl('x', 'https://twitter.com/vercel');
  assert.equal(x.handle, '@vercel');
  assert.equal(x.profileUrl, 'https://x.com/vercel');

  assert.throws(() => parseSocialHandleOrUrl('instagram', 'https://instagram.com/accounts/login'));
});

test('verifyBioOwnership verifies YouTube public channel when code is present and rejects when missing', async () => {
  const userId = 'user_yt_test';
  const expectedCode = generateBioVerificationCode(userId, 'youtube');
  const prevYtKey = process.env.YOUTUBE_API_KEY;
  const prevGoogleKey = process.env.GOOGLE_API_KEY;
  delete process.env.YOUTUBE_API_KEY;
  delete process.env.GOOGLE_API_KEY;

  try {
    const htmlWithCode = `
      <html>
        <head>
          <title>Syd Art Studio - YouTube</title>
          <meta property="og:image" content="https://yt3.googleusercontent.com/avatar.jpg" />
          <meta property="og:description" content="Illustration and design ${expectedCode}" />
        </head>
        <body>
          <script>
            var ytInitialData = {
              "metadata": {
                "channelMetadataRenderer": {
                  "externalId": "UC1234567890ABCDEF",
                  "title": "Syd Art Studio",
                  "description": "Illustration and 3D design. Verify: ${expectedCode}",
                  "vanityChannelUrl": "https://www.youtube.com/@sydartstudio"
                }
              },
              "header": {
                "pageHeaderRenderer": {
                  "content": { "simpleText": "42.5K subscribers" }
                }
              }
            };
          </script>
        </body>
      </html>
    `;

    const passOutcome = await verifyBioOwnership({
      userId,
      platform: 'youtube',
      handleOrUrl: '@sydartstudio',
      fetchImpl: async () => new Response(htmlWithCode, { status: 200 }),
    });

    assert.equal(passOutcome.verified, true);
    assert.equal(passOutcome.snapshot?.status, 'connected');
    assert.equal(passOutcome.snapshot?.followers, 42500);
    assert.equal(passOutcome.snapshot?.metadata?.authSource, 'bio_code');
    assert.equal(passOutcome.snapshot?.metadata?.bioCode, expectedCode);

    const htmlWithoutCode = htmlWithCode.replaceAll(expectedCode, 'NO-CODE-HERE');
    const failOutcome = await verifyBioOwnership({
      userId,
      platform: 'youtube',
      handleOrUrl: '@sydartstudio',
      fetchImpl: async () => new Response(htmlWithoutCode, { status: 200 }),
    });

    assert.equal(failOutcome.verified, false);
    assert.equal(failOutcome.errorCode, 'CODE_NOT_FOUND');
  } finally {
    if (prevYtKey !== undefined) process.env.YOUTUBE_API_KEY = prevYtKey;
    if (prevGoogleKey !== undefined) process.env.GOOGLE_API_KEY = prevGoogleKey;
  }
});

test('verifyBioOwnership handles Instagram SSR meta HTML, web_profile_info success, and login-wall failure', async () => {
  const userId = 'user_ig_test';
  const expectedCode = generateBioVerificationCode(userId, 'instagram');

  // Realistic SSR HTML returned to standard meta fetch (entities encoded, content before name)
  const igSsrHtml = `
    <html>
      <head>
        <title>Creator Hub (&#064;creatorhub) &#x2022; Instagram photos and videos</title>
        <meta property="og:title" content="Creator Hub (&#064;creatorhub) &#x2022; Instagram photos and videos" />
        <meta property="og:description" content="14.2K Followers, 210 Following, 89 Posts - See Instagram photos and videos from Creator Hub (&#064;creatorhub)" />
        <meta content="14.2K Followers, 210 Following, 89 Posts - Creator Hub (&#064;creatorhub) on Instagram: &quot;Design &amp; Video ${expectedCode}&quot;" name="description" />
      </head>
    </html>
  `;

  const htmlPass = await verifyBioOwnership({
    userId,
    platform: 'instagram',
    handleOrUrl: 'creatorhub',
    fetchImpl: async () => new Response(igSsrHtml, { status: 200 }),
  });

  assert.equal(htmlPass.verified, true);
  assert.equal(htmlPass.snapshot?.displayName, 'Creator Hub');
  assert.equal(htmlPass.snapshot?.followers, 14200);
  assert.equal(htmlPass.snapshot?.contentCount, 89);

  const igJson = {
    data: {
      user: {
        id: '17841400001',
        username: 'creatorhub',
        full_name: 'Creator Hub',
        biography: `Visual storytelling | ${expectedCode}`,
        profile_pic_url_hd: 'https://cdn.example.com/ig.jpg',
        edge_followed_by: { count: 10000 },
        edge_owner_to_timeline_media: {
          count: 55,
          edges: [
            {
              node: {
                id: 'post_1',
                shortcode: 'C123',
                is_video: true,
                video_view_count: 15000,
                taken_at_timestamp: 1700000000,
                edge_liked_by: { count: 500 },
                edge_media_to_comment: { count: 100 },
                edge_media_to_caption: { edges: [{ node: { text: 'Behind the scenes' } }] },
              },
            },
          ],
        },
      },
    },
  };

  const passOutcome = await verifyBioOwnership({
    userId,
    platform: 'instagram',
    handleOrUrl: 'creatorhub',
    fetchImpl: async () =>
      new Response(JSON.stringify(igJson), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
  });

  assert.equal(passOutcome.verified, true);
  assert.equal(passOutcome.snapshot?.followers, 10000);
  assert.equal(passOutcome.snapshot?.totalViews, 15000);
  assert.equal(passOutcome.snapshot?.engagementMetrics.engagementRate, 6);
  assert.equal(passOutcome.snapshot?.recentContent.length, 1);

  // Login-wall simulation must return verified: false honestly (never fake connected)
  const loginWallOutcome = await verifyBioOwnership({
    userId,
    platform: 'instagram',
    handleOrUrl: 'creatorhub',
    fetchImpl: async (input) => {
      const url = String(input);
      if (url.includes('web_profile_info')) {
        return new Response('Unauthorized', { status: 401 });
      }
      const res = new Response('<html><title>Login • Instagram</title></html>', {
        status: 200,
      });
      Object.defineProperty(res, 'url', {
        value: 'https://www.instagram.com/accounts/login/',
      });
      return res;
    },
  });

  assert.equal(loginWallOutcome.verified, false);
  assert.equal(loginWallOutcome.errorCode, 'LOGIN_WALL');
});

test('verifyBioOwnership verifies Facebook public page and refresh preserves snapshot on rate limit', async () => {
  const userId = 'user_fb_test';
  const expectedCode = generateBioVerificationCode(userId, 'facebook');

  const fbHtml = `
    <html>
      <head>
        <title>Syd Studio | Facebook</title>
        <meta property="og:title" content="Syd Studio | Facebook" />
        <meta property="og:description" content="Syd Studio. 18.2K likes · Art studio truncated..." />
      </head>
      <body>
        <script type="application/json">{"text":"Long page intro past og truncation limit. ${expectedCode}"}</script>
      </body>
    </html>
  `;

  const fbOutcome = await verifyBioOwnership({
    userId,
    platform: 'facebook',
    handleOrUrl: 'https://www.facebook.com/sydstudio',
    fetchImpl: async () => new Response(fbHtml, { status: 200 }),
  });

  assert.equal(fbOutcome.verified, true);
  assert.equal(fbOutcome.snapshot?.displayName, 'Syd Studio');
  assert.equal(fbOutcome.snapshot?.followers, 18200);

  // Simulate rate limit during later background refresh -> preserves existing verified snapshot
  const preserved = await refreshBioVerifiedSnapshot({
    existingSnapshot: fbOutcome.snapshot!,
    fetchImpl: async () => new Response('Rate limited', { status: 429 }),
  });

  assert.equal(preserved.status, 'connected');
  assert.equal(preserved.followers, 18200);
});

test('verifyBioOwnership uses Bright Data MCP fallback when direct Instagram is login-walled', async () => {
  const userId = 'user_bd_test';
  const expectedCode = generateBioVerificationCode(userId, 'instagram');
  const prevKey = process.env.BRIGHTDATA_API_KEY;
  process.env.BRIGHTDATA_API_KEY = 'test-brightdata-token';

  try {
    const bdEnvelope =
      'SECURITY NOTICE\n=====UNTRUSTED_abc123_BEGIN=====\n' +
      JSON.stringify({
        snapshot_id: 'sd_test123',
        status: 'ready',
        data: [
          {
            account: 'zawrindustries',
            id: '41732949733',
            full_name: 'Zawr Industries',
            followers: 15,
            posts_count: 1,
            biography: `Building industries · ${expectedCode}`,
            posts: [{ id: 'p1', likes: 3, comments: 0, caption: 'Launch' }],
          },
        ],
      }) +
      '\n=====UNTRUSTED_abc123_END=====';

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.startsWith('https://mcp.brightdata.com/mcp')) {
        const body = JSON.parse(String(init?.body || '{}')) as { method?: string };
        if (body.method === 'initialize') {
          return new Response(
            'event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"capabilities":{}}}\n\n',
            { status: 200, headers: { 'mcp-session-id': 'sid_1' } }
          );
        }
        return new Response(
          `event: message\ndata: ${JSON.stringify({
            jsonrpc: '2.0',
            id: 2,
            result: { content: [{ type: 'text', text: bdEnvelope }] },
          })}\n\n`,
          { status: 200 }
        );
      }
      // Simulate datacenter login wall on direct fetch
      const wall = new Response('<html><title>Login</title></html>', { status: 200 });
      Object.defineProperty(wall, 'url', {
        value: 'https://www.instagram.com/accounts/login/',
      });
      return wall;
    };

    const outcome = await verifyBioOwnership({
      userId,
      platform: 'instagram',
      handleOrUrl: 'https://www.instagram.com/zawrindustries/',
      fetchImpl: mockFetch,
    });

    assert.equal(outcome.verified, true);
    assert.equal(outcome.profile?.source, 'brightdata_instagram_profile');
    assert.equal(outcome.snapshot?.followers, 15);
    assert.equal(outcome.snapshot?.engagementMetrics.engagementRate, 20);
  } finally {
    if (prevKey === undefined) delete process.env.BRIGHTDATA_API_KEY;
    else process.env.BRIGHTDATA_API_KEY = prevKey;
  }
});

test('buildPendingReviewSnapshot creates isolated pending_review status for Option 3 Admin queue', () => {
  const snap = buildPendingReviewSnapshot({
    platform: 'instagram',
    handleOrUrl: 'https://www.instagram.com/zawrindustries/',
    bioCode: 'TIA-6VZSXN',
  });

  assert.equal(snap.status, 'pending_review');
  assert.equal(snap.handle, '@zawrindustries');
  assert.equal(snap.followers, 0);
  assert.equal(snap.metadata?.bioCode, 'TIA-6VZSXN');
  assert.equal(snap.metadata?.pendingReview, true);
});
