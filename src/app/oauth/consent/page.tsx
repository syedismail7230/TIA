'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, CheckCircle2, XCircle, Loader2, ExternalLink, Lock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface OAuthClientInfo {
  id: string;
  name: string;
  uri: string;
  logo_uri: string;
}

interface AuthorizationDetails {
  authorization_id: string;
  redirect_uri: string;
  client: OAuthClientInfo;
  user: {
    id: string;
    email: string;
  };
  scope: string;
}

function OAuthConsentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const authorizationId = searchParams.get('authorization_id');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<'approve' | 'deny' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<AuthorizationDetails | null>(null);

  useEffect(() => {
    async function loadAuthorization() {
      if (!authorizationId) {
        setError('Missing authorization_id parameter in OAuth request.');
        setLoading(false);
        return;
      }

      const supabase = createClient();

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          const currentPath = `/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`;
          router.replace(`/login?redirect=${encodeURIComponent(currentPath)}`);
          return;
        }

        const { data, error: oauthErr } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
        if (oauthErr) {
          setError(oauthErr.message || 'Unable to load OAuth authorization request.');
          setLoading(false);
          return;
        }

        if (!data) {
          setError('Authorization request not found or has expired.');
          setLoading(false);
          return;
        }

        if ('redirect_url' in data && data.redirect_url) {
          window.location.href = data.redirect_url;
          return;
        }

        if ('authorization_id' in data) {
          setDetails(data as AuthorizationDetails);
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to inspect OAuth consent request.');
      } finally {
        setLoading(false);
      }
    }

    loadAuthorization();
  }, [authorizationId, router]);

  const handleDecision = async (decision: 'approve' | 'deny') => {
    if (!authorizationId) return;
    setSubmitting(decision);
    setError(null);

    try {
      const supabase = createClient();
      const res =
        decision === 'approve'
          ? await supabase.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
          : await supabase.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });

      if (res.error) {
        throw res.error;
      }

      if (res.data?.redirect_url) {
        window.location.href = res.data.redirect_url;
        return;
      }

      throw new Error('Authorization decision processed, but no redirect URL was returned.');
    } catch (err: any) {
      setError(err?.message || `Failed to ${decision} authorization request.`);
      setSubmitting(null);
    }
  };

  const scopes = (details?.scope || 'openid profile email')
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#F8FAFC',
        padding: '24px',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          padding: 'clamp(24px, 4vw, 36px)',
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.06)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
            <img src="/logo-cropped.png" alt="The Influencer's Agency" style={{ height: '30px', width: 'auto' }} />
          </Link>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#0052FF',
              background: '#EFF6FF',
              border: '1px solid #BFDBFE',
              padding: '3px 8px',
              letterSpacing: '0.03em',
            }}
          >
            OAUTH 2.1 CONSENT
          </span>
        </div>

        {loading && (
          <div style={{ textAlign: 'center', padding: '32px 0' }}>
            <Loader2 className="animate-spin" size={28} color="#0052FF" style={{ margin: '0 auto 12px' }} />
            <p style={{ fontSize: '14px', color: '#475569', margin: 0 }}>Verifying OAuth authorization request...</p>
          </div>
        )}

        {!loading && error && (
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '14px',
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#B91C1C',
                fontSize: '13px',
                marginBottom: '20px',
              }}
            >
              <XCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{error}</span>
            </div>
            <Link href="/login" className="tia-btn-secondary" style={{ width: '100%' }}>
              Return to TIA Login
            </Link>
          </div>
        )}

        {!loading && !error && details && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              {details.client?.logo_uri ? (
                <img
                  src={details.client.logo_uri}
                  alt={details.client.name}
                  style={{ width: '44px', height: '44px', objectFit: 'contain', border: '1px solid #E2E8F0', padding: '4px' }}
                />
              ) : (
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    background: '#EFF6FF',
                    border: '1px solid #BFDBFE',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#0052FF',
                  }}
                >
                  <ShieldCheck size={22} />
                </div>
              )}
              <div>
                <h1 style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                  Authorize {details.client?.name || 'Application'}
                </h1>
                {details.client?.uri && (
                  <a
                    href={details.client.uri}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '12px',
                      color: '#0052FF',
                      marginTop: '2px',
                    }}
                  >
                    <span>{details.client.uri}</span>
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>
            </div>

            <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5, marginBottom: '16px' }}>
              This application wants to access your <strong>The Influencer&apos;s Agency</strong> account signed in as{' '}
              <strong style={{ color: '#0F172A' }}>{details.user?.email}</strong>.
            </p>

            <div
              style={{
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                padding: '14px 16px',
                marginBottom: '20px',
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: '10px' }}>
                Requested Permissions
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {scopes.map((scope) => (
                  <div key={scope} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#0F172A' }}>
                    <CheckCircle2 size={15} color="#059669" />
                    <span>
                      Access <code>{scope}</code> identity information
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => handleDecision('deny')}
                className="tia-btn-secondary"
                style={{ flex: 1 }}
              >
                {submitting === 'deny' ? 'Denying...' : 'Deny'}
              </button>
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => handleDecision('approve')}
                className="tia-btn-primary"
                style={{ flex: 1 }}
              >
                {submitting === 'approve' ? 'Authorizing...' : 'Allow Access'}
              </button>
            </div>

            <div
              style={{
                marginTop: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11.5px',
                color: '#64748B',
              }}
            >
              <Lock size={12} />
              <span>Redirect target: {details.redirect_uri}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OAuthConsentPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC', color: '#64748B' }}>
          Loading OAuth Consent...
        </div>
      }
    >
      <OAuthConsentContent />
    </Suspense>
  );
}
