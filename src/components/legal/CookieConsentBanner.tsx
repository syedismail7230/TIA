'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, SlidersHorizontal, X } from 'lucide-react';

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
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(state));
    document.cookie = `${CONSENT_COOKIE_NAME}=${encodeURIComponent(
      state.status
    )}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // Non-blocking storage fallback
  }
}

export const CookieConsentBanner: React.FC = () => {
  const [hydrated, setHydrated] = useState(false);
  const [showFloatingPopup, setShowFloatingPopup] = useState(false);
  const [showPreferencesModal, setShowPreferencesModal] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(true);
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [savedConsent, setSavedConsent] = useState<CookieConsentState | null>(null);

  useEffect(() => {
    const existing = readStoredConsent();
    if (existing) {
      setSavedConsent(existing);
      setAnalyticsEnabled(Boolean(existing.analytics));
      setPersonalizationEnabled(Boolean(existing.personalization));
      setShowFloatingPopup(false);
    } else {
      setShowFloatingPopup(true);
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
    setShowPreferencesModal(false);
    setShowFloatingPopup(false);
  };

  if (!hydrated) return null;

  return (
    <>
      <style>{`
        .tia-cookie-floating {
          position: fixed;
          right: 24px;
          bottom: 24px;
          width: min(430px, calc(100vw - 48px));
          z-index: 120;
        }
        @media (max-width: 768px) {
          .tia-cookie-floating {
            left: 14px;
            right: 14px;
            bottom: 82px;
            width: auto;
          }
        }
      `}</style>

      {/* Subtle Footer Legal / Cookie Settings Row */}
      <div
        style={{
          maxWidth: '1440px',
          margin: '18px auto 0 auto',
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
          <ShieldCheck size={14} color={savedConsent ? '#059669' : '#0052FF'} />
          <span>
            {savedConsent
              ? `Cookie preferences saved (${
                  savedConsent.status === 'all'
                    ? 'All cookies enabled'
                    : savedConsent.status === 'necessary'
                    ? 'Essential only'
                    : 'Custom settings'
                }).`
              : 'Cookie consent controls active.'}
          </span>
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '16px' }}>
          <button
            type="button"
            onClick={() => setShowPreferencesModal(true)}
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

      {/* Floating Bottom-Right Cookie Consent Popup */}
      {showFloatingPopup && !showPreferencesModal && (
        <div
          role="dialog"
          aria-label="Cookie consent notice"
          className="tia-cookie-floating"
          style={{
            background: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid #DBEAFE',
            borderRadius: '18px',
            padding: '18px 20px',
            boxShadow: '0 20px 50px -12px rgba(15, 23, 42, 0.22), 0 4px 16px rgba(0, 82, 255, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>
              <ShieldCheck size={17} color="#0052FF" />
              <span>Your Privacy &amp; Cookies</span>
            </div>
            <button
              type="button"
              onClick={() => saveDecision('necessary', false, false)}
              aria-label="Reject non-essential cookies and close"
              title="Use essential cookies only"
              style={{
                background: '#F1F5F9',
                border: 'none',
                borderRadius: '50%',
                width: '26px',
                height: '26px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#64748B',
                cursor: 'pointer',
              }}
            >
              <X size={14} />
            </button>
          </div>

          <p style={{ margin: '0 0 14px 0', fontSize: '12.5px', color: '#475569', lineHeight: 1.55 }}>
            We use strictly necessary cookies to keep your session secure, and optional cookies for analytics and creator matching.{' '}
            <Link href="/privacy" style={{ color: '#0052FF', fontWeight: 600, textDecoration: 'underline' }}>
              Privacy Policy
            </Link>
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => saveDecision('all', true, true)}
              style={{
                flex: '1 1 110px',
                backgroundColor: '#0052FF',
                color: '#FFFFFF',
                border: '1px solid #0052FF',
                padding: '9px 14px',
                borderRadius: '10px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(0, 82, 255, 0.22)',
              }}
            >
              Accept All
            </button>

            <button
              type="button"
              onClick={() => saveDecision('necessary', false, false)}
              style={{
                flex: '1 1 130px',
                backgroundColor: '#FFFFFF',
                color: '#0F172A',
                border: '1px solid #CBD5E1',
                padding: '9px 12px',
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
              onClick={() => setShowPreferencesModal(true)}
              style={{
                backgroundColor: '#F8FAFC',
                color: '#334155',
                border: '1px solid #E2E8F0',
                padding: '9px 12px',
                borderRadius: '10px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <SlidersHorizontal size={12} />
              <span>Customize</span>
            </button>
          </div>
        </div>
      )}

      {/* Centered Granular Cookie Preferences Popup Modal */}
      {showPreferencesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manage cookie preferences"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 130,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPreferencesModal(false);
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid #DBEAFE',
              width: '100%',
              maxWidth: '540px',
              padding: '24px',
              boxShadow: '0 24px 60px -12px rgba(15, 23, 42, 0.25)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px', fontWeight: 800, color: '#0F172A' }}>
                <ShieldCheck size={19} color="#0052FF" />
                <span>Cookie Preferences</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPreferencesModal(false)}
                aria-label="Close cookie preferences"
                style={{
                  background: '#F1F5F9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748B',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#475569', lineHeight: 1.55 }}>
              Choose which cookie categories you allow. You can update your choices anytime from the footer. Read our{' '}
              <Link href="/privacy" style={{ color: '#0052FF', fontWeight: 600, textDecoration: 'underline' }}>
                Privacy Policy
              </Link>
              .
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px' }}>
              <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>Strictly Necessary Cookies</span>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#059669', backgroundColor: '#ECFDF5', padding: '2px 8px', borderRadius: '9999px' }}>
                    Always On
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748B', lineHeight: 1.45 }}>
                  Essential for sign-in sessions, CSRF security, and protected milestone transactions.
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>Analytics &amp; Performance</span>
                  <input
                    type="checkbox"
                    checked={analyticsEnabled}
                    onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: '#0052FF', cursor: 'pointer' }}
                  />
                </div>
                <div style={{ fontSize: '12px', color: '#64748B', lineHeight: 1.45 }}>
                  Helps us monitor loading speed and fix performance bottlenecks.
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>Personalization &amp; Matching</span>
                  <input
                    type="checkbox"
                    checked={personalizationEnabled}
                    onChange={(e) => setPersonalizationEnabled(e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: '#0052FF', cursor: 'pointer' }}
                  />
                </div>
                <div style={{ fontSize: '12px', color: '#64748B', lineHeight: 1.45 }}>
                  Remembers your niche filters, currency settings, and workspace preferences.
                </div>
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => saveDecision('necessary', false, false)}
                style={{
                  backgroundColor: '#FFFFFF',
                  color: '#334155',
                  border: '1px solid #CBD5E1',
                  padding: '9px 14px',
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
                  backgroundColor: '#EFF6FF',
                  color: '#0052FF',
                  border: '1px solid #BFDBFE',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Save Preferences
              </button>
              <button
                type="button"
                onClick={() => saveDecision('all', true, true)}
                style={{
                  backgroundColor: '#0052FF',
                  color: '#FFFFFF',
                  border: '1px solid #0052FF',
                  padding: '9px 18px',
                  borderRadius: '10px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Accept All
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
