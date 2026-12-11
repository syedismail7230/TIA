import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMetaAuthorizeUrl,
  createSignedMetaOAuthState,
  decryptMetaToken,
  encryptMetaToken,
  sanitizeMetaReturnPath,
  verifySignedMetaOAuthState,
} from '../../src/lib/social/meta-oauth';
import {
  buildInstagramAuthorizeUrl,
  createSignedInstagramOAuthState,
  verifySignedInstagramOAuthState,
} from '../../src/lib/social/instagram-oauth';

test('buildMetaAuthorizeUrl requests only Instagram/Page scopes and never email', () => {
  process.env.META_APP_ID = '1612758976868633';
  const urlStr = buildMetaAuthorizeUrl({
    redirectUri: 'https://www.theinfluencers.agency/api/social/meta/callback',
    stateToken: 'test_state',
    reauthorize: true,
  });

  const url = new URL(urlStr);
  assert.equal(url.origin, 'https://www.facebook.com');
  assert.equal(url.searchParams.get('client_id'), '1612758976868633');
  assert.equal(
    url.searchParams.get('redirect_uri'),
    'https://www.theinfluencers.agency/api/social/meta/callback'
  );
  assert.equal(url.searchParams.get('auth_type'), 'rerequest');

  const scopes = (url.searchParams.get('scope') || '').split(',');
  assert.deepEqual(scopes, [
    'pages_show_list',
    'pages_read_engagement',
    'instagram_basic',
    'instagram_manage_insights',
  ]);
  assert.equal(scopes.includes('email'), false);
});

test('encryptMetaToken and decryptMetaToken round-trip securely', () => {
  const secretToken = 'EAAGm0PX4ZCpsBA_sample_meta_token_123456';
  const encrypted = encryptMetaToken(secretToken);
  assert.notEqual(encrypted, secretToken);
  assert.equal(encrypted.split(':').length, 3);
  assert.equal(decryptMetaToken(encrypted), secretToken);
});

test('signed Meta OAuth state validates HMAC + nonce and blocks open redirects', () => {
  assert.equal(sanitizeMetaReturnPath('//evil.com'), '/creator?tab=social-media');
  assert.equal(sanitizeMetaReturnPath('https://evil.com'), '/creator?tab=social-media');
  assert.equal(sanitizeMetaReturnPath('/creator?tab=social-media'), '/creator?tab=social-media');

  const { stateToken, nonce } = createSignedMetaOAuthState({
    userId: 'user_abc123',
    platform: 'instagram',
    returnTo: '/register?role=CREATOR&step=3',
  });

  const verified = verifySignedMetaOAuthState(stateToken, nonce);
  assert.equal(verified.userId, 'user_abc123');
  assert.equal(verified.platform, 'instagram');
  assert.equal(verified.returnTo, '/register?role=CREATOR&step=3');

  assert.throws(() => verifySignedMetaOAuthState(`${stateToken}tampered`, nonce));
  assert.throws(() => verifySignedMetaOAuthState(stateToken, 'wrong_nonce'));
});

test('buildInstagramAuthorizeUrl targets instagram.com with instagram_business_basic and no Facebook requirement', () => {
  process.env.INSTAGRAM_CLIENT_ID = '1697244028052808';
  const { stateToken, nonce } = createSignedInstagramOAuthState({
    userId: 'user_ig_only',
    returnTo: '/creator?tab=social-media',
  });

  const urlStr = buildInstagramAuthorizeUrl({
    redirectUri: 'https://www.theinfluencers.agency/api/social/instagram/callback',
    stateToken,
  });

  const url = new URL(urlStr);
  assert.equal(url.origin, 'https://www.instagram.com');
  assert.equal(url.pathname, '/oauth/authorize');
  assert.equal(url.searchParams.get('client_id'), '1697244028052808');
  assert.equal(url.searchParams.get('enable_fb_login'), '0');
  assert.equal(
    url.searchParams.get('redirect_uri'),
    'https://www.theinfluencers.agency/api/social/instagram/callback'
  );
  assert.equal(url.searchParams.get('scope'), 'instagram_business_basic');

  const verified = verifySignedInstagramOAuthState(stateToken, nonce);
  assert.equal(verified.userId, 'user_ig_only');
  assert.equal(verified.platform, 'instagram');
});
