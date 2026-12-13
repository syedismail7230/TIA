'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { SlidersHorizontal, ShieldCheck } from 'lucide-react';

export interface CookieConsentState {
  necessary: true;
  analytics: boolean;
  personalization: boolean;
  status: 'all' | 'necessary' | 'custom';
  updatedAt: string;
  version: string;
}

const CONSENT_STORAGE_KEY = 'tia_cookie_consent';
const CONSENT_COOKIE_NAME = 'tia_cookie_consent';
const CONSENT_VERSION = '2026.1';

function readStoredConsent(): CookieConsentState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.version === CONSENT_VERSION) {
      return parsed as CookieConsentState;
    }
  } catch {
    // ignore corrupted local storage
  }
  return null;
}

function persistConsent(state: CookieConsentState) {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(state);
    window.localStorage.setItem(CONSENT_STORAGE_KEY, serialized);
    document.cookie = `${CONSENT_COOKIE_NAME}=${encodeURIComponent(
      state.status
    )}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // Non-blocking storage fallback
  }
}

export const CookieConsentBanner: React.FC = () => {
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(true);
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [savedConsent, setSavedConsent] = useState<CookieConsentState | null>(null);

  useEffect(() => {
    const existing = readStoredConsent();
    if (existing) {
      setSavedConsent(existing);
      setAnalyticsEnabled(Boolean(existing.analytics));
      setPersonalizationEnabled(Boolean(existing.personalization));
      setIsOpen(false);
    } else {
      setIsOpen(true);
    }
    setHydrated(true);
  }, []);

  const saveDecision = (
    status: CookieConsentState['status'],
    analytics: boolean,
    personalization: boolean
  ) => {
    const next: CookieConsentState = {
      necessary: true,
      analytics,
      personalization,
      status,
      updatedAt: new Date().toISOString(),
      version: CONSENT_VERSION,
    };
    persistConsent(next);
    setSavedConsent(next);
    setAnalyticsEnabled(analytics);
    setPersonalizationEnabled(personalization);
    setShowPreferences(false);
    setIsOpen(false);
  };

  if (!hydrated) return null;

  return (
    <div style={{ maxWidth: '1440px', margin: '18px auto 0 auto' }}>
      {!isOpen ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            padding: '6px 12px',
            fontSize: '12px',
            color: '#64748B',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck size={14} color="#059669" />
            <span>
              Cookie preferences saved ({savedConsent?.status === 'all' ? 'All cookies enabled' : savedConsent?.status === 'necessary' ? 'Essential only' : 'Custom settings'}).
            </span>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '16px' }}>
            <button
              type="button"
              onClick={() => {
                setShowPreferences(true);
                setIsOpen(true);
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                fontSize: '12px',
                fontWeight: 600,
                color: '#0052FF',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <SlidersHorizontal size={12} />
              <span>Cookie Settings</span>
            </button>
            <Link href="/privacy" style={{ color: '#475569', textDecoration: 'none', fontWeight: 500 }}>
              Privacy Policy
            </Link>
          </div>
        </div>
      ) : (
        <div
          role="dialog"
          aria-label="Cookie consent preferences"
          style={{
            background: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(14px)',
            border: '1px solid #DBEAFE',
            borderRadius: '16px',
            padding: '18px 22px',
            boxShadow: '0 12px 32px -12px rgba(15, 23, 42, 0.08)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div style={{ flex: '1 1 420px', minWidth: '240px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0F172A', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <ShieldCheck size={16} color="#0052FF" />
                <span>Your Privacy &amp; Cookie Preferences</span>
              </div>
              <p style={{ margin: 0, fontSize: '12.5px', color: '#475569', lineHeight: 1.55 }}>
                We use strictly necessary cookies to keep your session secure, and optional cookies for analytics and creator-brand matching. Read our{' '}
                <Link href="/privacy" style={{ color: '#0052FF', fontWeight: 600, textDecoration: 'underline' }}>
                  Privacy Policy
                </Link>
                .
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setShowPreferences((prev) => !prev)}
                style={{
                  backgroundColor: '#F8FAFC',
                  color: '#334155',
                  border: '1px solid #CBD5E1',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <SlidersHorizontal size={13} />
                <span>{showPreferences ? 'Hide Options' : 'Customize'}</span>
              </button>

              <button
                type="button"
                onClick={() => saveDecision('necessary', false, false)}
                style={{
                  backgroundColor: '#FFFFFF',
                  color: '#0F172A',
                  border: '1px solid #CBD5E1',
                  padding: '8px 16px',
                  borderRadius: '10px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Reject Non-Essential
              </button>

              <button
                type="button"
                onClick={() => saveDecision('all', true, true)}
                style={{
                  backgroundColor: '#0052FF',
                  color: '#FFFFFF',
                  border: '1px solid #0052FF',
                  padding: '8px 18px',
                  borderRadius: '10px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 2px 10px rgba(0, 82, 255, 0.2)',
                }}
              >
                Accept All
              </button>
            </div>
          </div>

          {showPreferences && (
            <div
              style={{
                marginTop: '16px',
                paddingTop: '16px',
                borderTop: '1px solid #E2E8F0',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                gap: '12px',
              }}
            >
              <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>Strictly Necessary</span>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#059669', backgroundColor: '#ECFDF5', padding: '2px 8px', borderRadius: '9999px' }}>
                    Always On
                  </span>
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', lineHeight: 1.45 }}>
                  Required for authentication, session security, CSRF protection, and payment workflows.
                </div>
              </div>

              <label
                style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  cursor: 'pointer',
                  display: 'block',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>Analytics &amp; Performance</span>
                  <input
                    type="checkbox"
                    checked={analyticsEnabled}
                    onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: '#0052FF', cursor: 'pointer' }}
                  />
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', lineHeight: 1.45 }}>
                  Helps us measure page performance and resolve loading bottlenecks.
                </div>
              </label>

              <label
                style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  cursor: 'pointer',
                  display: 'block',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>Personalization &amp; Match</span>
                  <input
                    type="checkbox"
                    checked={personalizationEnabled}
                    onChange={(e) => setPersonalizationEnabled(e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: '#0052FF', cursor: 'pointer' }}
                  />
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', lineHeight: 1.45 }}>
                  Remembers your niche filters, currency preferences, and marketplace view settings.
                </div>
              </label>

              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() =>
                    saveDecision(
                      analyticsEnabled && personalizationEnabled
                        ? 'all'
                        : !analyticsEnabled && !personalizationEnabled
                        ? 'necessary'
                        : 'custom',
                      analyticsEnabled,
                      personalizationEnabled
                    )
                  }
                  style={{
                    backgroundColor: '#0F172A',
                    color: '#FFFFFF',
                    border: 'none',
                    padding: '8px 18px',
                    borderRadius: '10px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Save Preferences
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
