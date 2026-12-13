'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const BRAND_CATEGORIES = [
  'Technology & SaaS',
  'Fashion & Apparel',
  'Beauty & Skincare',
  'Food & Culinary',
  'Health & Fitness',
  'Finance & Fintech',
  'Home & Lifestyle',
  'Automobile & EV',
  'Travel & Hospitality',
  'Gaming & Entertainment',
  'Consumer Goods / Other',
];

const BUDGET_OPTIONS = [
  '₹8,000 – ₹20,000 (Micro Creator Pilot)',
  '₹20,000 – ₹50,000 (Multi-Creator Drop)',
  '₹50,000 – ₹1,50,000 (Growth Campaign)',
  '₹1,50,000+ (Full Launch / Multi-Platform)',
  'USD / Global Currency ($500 – $5,000+)',
];

const PLATFORM_OPTIONS = [
  { id: 'INSTAGRAM', label: 'Instagram' },
  { id: 'YOUTUBE', label: 'YouTube' },
  { id: 'X', label: 'X (Twitter)' },
  { id: 'FACEBOOK', label: 'Facebook' },
  { id: 'LINKEDIN', label: 'LinkedIn' },
];

export function BrandListingForm() {
  const [companyName, setCompanyName] = useState('');
  const [website, setWebsite] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [category, setCategory] = useState('Technology & SaaS');
  const [estimatedBudget, setEstimatedBudget] = useState(BUDGET_OPTIONS[1]);
  const [platforms, setPlatforms] = useState<string[]>(['INSTAGRAM', 'YOUTUBE']);
  const [deliverables, setDeliverables] = useState('');
  const [timeline, setTimeline] = useState('');
  const [campaignGoal, setCampaignGoal] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedInquiry, setSubmittedInquiry] = useState<{
    referenceCode: string;
    companyName: string;
    workEmail: string;
  } | null>(null);

  const togglePlatform = (id: string) => {
    setPlatforms((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((p) => p !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const fullPhone = `${countryCode} ${phoneNumber}`.trim();
    if (!companyName.trim() || !contactName.trim() || !workEmail.trim() || !phoneNumber.trim() || !campaignGoal.trim()) {
      setError('Please fill out all required brand, contact, and campaign brief fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/brand-inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim(),
          website: website.trim(),
          contactName: contactName.trim(),
          contactRole: contactRole.trim(),
          workEmail: workEmail.trim(),
          phone: fullPhone,
          category,
          estimatedBudget,
          platforms,
          deliverables: deliverables.trim(),
          timeline: timeline.trim(),
          campaignGoal: campaignGoal.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Could not submit campaign inquiry. Please try again.');
      }

      setSubmittedInquiry({
        referenceCode: data.inquiry.referenceCode,
        companyName: data.inquiry.companyName,
        workEmail: data.inquiry.workEmail,
      });
    } catch (err: any) {
      setError(err?.message || 'Network error while submitting your campaign inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 88px)',
        background: 'linear-gradient(180deg, #F8FAFC 0%, #FFFFFF 45%)',
        padding: 'clamp(28px, 4vw, 56px) clamp(16px, 4vw, 48px)',
      }}
    >
      <div
        style={{
          maxWidth: '1080px',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: '32px',
          alignItems: 'start',
        }}
      >
        {/* Left Context Column */}
        <div style={{ paddingTop: '8px' }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13px',
              fontWeight: 600,
              color: '#64748B',
              textDecoration: 'none',
              marginBottom: '20px',
            }}
          >
            <ArrowLeft size={14} />
            <span>Back to TIA Home</span>
          </Link>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '6px 12px',
              borderRadius: '9999px',
              backgroundColor: '#EFF6FF',
              border: '1px solid #BFDBFE',
              color: '#0052FF',
              fontSize: '12px',
              fontWeight: 700,
              marginBottom: '16px',
            }}
          >
            <Building2 size={14} />
            <span>For Brands &amp; Agencies</span>
          </div>

          <h1
            style={{
              fontSize: 'clamp(28px, 3.6vw, 40px)',
              fontWeight: 800,
              color: '#0F172A',
              letterSpacing: '-0.03em',
              lineHeight: 1.15,
              margin: '0 0 14px 0',
            }}
          >
            List your campaign with{' '}
            <span style={{ color: '#0052FF' }}>verified creators</span>
          </h1>

          <p
            style={{
              fontSize: '15px',
              color: '#475569',
              lineHeight: 1.6,
              margin: '0 0 28px 0',
            }}
          >
            Share your campaign goals and deliverables below. Our Campaign Desk manually verifies every brand brief, calibrates fair creator payouts, and contacts you within 24 hours to launch your live listing.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                padding: '16px 18px',
                display: 'flex',
                gap: '12px',
                alignItems: 'flex-start',
              }}
            >
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: '#EFF6FF',
                  color: '#0052FF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <ShieldCheck size={18} />
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>
                  1,000+ Follower &amp; Bio-Verified Pool
                </div>
                <div style={{ fontSize: '12.5px', color: '#64748B', marginTop: '3px', lineHeight: 1.45 }}>
                  Only creators with verified ownership and at least 1,000 real connected followers can apply to brand briefs.
                </div>
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                padding: '16px 18px',
                display: 'flex',
                gap: '12px',
                alignItems: 'flex-start',
              }}
            >
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: '#ECFDF5',
                  color: '#059669',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Sparkles size={18} />
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>
                  Concierge Onboarding &amp; Protected Milestones
                </div>
                <div style={{ fontSize: '12.5px', color: '#64748B', marginTop: '3px', lineHeight: 1.45 }}>
                  No dashboard setup required upfront—our specialists structure deliverables, timeline phases, and GST invoicing for you.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Form Card */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            border: '1px solid #E2E8F0',
            boxShadow: '0 20px 45px -16px rgba(15, 23, 42, 0.08)',
            padding: 'clamp(22px, 3vw, 32px)',
          }}
        >
          {submittedInquiry ? (
            <div style={{ textAlign: 'center', padding: '16px 6px' }}>
              <div
                style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '50%',
                  backgroundColor: '#ECFDF5',
                  color: '#059669',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px auto',
                }}
              >
                <CheckCircle2 size={30} />
              </div>
              <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0F172A', margin: '0 0 8px 0' }}>
                Listing Request Received!
              </h2>
              <p style={{ fontSize: '14px', color: '#475569', lineHeight: 1.6, margin: '0 0 20px 0' }}>
                Thank you, <strong>{submittedInquiry.companyName}</strong>. Our Campaign Onboarding Team will contact you at{' '}
                <strong>{submittedInquiry.workEmail}</strong> or WhatsApp within 24 hours to finalize and list your campaign.
              </p>

              <div
                style={{
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  marginBottom: '22px',
                  fontSize: '13px',
                  color: '#334155',
                }}
              >
                Reference Code:{' '}
                <strong style={{ color: '#0052FF', fontFamily: 'monospace' }}>
                  {submittedInquiry.referenceCode}
                </strong>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <Link
                  href="/creator"
                  style={{
                    backgroundColor: '#0052FF',
                    color: '#FFFFFF',
                    padding: '11px 20px',
                    borderRadius: '10px',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  Browse Active Listings
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedInquiry(null);
                    setCompanyName('');
                    setCampaignGoal('');
                    setDeliverables('');
                  }}
                  style={{
                    backgroundColor: '#F1F5F9',
                    color: '#334155',
                    border: 'none',
                    padding: '11px 18px',
                    borderRadius: '10px',
                    fontSize: '13.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Submit Another Request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#0F172A', margin: '0 0 4px 0' }}>
                  Request a Brand Campaign Listing
                </h2>
                <p style={{ fontSize: '12.5px', color: '#64748B', margin: 0 }}>
                  Fill out your campaign details and we will contact you shortly.
                </p>
              </div>

              {error && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#DC2626',
                    fontSize: '12.5px',
                    fontWeight: 600,
                  }}
                >
                  {error}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Brand / Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Acme Consumer Tech"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Website or Instagram Handle
                  </label>
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourbrand.com or @brand"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="e.g. Ananya Sharma"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Role / Designation
                  </label>
                  <input
                    type="text"
                    value={contactRole}
                    onChange={(e) => setContactRole(e.target.value)}
                    placeholder="e.g. Growth Lead / Founder"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Work Email *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={14} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                    <input
                      type="email"
                      required
                      value={workEmail}
                      onChange={(e) => setWorkEmail(e.target.value)}
                      placeholder="name@company.com"
                      style={{ width: '100%', padding: '10px 12px 10px 34px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Phone / WhatsApp *
                  </label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      style={{ padding: '10px 8px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', backgroundColor: '#F8FAFC' }}
                    >
                      <option value="+91">+91</option>
                      <option value="+1">+1</option>
                      <option value="+44">+44</option>
                      <option value="+971">+971</option>
                      <option value="+61">+61</option>
                      <option value="+65">+65</option>
                    </select>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <Phone size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                      <input
                        type="tel"
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="98765 43210"
                        style={{ width: '100%', padding: '10px 12px 10px 30px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Brand Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    {BRAND_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Estimated Campaign Budget
                  </label>
                  <select
                    value={estimatedBudget}
                    onChange={(e) => setEstimatedBudget(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    {BUDGET_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Preferred Social Platforms
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {PLATFORM_OPTIONS.map((p) => {
                    const selected = platforms.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlatform(p.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '9999px',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: selected ? '1px solid #0052FF' : '1px solid #E2E8F0',
                          backgroundColor: selected ? '#EFF6FF' : '#F8FAFC',
                          color: selected ? '#0052FF' : '#475569',
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Expected Deliverables
                  </label>
                  <input
                    type="text"
                    value={deliverables}
                    onChange={(e) => setDeliverables(e.target.value)}
                    placeholder="e.g. 1 Reel + 2 Stories per creator"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Target Go-Live Timeline
                  </label>
                  <input
                    type="text"
                    value={timeline}
                    onChange={(e) => setTimeline(e.target.value)}
                    placeholder="e.g. Within 2 weeks / Jan 2027"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                  Campaign Brief &amp; Product Details *
                </label>
                <textarea
                  required
                  rows={3}
                  value={campaignGoal}
                  onChange={(e) => setCampaignGoal(e.target.value)}
                  placeholder="Tell us about your product, creator profile requirements, language/region, and launch goals..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box', resize: 'vertical' }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{
                  marginTop: '4px',
                  width: '100%',
                  padding: '13px 20px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: '#0052FF',
                  color: '#FFFFFF',
                  fontSize: '14.5px',
                  fontWeight: 700,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(0, 82, 255, 0.25)',
                }}
              >
                <span>{submitting ? 'Submitting Listing Request...' : 'Submit Campaign Listing Request'}</span>
                <ArrowRight size={16} />
              </button>

              <div style={{ fontSize: '11.5px', color: '#64748B', textAlign: 'center', lineHeight: 1.45 }}>
                Looking to sign up as a Creator instead?{' '}
                <Link href="/register?role=CREATOR" style={{ color: '#0052FF', fontWeight: 700, textDecoration: 'none' }}>
                  Join as Verified Creator →
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
