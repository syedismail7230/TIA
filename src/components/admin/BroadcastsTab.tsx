'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  Users,
} from 'lucide-react';

interface BroadcastsTabProps {
  showToast: (message: string, type?: 'success' | 'error') => void;
}

type SegmentKey = 'ALL_SUBSCRIBERS' | 'CREATORS' | 'BRANDS' | 'NEWSLETTER';

export function BroadcastsTab({ showToast }: BroadcastsTabProps) {
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [resendConfigured, setResendConfigured] = useState(false);
  const [fromAddress, setFromAddress] = useState('');
  const [audience, setAudience] = useState({
    creatorsCount: 0,
    brandsCount: 0,
    newsletterCount: 0,
    allSubscribersCount: 0,
    unsubscribedCount: 0,
  });
  const [broadcasts, setBroadcasts] = useState<any[]>([]);

  const [segment, setSegment] = useState<SegmentKey>('ALL_SUBSCRIBERS');
  const [subject, setSubject] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [badgeText, setBadgeText] = useState('TIA ANNOUNCEMENT');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Explore Live Campaigns');
  const [ctaUrl, setCtaUrl] = useState('https://www.theinfluencers.agency/creator?tab=marketplace');
  const [testEmail, setTestEmail] = useState('');
  const [previewHtml, setPreviewHtml] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/broadcasts', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setResendConfigured(Boolean(data.resendConfigured));
        setFromAddress(data.fromAddress || '');
        if (data.audience) setAudience(data.audience);
        setBroadcasts(Array.isArray(data.broadcasts) ? data.broadcasts : []);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load broadcast data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRenderPreview = async () => {
    try {
      const res = await fetch('/api/admin/broadcasts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'PREVIEW',
          segment,
          subject,
          previewText,
          badgeText,
          title: title || subject,
          body,
          ctaLabel,
          ctaUrl,
        }),
      });
      const data = await res.json();
      if (data.success && data.html) {
        setPreviewHtml(data.html);
      }
    } catch {
      showToast('Failed to render email preview', 'error');
    }
  };

  const handleSend = async (isTest: boolean) => {
    if (!subject.trim() || !body.trim()) {
      showToast('Please enter both a subject and message body.', 'error');
      return;
    }
    if (isTest && !testEmail.trim()) {
      showToast('Enter a test recipient email first.', 'error');
      return;
    }

    setSending(true);
    try {
      const res = await fetch('/api/admin/broadcasts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'SEND',
          segment,
          subject: subject.trim(),
          previewText: previewText.trim(),
          badgeText: badgeText.trim(),
          title: (title || subject).trim(),
          body: body.trim(),
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
          sendTestToEmail: isTest ? testEmail.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Resend broadcast failed');
      }

      if (isTest) {
        showToast(
          `Test email sent to ${testEmail.trim()} via ${data.provider === 'resend' ? 'Resend' : 'SMTP fallback'}`
        );
      } else {
        showToast(`Broadcast sent via Resend to ${data.recipientCount} subscriber(s)!`);
        setSubject('');
        setTitle('');
        setPreviewText('');
        setBody('');
        await loadData();
      }
    } catch (err: any) {
      showToast(err?.message || 'Unable to send broadcast', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Header Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
            Resend Broadcasts &amp; Audiences
          </h1>
          <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>
            Sync creator, brand, and footer newsletter contacts to Resend Segments and dispatch branded announcements with 1-click unsubscribe.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 700,
              backgroundColor: resendConfigured ? '#ECFDF5' : '#FFFBEB',
              border: resendConfigured ? '1px solid #A7F3D0' : '1px solid #FDE68A',
              color: resendConfigured ? '#065F46' : '#92400E',
            }}
          >
            {resendConfigured ? <CheckCircle2 size={14} color="#059669" /> : <ShieldAlert size={14} color="#D97706" />}
            <span>{resendConfigured ? 'Resend API Connected' : 'Add RESEND_API_KEY in Env'}</span>
          </span>

          <button
            type="button"
            onClick={() => void loadData()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #CBD5E1',
              fontSize: '12px',
              fontWeight: 700,
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Sync Stats</span>
          </button>
        </div>
      </div>

      {/* Missing RESEND_API_KEY Warning Banner */}
      {!loading && !resendConfigured && (
        <div
          style={{
            backgroundColor: '#FFFBEB',
            border: '1px solid #FDE68A',
            borderRadius: '14px',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            color: '#92400E',
            fontSize: '13px',
            lineHeight: 1.55,
          }}
        >
          <ShieldAlert size={18} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Resend API key not active on this server:</strong> Add <code>RESEND_API_KEY</code> in{' '}
            <strong>Vercel → Settings → Environment Variables</strong> and redeploy to send Resend Audience Broadcasts.{' '}
            <strong>Send Test Email</strong> still works right now via email fallback.
          </div>
        </div>
      )}

      {/* Audience Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px' }}>
        {[
          { label: 'All Subscribers', value: audience.allSubscribersCount, sub: 'Deduplicated total reach', color: '#0052FF' },
          { label: 'Creators Segment', value: audience.creatorsCount, sub: 'Registered creators', color: '#0F172A' },
          { label: 'Brands & Agencies', value: audience.brandsCount, sub: 'Verified brand members', color: '#0F172A' },
          { label: 'Newsletter Opt-Ins', value: audience.newsletterCount, sub: `${audience.unsubscribedCount} unsubscribed`, color: '#059669' },
        ].map((card) => (
          <div
            key={card.label}
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '14px',
              padding: '16px 18px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
              <span>{card.label}</span>
              <Users size={15} color="#0052FF" />
            </div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: card.color, marginTop: '8px' }}>
              {card.value.toLocaleString()}
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Composer + Live Preview Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px', alignItems: 'start' }}>
        {/* Left: Broadcast Composer */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '16px',
            padding: '22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Mail size={17} color="#0052FF" />
              <h2 style={{ fontSize: '16px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                Compose Broadcast
              </h2>
            </div>
            {fromAddress && (
              <span style={{ fontSize: '11px', color: '#64748B' }}>From: {fromAddress}</span>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
              Target Audience Segment
            </label>
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value as SegmentKey)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #CBD5E1',
                fontSize: '13px',
                backgroundColor: '#FFFFFF',
              }}
            >
              <option value="ALL_SUBSCRIBERS">All Subscribers ({audience.allSubscribersCount})</option>
              <option value="CREATORS">Creators Only ({audience.creatorsCount})</option>
              <option value="BRANDS">Brands &amp; Agencies ({audience.brandsCount})</option>
              <option value="NEWSLETTER">Newsletter Opt-Ins ({audience.newsletterCount})</option>
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                Badge Tag
              </label>
              <input
                type="text"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="TIA ANNOUNCEMENT"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                Email Subject *
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="New High-Paying Brand Drops This Week"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                Headline (defaults to Subject)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Headline inside email card"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                Inbox Preview Subtitle
              </label>
              <input
                type="text"
                value={previewText}
                onChange={(e) => setPreviewText(e.target.value)}
                placeholder="Short summary shown in inbox preview"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
              Broadcast Message *
            </label>
            <textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your update for creators or brands. Separate paragraphs with a blank line."
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #CBD5E1',
                fontSize: '13px',
                lineHeight: 1.55,
                resize: 'vertical',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                CTA Button Text (optional)
              </label>
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                CTA Destination URL
              </label>
              <input
                type="url"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          {/* Test Email + Submit Actions */}
          <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Send test preview to email..."
                style={{ flex: '1 1 200px', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px' }}
              />
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleSend(true)}
                style={{
                  padding: '9px 14px',
                  borderRadius: '10px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: '#0F172A',
                  cursor: sending ? 'wait' : 'pointer',
                  opacity: sending ? 0.7 : 1,
                }}
              >
                {sending ? 'Sending...' : 'Send Test Email'}
              </button>
              <button
                type="button"
                onClick={() => void handleRenderPreview()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 14px',
                  borderRadius: '10px',
                  backgroundColor: '#EFF6FF',
                  border: '1px solid #BFDBFE',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: '#0052FF',
                  cursor: 'pointer',
                }}
              >
                <Eye size={14} />
                <span>Preview HTML</span>
              </button>
            </div>

            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSend(false)}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '12px 18px',
                borderRadius: '12px',
                border: 'none',
                backgroundColor: '#0052FF',
                color: '#FFFFFF',
                fontSize: '13.5px',
                fontWeight: 700,
                cursor: sending ? 'wait' : 'pointer',
                opacity: sending ? 0.75 : 1,
                boxShadow: '0 8px 20px rgba(0, 82, 255, 0.22)',
              }}
            >
              <Send size={15} />
              <span>{sending ? 'Dispatching via Resend...' : 'Send Broadcast via Resend'}</span>
            </button>
          </div>
        </div>

        {/* Right: Rendered Email Preview */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '16px',
            padding: '18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
              Live Email Preview
            </h3>
            <span style={{ fontSize: '11.5px', color: '#64748B' }}>Includes Resend 1-click unsubscribe</span>
          </div>

          {previewHtml ? (
            <iframe
              title="Resend Broadcast Preview"
              srcDoc={previewHtml}
              style={{
                width: '100%',
                height: '520px',
                border: '1px solid #E2E8F0',
                borderRadius: '12px',
                backgroundColor: '#F8FAFC',
              }}
            />
          ) : (
            <div
              style={{
                height: '320px',
                border: '1px dashed #CBD5E1',
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '24px',
                color: '#64748B',
                fontSize: '13px',
                gap: '8px',
              }}
            >
              <Eye size={22} color="#94A3B8" />
              <div>Click <strong>Preview HTML</strong> to inspect how your TIA Resend broadcast renders in inbox clients.</div>
            </div>
          )}
        </div>
      </div>

      {/* Sent Broadcast History */}
      <div className="admin-table-container">
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #E2E8F0', fontSize: '14px', fontWeight: 800, color: '#0F172A' }}>
          Broadcast History ({broadcasts.length})
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
              <th style={{ padding: '12px 16px' }}>Broadcast</th>
              <th style={{ padding: '12px 16px' }}>Segment</th>
              <th style={{ padding: '12px 16px' }}>Recipients</th>
              <th style={{ padding: '12px 16px' }}>Status</th>
              <th style={{ padding: '12px 16px' }}>Date</th>
            </tr>
          </thead>
          <tbody>
            {broadcasts.map((item) => (
              <tr key={item.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '12px 16px' }}>
                  <div style={{ fontWeight: 700, color: '#0F172A' }}>{item.subject || item.name}</div>
                  <div style={{ fontSize: '11px', color: '#64748B', fontFamily: 'monospace' }}>{item.id}</div>
                </td>
                <td style={{ padding: '12px 16px', color: '#334155', fontWeight: 600 }}>{item.segment}</td>
                <td style={{ padding: '12px 16px', color: '#0F172A', fontWeight: 700 }}>{item.recipientCount || '—'}</td>
                <td style={{ padding: '12px 16px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, background: '#EFF6FF', color: '#0052FF', padding: '3px 8px', borderRadius: '6px' }}>
                    {item.status}
                  </span>
                </td>
                <td style={{ padding: '12px 16px', fontSize: '12px', color: '#64748B' }}>
                  {new Date(item.createdAt).toLocaleString()}
                </td>
              </tr>
            ))}
            {broadcasts.length === 0 && !loading && (
              <tr>
                <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#64748B' }}>
                  No Resend broadcasts dispatched yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
