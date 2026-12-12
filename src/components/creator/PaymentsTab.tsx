import React from 'react';
import { CreatorPayment, CreatorBankAccount } from './types';
import { HashIcon } from './CreatorIcons';
import { InfoHint } from '@/components/ui/InfoHint';

interface PaymentsTabProps {
  showCreditsStoreView: boolean;
  setShowCreditsStoreView: (b: boolean) => void;
  credits: number;
  storeSliderCredits: number;
  setStoreSliderCredits: (n: number) => void;
  handleBuyCredits: (count: number, costInr: number) => Promise<void>;
  payments: any[];
  invoiceSearchQuery: string;
  setInvoiceSearchQuery: (q: string) => void;
  invoiceFilterDropdownOpen: boolean;
  setInvoiceFilterDropdownOpen: (b: boolean | ((prev: boolean) => boolean)) => void;
  invoiceStatusFilter: 'ALL' | 'PAID' | 'UNPAID';
  setInvoiceStatusFilter: (s: 'ALL' | 'PAID' | 'UNPAID') => void;
  selectedCheckboxIds: string[];
  setSelectedCheckboxIds: React.Dispatch<React.SetStateAction<string[]>>;
  selectedInvoiceId: string;
  setSelectedInvoiceId: (id: string) => void;
  invoiceDetailOpen: boolean;
  setInvoiceDetailOpen: (b: boolean) => void;
  bankAccount: any;
  setShowBankModal: (b: boolean) => void;
  setSelectedReceiptTx: (tx: any) => void;
  handleDownloadDisbursalSlip: (tx: any) => Promise<void>;
  handleClaimPayout: (txId: string) => void;
  currentUser: any;
  isClaimingPayoutId: string | null;
  applyCredits: number;
  hashSummary?: {
    availableHashes: number;
    totalCredited: number;
    totalUtilized: number;
  };
}

export function PaymentsTab({
  showCreditsStoreView,
  setShowCreditsStoreView,
  credits,
  storeSliderCredits,
  setStoreSliderCredits,
  handleBuyCredits,
  payments,
  invoiceSearchQuery,
  setInvoiceSearchQuery,
  invoiceFilterDropdownOpen,
  setInvoiceFilterDropdownOpen,
  invoiceStatusFilter,
  setInvoiceStatusFilter,
  selectedCheckboxIds,
  setSelectedCheckboxIds,
  selectedInvoiceId,
  setSelectedInvoiceId,
  invoiceDetailOpen,
  setInvoiceDetailOpen,
  bankAccount,
  setShowBankModal,
  setSelectedReceiptTx,
  handleDownloadDisbursalSlip,
  handleClaimPayout,
  currentUser,
  isClaimingPayoutId,
  applyCredits,
  hashSummary,
}: PaymentsTabProps) {
  const [hideBalances, setHideBalances] = React.useState(false);
  const dialRef = React.useRef<SVGSVGElement | null>(null);
  const [isDraggingDial, setIsDraggingDial] = React.useState(false);

  const updateCreditsFromPointer = React.useCallback(
    (clientX: number, clientY: number, isDragMove: boolean) => {
      const svg = dialRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      let angle = Math.atan2(dx, -dy);
      if (angle < 0) angle += Math.PI * 2;
      const frac = angle / (Math.PI * 2);
      let next = Math.round(frac * 100);
      if (next <= 0) next = dx < 0 ? 100 : 1;
      if (isDragMove) {
        if (storeSliderCredits >= 85 && next <= 20) {
          next = 100;
        } else if (storeSliderCredits <= 15 && next >= 80) {
          next = 1;
        }
      }
      setStoreSliderCredits(Math.max(1, Math.min(100, next)));
    },
    [setStoreSliderCredits, storeSliderCredits],
  );

  const dialRadius = 84;
  const dialCircumference = 2 * Math.PI * dialRadius;
  const dialProgress = Math.max(1, Math.min(100, storeSliderCredits)) / 100;
  const dialTheta = -Math.PI / 2 + dialProgress * Math.PI * 2;
  const dialThumbX = 120 + dialRadius * Math.cos(dialTheta);
  const dialThumbY = 120 + dialRadius * Math.sin(dialTheta);

  const selectedInvoice = payments.find((p) => p.id === selectedInvoiceId) || payments[0];
          const filteredInvoices = payments.filter((p) => {
            const matchesSearch =
              p.mediaName.toLowerCase().includes(invoiceSearchQuery.toLowerCase()) ||
              p.invoiceCode?.toLowerCase().includes(invoiceSearchQuery.toLowerCase()) ||
              p.campaign?.toLowerCase().includes(invoiceSearchQuery.toLowerCase());
            if (invoiceStatusFilter === 'PAID') return matchesSearch && p.status === 'PAID';
            if (invoiceStatusFilter === 'UNPAID') return matchesSearch && p.status === 'UNCLAIMED';
            return matchesSearch;
          });

          // Dynamic metric totals (computed over real campaign payouts only so ₹1 bank verification & hash ledger entries don't skew earnings)
          const payoutTransactions = payments.filter(
            (p) => (!p.txKind || p.txKind === 'PAYOUT') && !String(p.id || '').includes('cred'),
          );
          const totalInvoicedGross = payoutTransactions.reduce((acc, curr) => acc + (curr.grossAmount || 0), 0);
          const totalPaidGross = payoutTransactions.filter((p) => p.status === 'PAID').reduce((acc, curr) => acc + (curr.grossAmount || 0), 0);
          const totalUnpaidGross = payoutTransactions.filter((p) => p.status === 'UNCLAIMED').reduce((acc, curr) => acc + (curr.grossAmount || 0), 0);
          const paidCount = payoutTransactions.filter((p) => p.status === 'PAID').length;
          const unpaidCount = payoutTransactions.filter((p) => p.status === 'UNCLAIMED').length;

          // Pricing calculation helper for Buy Credits view
          const getCreditPricing = (qty: number) => {
            const baseUnitRate = 99;
            const baseTotal = qty * baseUnitRate;
            let discountPct = 0;
            if (qty >= 50) discountPct = 0.35;
            else if (qty >= 25) discountPct = 0.25;
            else if (qty >= 10) discountPct = 0.15;
            else if (qty >= 5) discountPct = 0.10;

            const discountAmount = Math.round(baseTotal * discountPct);
            const finalAmount = baseTotal - discountAmount;
            return {
              qty,
              baseTotal,
              discountPct: Math.round(discountPct * 100),
              discountAmount,
              finalAmount,
            };
          };

          const activePricing = getCreditPricing(storeSliderCredits);

          return showCreditsStoreView ? (
            /* ==================================================================== */
            /* VIEW 2: BUY CREDITS STUDIO (ALIGNED WITH TIA WEBSITE THEME)          */
            /* ==================================================================== */
            <div className="credits-store-card">
              {/* Back Nav Link */}
              <div style={{ marginBottom: '22px' }}>
                <button
                  type="button"
                  onClick={() => setShowCreditsStoreView(false)}
                  style={{
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '20px',
                    padding: '6px 14px',
                    color: '#475569',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#EFF6FF';
                    e.currentTarget.style.color = '#0052FF';
                    e.currentTarget.style.borderColor = '#BFDBFE';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#F8FAFC';
                    e.currentTarget.style.color = '#475569';
                    e.currentTarget.style.borderColor = '#E2E8F0';
                  }}
                >
                  <span style={{ fontSize: '14px' }}>←</span>
                  <span>Back to Invoices</span>
                </button>
              </div>

              {/* Split Content: Left (Slider & Packages), Right (Recap Order Summary) */}
              <div className="credits-store-split">
                {/* Left Column */}
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ fontSize: '28px', fontWeight: 800, color: '#0F172A', margin: '0 0 4px 0', letterSpacing: '-0.02em', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span>Buy Hashes</span>
                    <InfoHint
                      title="What Are Application Hashes?"
                      description="Hashes are campaign pitch tokens (1 Hash = 1 project application). Unused tokens never expire, and packs of 5–100 Hashes unlock progressive bulk savings up to 35%."
                      size={16}
                    />
                  </h2>
                  <p style={{ fontSize: '13px', color: '#64748B', margin: '0 0 28px 0' }}>
                    Select the amount of hashes you want to buy for pitching and campaign applications
                  </p>

                  {/* Big Dynamic Price */}
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '24px' }}>
                    <span style={{ fontSize: '36px', fontWeight: 900, color: '#0F172A', letterSpacing: '-0.02em' }}>
                      ₹{activePricing.finalAmount.toLocaleString('en-IN')}
                    </span>
                    {activePricing.discountAmount > 0 && (
                      <span style={{ fontSize: '16px', color: '#94A3B8', textDecoration: 'line-through' }}>
                        ₹{activePricing.baseTotal.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  {/* Circular Rotary Range Dial */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      maxWidth: '420px',
                      marginBottom: '28px',
                    }}
                  >
                    <div
                      role="slider"
                      tabIndex={0}
                      aria-label="Select number of hashes"
                      aria-valuemin={1}
                      aria-valuemax={100}
                      aria-valuenow={storeSliderCredits}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                          e.preventDefault();
                          setStoreSliderCredits(Math.min(100, storeSliderCredits + 1));
                        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                          e.preventDefault();
                          setStoreSliderCredits(Math.max(1, storeSliderCredits - 1));
                        } else if (e.key === 'Home') {
                          e.preventDefault();
                          setStoreSliderCredits(1);
                        } else if (e.key === 'End') {
                          e.preventDefault();
                          setStoreSliderCredits(100);
                        }
                      }}
                      style={{
                        position: 'relative',
                        width: '232px',
                        height: '232px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                        outline: 'none',
                      }}
                    >
                      <svg
                        ref={dialRef}
                        viewBox="0 0 240 240"
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setIsDraggingDial(true);
                          updateCreditsFromPointer(e.clientX, e.clientY, false);
                        }}
                        onPointerMove={(e) => {
                          if (!isDraggingDial) return;
                          updateCreditsFromPointer(e.clientX, e.clientY, true);
                        }}
                        onPointerUp={(e) => {
                          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                            e.currentTarget.releasePointerCapture(e.pointerId);
                          }
                          setIsDraggingDial(false);
                        }}
                        onPointerCancel={() => setIsDraggingDial(false)}
                        style={{
                          width: '100%',
                          height: '100%',
                          cursor: isDraggingDial ? 'grabbing' : 'grab',
                          touchAction: 'none',
                          overflow: 'visible',
                        }}
                      >
                        <defs>
                          <filter id="hashDialThumbShadow" x="-40%" y="-40%" width="180%" height="180%">
                            <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0052FF" floodOpacity="0.22" />
                          </filter>
                          <filter id="hashDialTextShadow" x="-20%" y="-20%" width="140%" height="140%">
                            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0052FF" floodOpacity="0.16" />
                          </filter>
                        </defs>

                        {/* Soft sky-blue full ring track */}
                        <circle
                          cx="120"
                          cy="120"
                          r={dialRadius}
                          fill="none"
                          stroke="#93C5FD"
                          strokeWidth="28"
                          strokeOpacity="0.72"
                        />

                        {/* Electric blue active clockwise arc */}
                        <circle
                          cx="120"
                          cy="120"
                          r={dialRadius}
                          fill="none"
                          stroke="#0052FF"
                          strokeWidth="28"
                          strokeLinecap="round"
                          strokeDasharray={dialCircumference}
                          strokeDashoffset={dialCircumference * (1 - dialProgress)}
                          transform="rotate(-90 120 120)"
                        />

                        {/* Crisp white thumb handle with blue ring border */}
                        <circle
                          cx={dialThumbX}
                          cy={dialThumbY}
                          r="20"
                          fill="#FFFFFF"
                          stroke="#0052FF"
                          strokeWidth="4"
                          filter="url(#hashDialThumbShadow)"
                        />
                      </svg>

                      {/* Center Hash emblem & count */}
                      <div
                        style={{
                          position: 'absolute',
                          inset: '52px',
                          borderRadius: '999px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          pointerEvents: 'none',
                        }}
                      >
                        <HashIcon size={22} color="#0052FF" />
                        <span
                          style={{
                            fontSize: '25px',
                            fontWeight: 800,
                            color: '#0052FF',
                            letterSpacing: '-0.03em',
                            lineHeight: 1,
                            textShadow: '0 2px 8px rgba(0, 82, 255, 0.14)',
                          }}
                        >
                          {storeSliderCredits}
                        </span>
                      </div>
                    </div>

                    {/* Fine Step Controls & Bulk Discount Status */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px',
                        width: '100%',
                        marginTop: '14px',
                        fontSize: '12px',
                        color: '#94A3B8',
                        fontWeight: 600,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setStoreSliderCredits(Math.max(1, storeSliderCredits - 1))}
                        aria-label="Decrease hashes"
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '999px',
                          border: '1px solid #E2E8F0',
                          backgroundColor: '#FFFFFF',
                          color: '#0F172A',
                          fontSize: '16px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        -
                      </button>

                      <span style={{ cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => setStoreSliderCredits(1)}>
                        1 Hash
                      </span>

                      {activePricing.discountPct > 0 ? (
                        <span
                          style={{
                            backgroundColor: '#ECFDF5',
                            color: '#059669',
                            border: '1px solid #A7F3D0',
                            padding: '4px 12px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {activePricing.discountPct}% Bulk Discount Applied
                        </span>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#64748B', whiteSpace: 'nowrap' }}>
                          Drag dial to customize
                        </span>
                      )}

                      <span style={{ cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => setStoreSliderCredits(100)}>
                        100 Hashes
                      </span>

                      <button
                        type="button"
                        onClick={() => setStoreSliderCredits(Math.min(100, storeSliderCredits + 1))}
                        aria-label="Increase hashes"
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '999px',
                          border: '1px solid #E2E8F0',
                          backgroundColor: '#FFFFFF',
                          color: '#0F172A',
                          fontSize: '16px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Column: Recap Order Summary Panel */}
                <div className="credits-order-summary">
                  <div>
                    <div style={{ fontSize: '12.5px', color: '#64748B', fontWeight: 700, marginBottom: '20px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Order Summary
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                        <span style={{ color: '#475569', fontWeight: 600 }}>{storeSliderCredits} Application Hashes</span>
                        <span style={{ fontWeight: 700, color: '#0F172A' }}>₹{activePricing.baseTotal.toLocaleString('en-IN')}</span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                        <span style={{ color: '#475569', fontWeight: 600 }}>Platform Processing</span>
                        <span style={{ fontWeight: 700, color: '#059669' }}>Free</span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                        <span style={{ color: '#475569', fontWeight: 600 }}>GST / Taxes</span>
                        <span style={{ fontWeight: 700, color: '#64748B' }}>Included</span>
                      </div>

                      {activePricing.discountAmount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                          <span style={{ color: '#059669', fontWeight: 600 }}>Bundle Savings ({activePricing.discountPct}%)</span>
                          <span style={{ fontWeight: 700, color: '#059669' }}>-₹{activePricing.discountAmount.toLocaleString('en-IN')}</span>
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px' }}>
                        <span style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>Total</span>
                        <span style={{ fontSize: '22px', fontWeight: 900, color: '#0052FF' }}>₹{activePricing.finalAmount.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      handleBuyCredits(storeSliderCredits, activePricing.finalAmount);
                      setShowCreditsStoreView(false);
                    }}
                    style={{
                      width: '100%',
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '12px',
                      padding: '13px',
                      fontSize: '13px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      marginTop: '24px',
                      boxShadow: '0 4px 14px rgba(0, 82, 255, 0.25)',
                      transition: 'all 0.15s ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#0040D6')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#0052FF')}
                  >
                    <HashIcon size={13} color="#FFFFFF" />
                    <span>Buy now • ₹{activePricing.finalAmount.toLocaleString('en-IN')}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* ==================================================================== */
            /* VIEW 1: CLEAN FINTECH TREASURY & TRANSACTIONS STUDIO                 */
            /* ==================================================================== */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* 1. OPEN EDITORIAL HERO BALANCE (NO BOX CONTAINER) */}
              <div style={{ textAlign: 'center', padding: '10px 8px 6px' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 600, color: '#64748B', marginBottom: '6px' }}>
                  <span>Total Earnings · INR</span>
                  <button
                    type="button"
                    onClick={() => setHideBalances((v) => !v)}
                    aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
                    style={{
                      border: 'none',
                      background: 'rgba(255, 255, 255, 0.7)',
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      color: '#64748B',
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      {hideBalances ? (
                        <>
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </>
                      ) : (
                        <>
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </>
                      )}
                    </svg>
                  </button>
                </div>

                <div style={{ fontSize: '40px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.035em', lineHeight: 1.05, marginBottom: '12px' }}>
                  {hideBalances ? '₹••••••' : `₹${totalInvoicedGross.toLocaleString('en-IN')}.00`}
                </div>

                {/* Status & Hashes Micro Pills */}
                <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      color: '#166534',
                      backgroundColor: 'rgba(220, 252, 231, 0.85)',
                      padding: '4px 12px',
                      borderRadius: '9999px',
                    }}
                  >
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#16A34A' }} />
                    <span>Ledger-verified · Protected</span>
                    <InfoHint
                      title="Escrow & Ledger Protection"
                      description="Brand budgets are secured upfront in RBI-compliant nodal escrow before work starts and released directly to your verified bank after milestone approval."
                      size={12}
                    />
                  </span>

                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <button
                      type="button"
                      onClick={() => setShowCreditsStoreView(true)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        color: '#0052FF',
                        backgroundColor: 'rgba(239, 246, 255, 0.9)',
                        border: 'none',
                        padding: '4px 12px',
                        borderRadius: '9999px',
                        cursor: 'pointer',
                      }}
                    >
                      <HashIcon size={11} color="#0052FF" />
                      <span>{applyCredits} {applyCredits === 1 ? 'Hash' : 'Hashes'}</span>
                    </button>
                    <InfoHint
                      title="Application Hashes"
                      description="Use 1 Hash to pitch on a brand campaign. Top up anytime with bundle discounts up to 35% off."
                      size={13}
                    />
                  </span>
                </div>
                {hashSummary && (
                  <div style={{ marginTop: '6px', fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                    {hashSummary.totalCredited} credited · {hashSummary.totalUtilized} utilized
                  </div>
                )}

                {/* 2. FOUR CIRCULAR QUICK-ACTION BUTTONS */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: '18px', marginTop: '20px', flexWrap: 'wrap' }}>
                  {[
                    {
                      label: 'Top Up',
                      onClick: () => setShowCreditsStoreView(true),
                      active: false,
                      dotColor: applyCredits === 0 ? '#0052FF' : undefined,
                      icon: <HashIcon size={18} color="#0F172A" />,
                    },
                    {
                      label: 'Bank',
                      onClick: () => setShowBankModal(true),
                      active: false,
                      dotColor: bankAccount?.verified ? '#10B981' : undefined,
                      icon: (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F172A" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="3" y1="22" x2="21" y2="22" />
                          <line x1="6" y1="18" x2="6" y2="11" />
                          <line x1="10" y1="18" x2="10" y2="11" />
                          <line x1="14" y1="18" x2="14" y2="11" />
                          <line x1="18" y1="18" x2="18" y2="11" />
                          <polygon points="12 2 20 7 4 7" />
                        </svg>
                      ),
                    },
                    {
                      label: 'Paid',
                      onClick: () => setInvoiceStatusFilter(invoiceStatusFilter === 'PAID' ? 'ALL' : 'PAID'),
                      active: invoiceStatusFilter === 'PAID',
                      badge: paidCount > 0 ? paidCount : undefined,
                      icon: (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={invoiceStatusFilter === 'PAID' ? '#FFFFFF' : '#0F172A'} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                          <polyline points="22 4 12 14.01 9 11.01" />
                        </svg>
                      ),
                    },
                    {
                      label: 'Pending',
                      onClick: () => setInvoiceStatusFilter(invoiceStatusFilter === 'UNPAID' ? 'ALL' : 'UNPAID'),
                      active: invoiceStatusFilter === 'UNPAID',
                      badge: unpaidCount > 0 ? unpaidCount : undefined,
                      icon: (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={invoiceStatusFilter === 'UNPAID' ? '#FFFFFF' : '#0F172A'} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <polyline points="12 6 12 12 16 14" />
                        </svg>
                      ),
                    },
                  ].map((act) => (
                    <button
                      key={act.label}
                      type="button"
                      onClick={act.onClick}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <div
                        style={{
                          width: '50px',
                          height: '50px',
                          borderRadius: '50%',
                          backgroundColor: act.active ? '#0052FF' : 'rgba(255, 255, 255, 0.85)',
                          backdropFilter: 'blur(12px)',
                          WebkitBackdropFilter: 'blur(12px)',
                          boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
                          border: act.active ? 'none' : '1px solid rgba(255, 255, 255, 0.9)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          position: 'relative',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {act.icon}
                        {act.badge !== undefined && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '-2px',
                              right: '-2px',
                              backgroundColor: '#EF4444',
                              color: '#FFFFFF',
                              fontSize: '9.5px',
                              fontWeight: 800,
                              minWidth: '16px',
                              height: '16px',
                              borderRadius: '9999px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '0 4px',
                            }}
                          >
                            {act.badge}
                          </span>
                        )}
                        {act.dotColor && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '2px',
                              right: '2px',
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              backgroundColor: act.dotColor,
                              border: '1.5px solid #FFFFFF',
                            }}
                          />
                        )}
                      </div>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: act.active ? '#0052FF' : '#475569' }}>
                        {act.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. TWO-COLUMN FINANCIAL SPLIT: PAID VS PENDING */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '20px',
                    padding: '16px 18px',
                    border: '1px solid rgba(241, 245, 249, 0.9)',
                    boxShadow: '0 4px 20px rgba(15, 23, 42, 0.035)',
                  }}
                >
                  <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600 }}>Paid Out</div>
                  <div style={{ fontSize: '21px', fontWeight: 700, color: '#0F172A', marginTop: '6px', letterSpacing: '-0.025em' }}>
                    {hideBalances ? '₹••••' : `₹${totalPaidGross.toLocaleString('en-IN')}.00`}
                  </div>
                  <div style={{ fontSize: '11.5px', color: paidCount > 0 ? '#059669' : '#94A3B8', fontWeight: 600, marginTop: '4px' }}>
                    {paidCount} completed {paidCount === 1 ? 'payout' : 'payouts'}
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '20px',
                    padding: '16px 18px',
                    border: '1px solid rgba(241, 245, 249, 0.9)',
                    boxShadow: '0 4px 20px rgba(15, 23, 42, 0.035)',
                  }}
                >
                  <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span>Pending Release</span>
                    <InfoHint
                      title="Pending Payout Release"
                      description="Approved milestone earnings ready to claim to your verified bank account. Ensure a verified bank account is linked before claiming."
                      size={12}
                    />
                  </div>
                  <div style={{ fontSize: '21px', fontWeight: 700, color: '#0F172A', marginTop: '6px', letterSpacing: '-0.025em' }}>
                    {hideBalances ? '₹••••' : `₹${totalUnpaidGross.toLocaleString('en-IN')}.00`}
                  </div>
                  <div style={{ fontSize: '11.5px', color: unpaidCount > 0 ? '#0052FF' : '#94A3B8', fontWeight: 600, marginTop: '4px' }}>
                    {unpaidCount} ready to claim
                  </div>
                </div>
              </div>

              {/* 4. SPLIT TRANSACTIONS WORKSPACE */}
              <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid rgba(241, 245, 249, 0.9)',
                    borderRadius: '22px',
                    padding: '18px',
                    flex: '1 1 540px',
                    minWidth: 0,
                    boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
                  }}
                >
                  {/* Clean Transactions Header + Glass Search + Pill Filters */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                      Transactions
                    </h3>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#F4F6F9', padding: '3px', borderRadius: '9999px' }}>
                      {(['ALL', 'PAID', 'UNPAID'] as const).map((tabOpt) => {
                        const active = invoiceStatusFilter === tabOpt;
                        return (
                          <button
                            key={tabOpt}
                            type="button"
                            onClick={() => setInvoiceStatusFilter(tabOpt)}
                            style={{
                              border: 'none',
                              backgroundColor: active ? '#0052FF' : 'transparent',
                              color: active ? '#FFFFFF' : '#64748B',
                              borderRadius: '9999px',
                              padding: '5px 12px',
                              fontSize: '11.5px',
                              fontWeight: active ? 700 : 500,
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            {tabOpt === 'ALL' ? 'All' : tabOpt === 'PAID' ? 'Paid' : 'Pending'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pill Search Input */}
                  <div style={{ position: 'relative', marginBottom: '14px' }}>
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#94A3B8"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                    >
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                      type="text"
                      value={invoiceSearchQuery}
                      onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                      placeholder="Search payouts, brands, or invoice codes..."
                      style={{
                        width: '100%',
                        padding: '9px 14px 9px 38px',
                        fontSize: '13px',
                        border: 'none',
                        borderRadius: '9999px',
                        outline: 'none',
                        backgroundColor: '#F4F6F9',
                        color: '#0F172A',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {/* DESKTOP TABLE VIEW (> 768px) */}
                  <div className="desktop-table-view" style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', minWidth: '500px', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #F1F5F9', fontSize: '11.5px', color: '#94A3B8', fontWeight: 600 }}>
                          <th style={{ padding: '10px 12px', width: '32px' }}>
                            <input
                              type="checkbox"
                              checked={selectedCheckboxIds.length === filteredInvoices.length && filteredInvoices.length > 0}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedCheckboxIds(filteredInvoices.map((inv) => inv.id));
                                } else {
                                  setSelectedCheckboxIds([]);
                                }
                              }}
                              style={{ accentColor: '#0052FF', cursor: 'pointer' }}
                            />
                          </th>
                          <th style={{ padding: '10px 12px' }}>Ref</th>
                          <th style={{ padding: '10px 12px' }}>Description</th>
                          <th style={{ padding: '10px 12px' }}>Date</th>
                          <th style={{ padding: '10px 12px' }}>Status</th>
                          <th style={{ padding: '10px 12px', textAlign: 'right' }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredInvoices.length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ textAlign: 'center', padding: '42px 20px', color: '#94A3B8' }}>
                              <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(0, 82, 255, 0.1) 0%, transparent 70%)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px auto', color: '#0052FF' }}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <rect x="2" y="5" width="20" height="14" rx="2" />
                                  <line x1="2" y1="10" x2="22" y2="10" />
                                </svg>
                              </div>
                              <div style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A', marginBottom: '4px' }}>No transactions yet</div>
                              <div style={{ fontSize: '12px', color: '#64748B' }}>Approved campaign deliverables and hash top-ups appear here automatically.</div>
                            </td>
                          </tr>
                        ) : (
                          filteredInvoices.map((invoice) => {
                            const isSelected = selectedInvoice?.id === invoice.id;
                            const isChecked = selectedCheckboxIds.includes(invoice.id);
                            const isPaid = invoice.status === 'PAID';

                            return (
                              <tr
                                key={invoice.id}
                                onClick={() => {
                                  setSelectedInvoiceId(invoice.id);
                                  setInvoiceDetailOpen(true);
                                }}
                                style={{
                                  borderBottom: '1px solid #F8FAFC',
                                  fontSize: '12.5px',
                                  backgroundColor: isSelected ? '#F0F7FF' : 'transparent',
                                  cursor: 'pointer',
                                  transition: 'background-color 0.12s ease',
                                }}
                              >
                                <td style={{ padding: '12px', width: '32px' }} onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedCheckboxIds([...selectedCheckboxIds, invoice.id]);
                                      } else {
                                        setSelectedCheckboxIds(selectedCheckboxIds.filter((id) => id !== invoice.id));
                                      }
                                    }}
                                    style={{ accentColor: '#0052FF', cursor: 'pointer' }}
                                  />
                                </td>
                                <td style={{ padding: '12px', fontWeight: 600, color: '#64748B', fontFamily: 'monospace' }}>
                                  {invoice.invoiceCode || invoice.invoiceNumber?.slice(-7) || 'INV-0192'}
                                </td>
                                <td style={{ padding: '12px', fontWeight: 700, color: '#0F172A' }}>
                                  {invoice.mediaName}
                                </td>
                                <td style={{ padding: '12px', color: '#64748B' }}>
                                  {invoice.authorizedAt}
                                </td>
                                <td style={{ padding: '12px' }}>
                                  <span
                                    style={{
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      padding: '3px 10px',
                                      borderRadius: '9999px',
                                      backgroundColor: invoice.failureReason ? '#FEF2F2' : invoice.txKind === 'HASH_USED' ? '#F1F5F9' : isPaid ? '#ECFDF5' : '#FFF7ED',
                                      color: invoice.failureReason ? '#DC2626' : invoice.txKind === 'HASH_USED' ? '#475569' : isPaid ? '#059669' : '#EA580C',
                                    }}
                                  >
                                    {invoice.statusLabel || (isPaid ? 'Paid' : 'Pending')}
                                  </span>
                                </td>
                                <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700, color: invoice.txKind === 'FREE_HASH' ? '#0052FF' : invoice.txKind === 'HASH_USED' ? '#475569' : isPaid ? '#059669' : '#0F172A' }}>
                                  {hideBalances ? '••••' : (invoice.priceFormatted || invoice.amount)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* NATIVE MOBILE TRANSACTIONS FEED (<= 768px) */}
                  <div className="mobile-list-view">
                    {filteredInvoices.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '28px 14px' }}>
                        <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(0, 82, 255, 0.1) 0%, transparent 70%)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px auto', color: '#0052FF' }}>
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="2" y="5" width="20" height="14" rx="2" />
                            <line x1="2" y1="10" x2="22" y2="10" />
                          </svg>
                        </div>
                        <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0F172A', marginBottom: '4px' }}>No transactions yet</div>
                        <div style={{ fontSize: '12px', color: '#64748B', lineHeight: 1.45 }}>
                          Approved campaign payouts and hash purchases will show here.
                        </div>
                      </div>
                    ) : (
                      filteredInvoices.map((invoice, idx) => {
                        const isPaid = invoice.status === 'PAID';
                        const isFreeHash = invoice.txKind === 'FREE_HASH';
                        const isHashUsed = invoice.txKind === 'HASH_USED';
                        const isBankVerify = invoice.txKind === 'BANK_VERIFICATION';
                        const isCredit = isFreeHash || isHashUsed || invoice.txKind === 'HASH_TOPUP' || invoice.id?.includes('cred');
                        const shortSub = invoice.subtitle || invoice.campaign;
                        const statusText = isPaid && isBankVerify ? 'Refunded' : invoice.statusLabel || (isPaid ? 'Paid' : 'Pending');

                        return (
                          <div
                            key={invoice.id}
                            onClick={() => {
                              setSelectedInvoiceId(invoice.id);
                              setInvoiceDetailOpen(true);
                            }}
                            style={{
                              backgroundColor: 'transparent',
                              border: 'none',
                              borderBottom: idx < filteredInvoices.length - 1 ? '1px solid #F1F5F9' : 'none',
                              borderRadius: 0,
                              padding: '13px 2px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '12px',
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  width: '40px',
                                  height: '40px',
                                  borderRadius: '50%',
                                  backgroundColor: isHashUsed ? '#F8FAFC' : isCredit || isBankVerify ? '#F4F7FF' : (invoice.logoBg || '#EFF6FF'),
                                  color: isHashUsed ? '#475569' : isCredit || isBankVerify ? '#0052FF' : '#FFFFFF',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '12.5px',
                                  fontWeight: 700,
                                  flexShrink: 0,
                                }}
                              >
                                {isCredit ? (
                                  <HashIcon size={16} color={isHashUsed ? '#64748B' : '#0052FF'} />
                                ) : isBankVerify ? (
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0052FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="3" y1="22" x2="21" y2="22" />
                                    <line x1="6" y1="18" x2="6" y2="11" />
                                    <line x1="10" y1="18" x2="10" y2="11" />
                                    <line x1="14" y1="18" x2="14" y2="11" />
                                    <line x1="18" y1="18" x2="18" y2="11" />
                                    <polygon points="12 2 20 7 4 7" />
                                  </svg>
                                ) : (
                                  invoice.initials || 'PH'
                                )}
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontSize: '14px', fontWeight: 600, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {invoice.mediaName}
                                </div>
                                <div style={{ fontSize: '12px', color: '#64748B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px' }}>
                                  {invoice.authorizedAt} · {shortSub}
                                </div>
                              </div>
                            </div>

                            <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                              <div style={{ fontSize: '14px', fontWeight: 700, color: isFreeHash ? '#0052FF' : isHashUsed ? '#475569' : isCredit || isBankVerify ? '#0F172A' : isPaid ? '#059669' : '#0F172A' }}>
                                {hideBalances ? '••••' : `${isPaid && !isCredit && !isBankVerify ? '+' : ''}${invoice.priceFormatted || invoice.amount}`}
                              </div>
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  color: invoice.failureReason ? '#DC2626' : isHashUsed ? '#64748B' : isPaid ? '#059669' : '#D97706',
                                }}
                              >
                                {statusText}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* RIGHT COLUMN: TRANSACTION DETAILS INSPECTOR PANEL (DESKTOP RIGHT / MOBILE BOTTOM SHEET) */}
                {invoiceDetailOpen && selectedInvoice && (() => {
                  const isFreeHash = selectedInvoice.txKind === 'FREE_HASH';
                  const isHashUsed = selectedInvoice.txKind === 'HASH_USED';
                  const isBankVerify = selectedInvoice.txKind === 'BANK_VERIFICATION';
                  const isCreditPurchase = isFreeHash || isHashUsed || selectedInvoice.txKind === 'HASH_TOPUP' || selectedInvoice.id?.includes('cred');
                  const isPaid = selectedInvoice.status === 'PAID';
                  const creatorName = currentUser?.name || 'Creator';
                  const creatorEmail = currentUser?.email || 'creator@theinfluencers.agency';

                  const party = isFreeHash
                    ? {
                        fromLabel: 'From (TIA)',
                        fromBadge: 'TIA',
                        fromBg: '#0F172A',
                        fromName: "The Influencer's Agency",
                        fromSub: 'Starter Welcome Bonus',
                        toLabel: 'To (You)',
                        toBadge: 'YOU',
                        toBg: '#0052FF',
                        toName: creatorName,
                        toSub: creatorEmail,
                      }
                    : isHashUsed
                    ? {
                        fromLabel: 'From (You)',
                        fromBadge: 'YOU',
                        fromBg: '#0052FF',
                        fromName: creatorName,
                        fromSub: creatorEmail,
                        toLabel: 'Used For',
                        toBadge: '#',
                        toBg: '#0F172A',
                        toName: selectedInvoice.campaign || 'Campaign Pitch',
                        toSub: 'TIA Marketplace',
                      }
                    : isBankVerify
                    ? {
                        fromLabel: 'Account Holder',
                        fromBadge: 'YOU',
                        fromBg: '#0052FF',
                        fromName: creatorName,
                        fromSub: selectedInvoice.campaign || 'Bank Account',
                        toLabel: 'Verified By',
                        toBadge: 'RZP',
                        toBg: '#0F172A',
                        toName: 'Razorpay Verification',
                        toSub: isPaid ? '₹1.00 Auto-Refunded' : '₹1.00 Check',
                      }
                    : isCreditPurchase
                    ? {
                        fromLabel: 'From (You)',
                        fromBadge: 'YOU',
                        fromBg: '#0052FF',
                        fromName: creatorName,
                        fromSub: creatorEmail,
                        toLabel: 'To (TIA)',
                        toBadge: 'TIA',
                        toBg: '#0F172A',
                        toName: "The Influencer's Agency",
                        toSub: 'billing@theinfluencers.agency',
                      }
                    : {
                        fromLabel: 'From (Brand)',
                        fromBadge: selectedInvoice.initials || 'BR',
                        fromBg: selectedInvoice.logoBg || '#2563EB',
                        fromName: selectedInvoice.billedTo || selectedInvoice.mediaName,
                        fromSub: selectedInvoice.city || 'Verified Brand',
                        toLabel: 'To (You)',
                        toBadge: 'YOU',
                        toBg: '#0052FF',
                        toName: creatorName,
                        toSub: creatorEmail,
                      };

                  return (
                    <div
                      className="payments-inspector-wrapper"
                      onClick={(e) => {
                        if (e.target === e.currentTarget) setInvoiceDetailOpen(false);
                      }}
                    >
                      <div className="payments-inspector-sheet">
                        {/* Mobile Drag Handle Indicator */}
                        <div className="payments-sheet-drag-handle" />

                        {/* Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                          <div>
                            <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', margin: '0 0 2px 0' }}>
                              Transaction Details
                            </h4>
                            <span style={{ fontSize: '11px', color: '#64748B' }}>
                              {selectedInvoice.invoiceCode || 'TXN-PHA-0192'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setInvoiceDetailOpen(false)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#94A3B8',
                              fontSize: '15px',
                              cursor: 'pointer',
                              padding: '4px 6px',
                            }}
                          >
                            ✕
                          </button>
                        </div>

                        {/* From & To Entity Cards */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '12px', marginBottom: '18px' }}>
                          {/* From Entity */}
                          <div style={{ minWidth: 0, overflow: 'hidden' }}>
                            <div style={{ fontSize: '10.5px', color: '#94A3B8', fontWeight: 700, marginBottom: '6px', textTransform: 'uppercase' }}>
                              {party.fromLabel}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <div
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '8px',
                                  backgroundColor: party.fromBg,
                                  color: '#FFFFFF',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '11px',
                                  fontWeight: 900,
                                  flexShrink: 0,
                                }}
                              >
                                {party.fromBadge}
                              </div>
                              <div style={{ minWidth: 0, overflow: 'hidden' }}>
                                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {party.fromName}
                                </div>
                                <div style={{ fontSize: '10.5px', color: '#94A3B8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {party.fromSub}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* To Entity */}
                          <div style={{ minWidth: 0, overflow: 'hidden' }}>
                            <div style={{ fontSize: '10.5px', color: '#94A3B8', fontWeight: 700, marginBottom: '6px', textTransform: 'uppercase' }}>
                              {party.toLabel}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <div
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '8px',
                                  backgroundColor: party.toBg,
                                  color: '#FFFFFF',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '11px',
                                  fontWeight: 900,
                                  flexShrink: 0,
                                }}
                              >
                                {party.toBadge}
                              </div>
                              <div style={{ minWidth: 0, overflow: 'hidden' }}>
                                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {party.toName}
                                </div>
                                <div style={{ fontSize: '10.5px', color: '#94A3B8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {party.toSub}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Metadata Rows */}
                        <div
                          style={{
                            borderTop: '1px solid #F1F5F9',
                            borderBottom: '1px solid #F1F5F9',
                            padding: '12px 0',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            marginBottom: '16px',
                            fontSize: '11.5px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <span style={{ color: '#94A3B8', fontSize: '11px', fontWeight: 600 }}>Date</span>
                            <span style={{ fontWeight: 700, color: '#0F172A' }}>
                              {selectedInvoice.dueDate || selectedInvoice.authorizedAt}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                            <span style={{ color: '#94A3B8', fontSize: '11px', fontWeight: 600, flexShrink: 0 }}>Subject</span>
                            <span style={{ fontWeight: 700, color: '#0F172A', textAlign: 'right', lineHeight: 1.35, maxWidth: '210px' }}>
                              {selectedInvoice.campaign}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                            <span style={{ color: '#94A3B8', fontSize: '11px', fontWeight: 600, flexShrink: 0 }}>Entity</span>
                            <span style={{ fontWeight: 700, color: '#0F172A', textAlign: 'right', lineHeight: 1.35, maxWidth: '210px' }}>
                              {selectedInvoice.billedTo || selectedInvoice.mediaName}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <span style={{ color: '#94A3B8', fontSize: '11px', fontWeight: 600 }}>Currency</span>
                            <span style={{ fontWeight: 700, color: '#0F172A' }}>
                              {selectedInvoice.currency || 'INR (₹ Indian Rupee)'}
                            </span>
                          </div>
                        </div>

                        {/* Itemized Table Card */}
                        <div
                          style={{
                            backgroundColor: '#F8FAFC',
                            borderRadius: '12px',
                            padding: '14px',
                            marginBottom: '18px',
                          }}
                        >
                          {/* Items Header */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#94A3B8', fontWeight: 600, borderBottom: '1px solid #E2E8F0', paddingBottom: '6px', marginBottom: '8px' }}>
                            <span>Description</span>
                            <span>Amount</span>
                          </div>

                          {/* Line Item */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', fontSize: '11.5px', color: '#334155', marginBottom: '12px', gap: '10px' }}>
                            <span style={{ fontWeight: 600, lineHeight: 1.4 }}>
                              {selectedInvoice.deliverableDesc || selectedInvoice.campaign}
                            </span>
                            <span style={{ fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap' }}>
                              {selectedInvoice.priceFormatted || selectedInvoice.amount}
                            </span>
                          </div>

                          {/* Summary Lines */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid #E2E8F0', paddingTop: '10px', fontSize: '11.5px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                              <span>{isFreeHash ? 'Credit Bonus' : isHashUsed ? 'Hash Utilized' : isBankVerify ? 'Verification Charge' : 'Gross Total'}</span>
                              <span style={{ fontWeight: 600, color: '#0F172A' }}>{selectedInvoice.priceFormatted || selectedInvoice.amount}</span>
                            </div>
                            {!isCreditPurchase && !isBankVerify && (
                              <>
                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                                  <span>TIA Platform Fee (5% Commission)</span>
                                  <span style={{ fontWeight: 600, color: '#EA580C' }}>
                                    -₹{(selectedInvoice.platformFee || ((selectedInvoice.grossAmount || 0) * 0.05) || 0).toLocaleString('en-IN')}.00
                                  </span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                                  <span>TDS Deducted (1% Sec 194J)</span>
                                  <span style={{ fontWeight: 600, color: '#DC2626' }}>
                                    -₹{(selectedInvoice.tdsDeduction || ((selectedInvoice.grossAmount || 0) * 0.01) || 0).toLocaleString('en-IN')}.00
                                  </span>
                                </div>
                              </>
                            )}
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #E2E8F0', paddingTop: '8px', marginTop: '2px', fontSize: '13px' }}>
                              <div>
                                <span style={{ fontWeight: 800, color: '#0F172A' }}>
                                  {isFreeHash ? 'Starter Grant' : isHashUsed ? 'Usage' : isBankVerify ? (isPaid ? 'Refund Status' : 'Status') : isCreditPurchase ? 'Total Paid' : 'Net Disbursed by TIA'}
                                </span>
                                {!isCreditPurchase && !isBankVerify && (
                                  <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 500 }}>Direct to Bank Account</div>
                                )}
                              </div>
                              <span style={{ fontWeight: 900, color: '#0052FF' }}>
                                {isFreeHash ? '+1 Hash (₹0)' : isHashUsed ? '-1 Hash (Pitch)' : isBankVerify ? (isPaid ? '₹1.00 Refunded' : selectedInvoice.statusLabel || 'Pending') : `₹${(selectedInvoice.netAmount || 0).toLocaleString('en-IN')}.00`}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Verified Banner for Paid Tx */}
                        {isPaid && !isFreeHash && !isHashUsed && !isBankVerify && (
                          <div
                            style={{
                              backgroundColor: '#ECFDF5',
                              border: '1px solid #A7F3D0',
                              borderRadius: '12px',
                              padding: '12px 14px',
                              marginBottom: '14px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                            }}
                          >
                            <div
                              style={{
                                width: '24px',
                                height: '24px',
                                borderRadius: '50%',
                                backgroundColor: '#059669',
                                color: '#FFFFFF',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 900,
                                fontSize: '13px',
                                flexShrink: 0,
                              }}
                            >
                              ✓
                            </div>
                            <div>
                              <div style={{ fontSize: '12px', fontWeight: 800, color: '#065F46' }}>
                                {isCreditPurchase ? 'Hash Purchase Confirmed' : 'Claim Verified & Disbursed'}
                              </div>
                              <div style={{ fontSize: '10.5px', color: '#047857', marginTop: '1px' }}>
                                {isCreditPurchase
                                  ? `Added to creator balance${selectedInvoice.utrNumber ? ` • Ref: ${selectedInvoice.utrNumber}` : ''}`
                                  : `Credited to ${selectedInvoice.bankName || bankAccount?.bankName || 'Verified Bank'} (•••• ${selectedInvoice.accountLast4 || bankAccount?.accountNumberLast4 || bankAccount?.accountNumber?.slice(-4) || '----'})${selectedInvoice.utrNumber ? ` • Ref: ${selectedInvoice.utrNumber}` : ''}`}
                              </div>
                            </div>
                          </div>
                        )}

                        {isBankVerify && (
                          <div
                            style={{
                              backgroundColor: selectedInvoice.failureReason ? '#FEF2F2' : isPaid ? '#ECFDF5' : '#FFF7ED',
                              border: `1px solid ${selectedInvoice.failureReason ? '#FECACA' : isPaid ? '#A7F3D0' : '#FED7AA'}`,
                              borderRadius: '12px',
                              padding: '12px 14px',
                              marginBottom: '14px',
                              fontSize: '12px',
                              color: selectedInvoice.failureReason ? '#B91C1C' : isPaid ? '#065F46' : '#9A3412',
                            }}
                          >
                            <div style={{ fontWeight: 800 }}>
                              {isPaid
                                ? 'Bank Account Verified & ₹1 Refund Initiated'
                                : selectedInvoice.failureReason || 'Awaiting Razorpay Payment Confirmation'}
                            </div>
                            {selectedInvoice.utrNumber && (
                              <div style={{ fontSize: '11px', marginTop: '3px', fontFamily: 'monospace' }}>
                                Razorpay Ref: {selectedInvoice.utrNumber}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Bottom Primary Action Button */}
                        {isBankVerify ? (
                          <button
                            type="button"
                            onClick={() => setShowBankModal(true)}
                            style={{
                              width: '100%',
                              padding: '12px',
                              backgroundColor: isPaid ? '#F8FAFC' : '#0052FF',
                              color: isPaid ? '#0F172A' : '#FFFFFF',
                              border: isPaid ? '1px solid #CBD5E1' : 'none',
                              borderRadius: '12px',
                              fontSize: '12.5px',
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            {isPaid ? 'View Linked Bank Account →' : 'Check / Complete Bank Verification →'}
                          </button>
                        ) : isFreeHash || isHashUsed ? (
                          <button
                            type="button"
                            onClick={() => setShowCreditsStoreView(true)}
                            style={{
                              width: '100%',
                              padding: '12px',
                              backgroundColor: '#EFF6FF',
                              color: '#0052FF',
                              border: 'none',
                              borderRadius: '12px',
                              fontSize: '12.5px',
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            {isHashUsed ? 'Top Up Application Hashes →' : 'Get More Application Hashes →'}
                          </button>
                        ) : !isPaid ? (
                          <button
                            type="button"
                            disabled={isClaimingPayoutId === selectedInvoice.id}
                            onClick={() => handleClaimPayout(selectedInvoice.id)}
                            style={{
                              width: '100%',
                              padding: '13px',
                              backgroundColor: isClaimingPayoutId === selectedInvoice.id ? '#94A3B8' : '#0052FF',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: '12px',
                              fontSize: '13px',
                              fontWeight: 800,
                              cursor: isClaimingPayoutId === selectedInvoice.id ? 'wait' : 'pointer',
                              transition: 'all 0.15s ease',
                              boxShadow: isClaimingPayoutId === selectedInvoice.id ? 'none' : '0 4px 14px rgba(0, 82, 255, 0.25)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '8px',
                            }}
                            onMouseEnter={(e) => {
                              if (isClaimingPayoutId !== selectedInvoice.id) e.currentTarget.style.backgroundColor = '#0040D6';
                            }}
                            onMouseLeave={(e) => {
                              if (isClaimingPayoutId !== selectedInvoice.id) e.currentTarget.style.backgroundColor = '#0052FF';
                            }}
                          >
                            {isClaimingPayoutId === selectedInvoice.id ? (
                              <>
                                <div
                                  style={{
                                    width: '14px',
                                    height: '14px',
                                    border: '2px solid #FFFFFF',
                                    borderTopColor: 'transparent',
                                    borderRadius: '50%',
                                    animation: 'spin 0.8s linear infinite',
                                  }}
                                />
                                <span>Verifying & Disbursing Funds...</span>
                              </>
                            ) : (
                              <>
                                <span>Claim Payout to Bank (₹{(selectedInvoice.netAmount || 24750).toLocaleString('en-IN')})</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedReceiptTx(selectedInvoice)}
                            style={{
                              width: '100%',
                              padding: '12px',
                              backgroundColor: '#F8FAFC',
                              color: '#0F172A',
                              border: '1px solid #CBD5E1',
                              borderRadius: '10px',
                              fontSize: '12.5px',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              transition: 'all 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = '#EFF6FF';
                              e.currentTarget.style.borderColor = '#BFDBFE';
                              e.currentTarget.style.color = '#0052FF';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = '#F8FAFC';
                              e.currentTarget.style.borderColor = '#CBD5E1';
                              e.currentTarget.style.color = '#0F172A';
                            }}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="6 9 6 2 18 2 18 9" />
                              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                              <rect x="6" y="14" width="12" height="8" />
                            </svg>
                            <span>View Disbursal Slip / Voucher</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          );
}
