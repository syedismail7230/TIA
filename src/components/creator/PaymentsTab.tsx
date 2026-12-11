import React from 'react';
import { CreatorPayment, CreatorBankAccount } from './types';
import { HashIcon } from './CreatorIcons';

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
}: PaymentsTabProps) {
  const [hideBalances, setHideBalances] = React.useState(false);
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

          // Dynamic metric totals
          const totalInvoicedGross = payments.reduce((acc, curr) => acc + (curr.grossAmount || 0), 0);
          const totalPaidGross = payments.filter((p) => p.status === 'PAID').reduce((acc, curr) => acc + (curr.grossAmount || 0), 0);
          const totalUnpaidGross = payments.filter((p) => p.status === 'UNCLAIMED').reduce((acc, curr) => acc + (curr.grossAmount || 0), 0);
          const paidCount = payments.filter((p) => p.status === 'PAID').length;
          const unpaidCount = payments.filter((p) => p.status === 'UNCLAIMED').length;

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
                  <h2 style={{ fontSize: '28px', fontWeight: 800, color: '#0F172A', margin: '0 0 4px 0', letterSpacing: '-0.02em' }}>
                    Buy Hashes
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

                  {/* Custom Dynamic Interactive Slider Track matching Inspiration UI */}
                  <div style={{ position: 'relative', marginBottom: '42px', maxWidth: '580px', paddingTop: '16px', paddingBottom: '10px' }}>
                    {/* Background Track */}
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        height: '10px',
                        backgroundColor: '#F1F5F9',
                        borderRadius: '999px',
                        border: '1px solid #E2E8F0',
                        overflow: 'visible',
                      }}
                    >
                      {/* Active Blue Filled Track */}
                      <div
                        style={{
                          height: '100%',
                          width: `${((storeSliderCredits - 1) / 99) * 100}%`,
                          backgroundColor: '#0052FF',
                          borderRadius: '999px',
                          transition: 'width 0.05s ease',
                        }}
                      />

                      {/* Custom Floating Thumb Knob Pill */}
                      <div
                        style={{
                          position: 'absolute',
                          top: '50%',
                          left: `clamp(26px, ${((storeSliderCredits - 1) / 99) * 100}%, calc(100% - 26px))`,
                          transform: 'translate(-50%, -50%)',
                          backgroundColor: '#FFFFFF',
                          border: '2px solid #0052FF',
                          borderRadius: '24px',
                          padding: '4px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          boxShadow: '0 4px 14px rgba(0, 82, 255, 0.28), 0 2px 6px rgba(0,0,0,0.06)',
                          pointerEvents: 'none',
                          userSelect: 'none',
                          zIndex: 2,
                          whiteSpace: 'nowrap',
                          transition: 'left 0.05s ease',
                        }}
                      >
                        <HashIcon size={12} color="#0052FF" />
                        <span style={{ fontSize: '13px', fontWeight: 900, color: '#0F172A' }}>{storeSliderCredits}</span>
                      </div>
                    </div>

                    {/* Invisible full-interactive native range overlay */}
                    <input
                      type="range"
                      min="1"
                      max="100"
                      step="1"
                      value={storeSliderCredits}
                      onChange={(e) => setStoreSliderCredits(parseInt(e.target.value, 10))}
                      style={{
                        position: 'absolute',
                        top: '6px',
                        left: 0,
                        width: '100%',
                        height: '32px',
                        opacity: 0,
                        cursor: 'pointer',
                        zIndex: 4,
                        margin: 0,
                      }}
                    />

                    {/* Min / Max Labels below slider */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                        marginTop: '18px',
                        fontSize: '12px',
                        color: '#94A3B8',
                        fontWeight: 600,
                      }}
                    >
                      <span style={{ cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => setStoreSliderCredits(1)}>
                        1 Hash
                      </span>
                      {activePricing.discountPct > 0 ? (
                        <span
                          style={{
                            backgroundColor: '#ECFDF5',
                            color: '#059669',
                            border: '1px solid #A7F3D0',
                            padding: '3px 10px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          🎉 {activePricing.discountPct}% Bulk Discount Applied
                        </span>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#64748B', whiteSpace: 'nowrap' }}>
                          Drag to customize
                        </span>
                      )}
                      <span style={{ cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => setStoreSliderCredits(100)}>
                        100 Hashes
                      </span>
                    </div>
                  </div>

                  {/* Section Heading */}
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A', marginBottom: '14px' }}>
                    Or select our packages
                  </div>

                  {/* 4 Sleek White/Blue Package Cards matching TIA theme */}
                  <div className="credits-packages-grid">
                    {/* Package 1: 5 Credits */}
                    <div
                      onClick={() => setStoreSliderCredits(5)}
                      style={{
                        backgroundColor: storeSliderCredits === 5 ? '#F8FAFC' : '#FFFFFF',
                        borderRadius: '16px',
                        padding: '16px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        border: storeSliderCredits === 5 ? '2px solid #0052FF' : '1px solid #E2E8F0',
                        boxShadow: storeSliderCredits === 5 ? '0 4px 16px rgba(0, 82, 255, 0.08)' : '0 1px 3px rgba(0,0,0,0.02)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div>
                        <div style={{ backgroundColor: '#EFF6FF', color: '#0052FF', border: '1px solid #BFDBFE', borderRadius: '20px', padding: '3px 8px', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '12px' }}>
                          <HashIcon size={11} color="#0052FF" />
                          <span>5</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', marginBottom: '3px' }}>
                          <span style={{ fontSize: '19px', fontWeight: 900, color: '#0F172A' }}>₹445</span>
                          <span style={{ fontSize: '11px', color: '#94A3B8', textDecoration: 'line-through' }}>₹495</span>
                        </div>
                        <div style={{ fontSize: '10.5px', color: '#059669', fontWeight: 700, marginBottom: '14px' }}>
                          10% discount
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBuyCredits(5, 445);
                          setShowCreditsStoreView(false);
                        }}
                        style={{
                          width: '100%',
                          backgroundColor: storeSliderCredits === 5 ? '#0052FF' : '#F1F5F9',
                          color: storeSliderCredits === 5 ? '#FFFFFF' : '#0F172A',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '7px',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        Buy now
                      </button>
                    </div>

                    {/* Package 2: 15 Credits */}
                    <div
                      onClick={() => setStoreSliderCredits(15)}
                      style={{
                        backgroundColor: storeSliderCredits === 15 ? '#F8FAFC' : '#FFFFFF',
                        borderRadius: '16px',
                        padding: '16px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        border: storeSliderCredits === 15 ? '2px solid #0052FF' : '1px solid #E2E8F0',
                        boxShadow: storeSliderCredits === 15 ? '0 4px 16px rgba(0, 82, 255, 0.08)' : '0 1px 3px rgba(0,0,0,0.02)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div>
                        <div style={{ backgroundColor: '#EFF6FF', color: '#0052FF', border: '1px solid #BFDBFE', borderRadius: '20px', padding: '3px 8px', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '12px' }}>
                          <HashIcon size={11} color="#0052FF" />
                          <span>15</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', marginBottom: '3px' }}>
                          <span style={{ fontSize: '19px', fontWeight: 900, color: '#0F172A' }}>₹1,260</span>
                          <span style={{ fontSize: '11px', color: '#94A3B8', textDecoration: 'line-through' }}>₹1,485</span>
                        </div>
                        <div style={{ fontSize: '10.5px', color: '#059669', fontWeight: 700, marginBottom: '14px' }}>
                          15% discount
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBuyCredits(15, 1260);
                          setShowCreditsStoreView(false);
                        }}
                        style={{
                          width: '100%',
                          backgroundColor: storeSliderCredits === 15 ? '#0052FF' : '#F1F5F9',
                          color: storeSliderCredits === 15 ? '#FFFFFF' : '#0F172A',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '7px',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        Buy now
                      </button>
                    </div>

                    {/* Package 3: 35 Credits (People's Choice - green badge!) */}
                    <div
                      onClick={() => setStoreSliderCredits(35)}
                      style={{
                        backgroundColor: storeSliderCredits === 35 ? '#F8FAFC' : '#FFFFFF',
                        borderRadius: '16px',
                        padding: '16px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        border: storeSliderCredits === 35 ? '2px solid #0052FF' : '1px solid #E2E8F0',
                        boxShadow: storeSliderCredits === 35 ? '0 6px 20px rgba(0, 82, 255, 0.12)' : '0 1px 3px rgba(0,0,0,0.02)',
                        transition: 'all 0.15s ease',
                        position: 'relative',
                      }}
                    >
                      {/* Green People Choice Tag */}
                      <span
                        style={{
                          position: 'absolute',
                          top: '-9px',
                          right: '8px',
                          backgroundColor: '#0052FF',
                          color: '#FFFFFF',
                          fontSize: '8px',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: '6px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.02em',
                          boxShadow: '0 2px 4px rgba(0, 82, 255, 0.25)',
                        }}
                      >
                        People Choice
                      </span>

                      <div>
                        <div style={{ backgroundColor: '#EFF6FF', color: '#0052FF', border: '1px solid #BFDBFE', borderRadius: '20px', padding: '3px 8px', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '12px' }}>
                          <HashIcon size={11} color="#0052FF" />
                          <span>35</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', marginBottom: '3px' }}>
                          <span style={{ fontSize: '19px', fontWeight: 900, color: '#0F172A' }}>₹2,590</span>
                          <span style={{ fontSize: '11px', color: '#94A3B8', textDecoration: 'line-through' }}>₹3,465</span>
                        </div>
                        <div style={{ fontSize: '10.5px', color: '#059669', fontWeight: 700, marginBottom: '14px' }}>
                          25% discount
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBuyCredits(35, 2590);
                          setShowCreditsStoreView(false);
                        }}
                        style={{
                          width: '100%',
                          backgroundColor: storeSliderCredits === 35 ? '#0052FF' : '#F1F5F9',
                          color: storeSliderCredits === 35 ? '#FFFFFF' : '#0F172A',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '7px',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        Buy now
                      </button>
                    </div>

                    {/* Package 4: 75 Credits */}
                    <div
                      onClick={() => setStoreSliderCredits(75)}
                      style={{
                        backgroundColor: storeSliderCredits === 75 ? '#F8FAFC' : '#FFFFFF',
                        borderRadius: '16px',
                        padding: '16px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        border: storeSliderCredits === 75 ? '2px solid #0052FF' : '1px solid #E2E8F0',
                        boxShadow: storeSliderCredits === 75 ? '0 4px 16px rgba(0, 82, 255, 0.08)' : '0 1px 3px rgba(0,0,0,0.02)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div>
                        <div style={{ backgroundColor: '#EFF6FF', color: '#0052FF', border: '1px solid #BFDBFE', borderRadius: '20px', padding: '3px 8px', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '12px' }}>
                          <HashIcon size={11} color="#0052FF" />
                          <span>75</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', marginBottom: '3px' }}>
                          <span style={{ fontSize: '19px', fontWeight: 900, color: '#0F172A' }}>₹4,820</span>
                          <span style={{ fontSize: '11px', color: '#94A3B8', textDecoration: 'line-through' }}>₹7,425</span>
                        </div>
                        <div style={{ fontSize: '10.5px', color: '#059669', fontWeight: 700, marginBottom: '14px' }}>
                          35% discount
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBuyCredits(75, 4820);
                          setShowCreditsStoreView(false);
                        }}
                        style={{
                          width: '100%',
                          backgroundColor: storeSliderCredits === 75 ? '#0052FF' : '#F1F5F9',
                          color: storeSliderCredits === 75 ? '#FFFFFF' : '#0F172A',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '7px',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        Buy now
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
                  </span>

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
                </div>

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
                  <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600 }}>Pending Release</div>
                  <div style={{ fontSize: '21px', fontWeight: 700, color: '#0F172A', marginTop: '6px', letterSpacing: '-0.025em' }}>
                    {hideBalances ? '₹••••' : `₹${totalUnpaidGross.toLocaleString('en-IN')}.00`}
                  </div>
                  <div style={{ fontSize: '11.5px', color: unpaidCount > 0 ? '#0052FF' : '#94A3B8', fontWeight: 600, marginTop: '4px' }}>
                    {unpaidCount} ready to claim
                  </div>
                </div>
              </div>

              {/* 4. PAYOUT PROTECTION TRACKER & HASHES CARD */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '20px',
                  padding: '16px 18px',
                  border: '1px solid rgba(241, 245, 249, 0.9)',
                  boxShadow: '0 4px 20px rgba(15, 23, 42, 0.035)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
                  <div>
                    <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 500 }}>Application Hashes &amp; Payout Flow</div>
                    <div style={{ fontSize: '16px', fontWeight: 700, color: '#0F172A', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>{applyCredits} {applyCredits === 1 ? 'Hash Available' : 'Hashes Available'}</span>
                      <button
                        type="button"
                        onClick={() => setShowCreditsStoreView(true)}
                        style={{
                          backgroundColor: '#0052FF',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '9999px',
                          padding: '3px 10px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        + Top Up
                      </button>
                    </div>
                  </div>

                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      backgroundColor: '#ECFDF5',
                      color: '#059669',
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    <span>Protected Payout</span>
                  </span>
                </div>

                {/* Minimal 3-Step Horizontal Lifecycle Track */}
                <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', alignItems: 'center', paddingTop: '4px' }}>
                  <div style={{ position: 'absolute', top: '12px', left: '16%', right: '16%', height: '2px', backgroundColor: '#E2E8F0', zIndex: 0 }} />
                  {[
                    { label: 'Work Approved', active: payments.length > 0 },
                    { label: 'Milestone Ready', active: unpaidCount > 0 || paidCount > 0 },
                    { label: 'Paid Out', active: paidCount > 0 },
                  ].map((step) => (
                    <div key={step.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', position: 'relative', zIndex: 1 }}>
                      <div
                        style={{
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          backgroundColor: '#FFFFFF',
                          border: step.active ? '4px solid #0052FF' : '3px solid #CBD5E1',
                          boxShadow: step.active ? '0 0 0 3px rgba(0, 82, 255, 0.12)' : 'none',
                        }}
                      />
                      <span style={{ fontSize: '11px', fontWeight: step.active ? 700 : 500, color: step.active ? '#0F172A' : '#64748B', textAlign: 'center' }}>
                        {step.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5. SPLIT TRANSACTIONS WORKSPACE */}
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
                                      backgroundColor: isPaid ? '#ECFDF5' : '#FFF7ED',
                                      color: isPaid ? '#059669' : '#EA580C',
                                    }}
                                  >
                                    {isPaid ? 'Paid' : 'Pending'}
                                  </span>
                                </td>
                                <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700, color: isPaid ? '#059669' : '#0F172A' }}>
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
                      filteredInvoices.map((invoice) => {
                        const isSelected = selectedInvoice?.id === invoice.id;
                        const isPaid = invoice.status === 'PAID';
                        const isCredit = invoice.id?.includes('cred');

                        return (
                          <div
                            key={invoice.id}
                            onClick={() => {
                              setSelectedInvoiceId(invoice.id);
                              setInvoiceDetailOpen(true);
                            }}
                            style={{
                              backgroundColor: isSelected ? '#F8FAFF' : '#FFFFFF',
                              border: isSelected ? '1px solid #BFDBFE' : '1px solid #F1F5F9',
                              borderRadius: '18px',
                              padding: '12px 14px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '12px',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  width: '40px',
                                  height: '40px',
                                  borderRadius: '50%',
                                  backgroundColor: isCredit ? '#EFF6FF' : (invoice.logoBg || '#EFF6FF'),
                                  color: isCredit ? '#0052FF' : '#FFFFFF',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '12.5px',
                                  fontWeight: 700,
                                  flexShrink: 0,
                                }}
                              >
                                {isCredit ? <HashIcon size={16} color="#0052FF" /> : (invoice.initials || 'PH')}
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {invoice.mediaName}
                                </div>
                                <div style={{ fontSize: '11.5px', color: '#64748B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '1px' }}>
                                  {invoice.authorizedAt} · {invoice.campaign}
                                </div>
                              </div>
                            </div>

                            <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px' }}>
                              <div style={{ fontSize: '14px', fontWeight: 700, color: isCredit ? '#0F172A' : isPaid ? '#059669' : '#0F172A' }}>
                                {hideBalances ? '••••' : `${isPaid && !isCredit ? '+' : ''}${invoice.priceFormatted || invoice.amount}`}
                              </div>
                              <span
                                style={{
                                  fontSize: '10.5px',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '9999px',
                                  backgroundColor: isPaid ? '#ECFDF5' : '#FFF7ED',
                                  color: isPaid ? '#059669' : '#D97706',
                                }}
                              >
                                {isPaid ? 'Paid' : 'Pending'}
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
                  const isCreditPurchase = selectedInvoice.id?.includes('cred');
                  const isPaid = selectedInvoice.status === 'PAID';
                  const creatorName = currentUser?.name || 'Creator';
                  const creatorEmail = currentUser?.email || 'creator@example.com';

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
                              {isCreditPurchase ? 'From (You)' : 'From (Brand)'}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <div
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '8px',
                                  backgroundColor: isCreditPurchase ? '#0052FF' : (selectedInvoice.logoBg || '#2563EB'),
                                  color: '#FFFFFF',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '11px',
                                  fontWeight: 900,
                                  flexShrink: 0,
                                }}
                              >
                                {isCreditPurchase ? <HashIcon size={15} color="#FFFFFF" /> : (selectedInvoice.initials || 'PH')}
                              </div>
                              <div style={{ minWidth: 0, overflow: 'hidden' }}>
                                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {isCreditPurchase ? creatorName : (selectedInvoice.billedTo || selectedInvoice.mediaName)}
                                </div>
                                <div style={{ fontSize: '10.5px', color: '#94A3B8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {isCreditPurchase ? creatorEmail : selectedInvoice.city || 'India'}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* To Entity */}
                          <div style={{ minWidth: 0, overflow: 'hidden' }}>
                            <div style={{ fontSize: '10.5px', color: '#94A3B8', fontWeight: 700, marginBottom: '6px', textTransform: 'uppercase' }}>
                              {isCreditPurchase ? 'To (TIA)' : 'To (You / Creator)'}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <div
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '8px',
                                  backgroundColor: isCreditPurchase ? '#0F172A' : '#0052FF',
                                  color: '#FFFFFF',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '11px',
                                  fontWeight: 900,
                                  flexShrink: 0,
                                }}
                              >
                                {isCreditPurchase ? 'TIA' : 'YOU'}
                              </div>
                              <div style={{ minWidth: 0, overflow: 'hidden' }}>
                                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {isCreditPurchase ? 'The Influencers Agency' : creatorName}
                                </div>
                                <div style={{ fontSize: '10.5px', color: '#94A3B8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {isCreditPurchase ? 'billing@theinfluencersagency.com' : creatorEmail}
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
                              <span>Gross Contract Total</span>
                              <span style={{ fontWeight: 600, color: '#0F172A' }}>{selectedInvoice.priceFormatted || selectedInvoice.amount}</span>
                            </div>
                            {!isCreditPurchase && (
                              <>
                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                                  <span>TIA Platform Fee (5% Commission)</span>
                                  <span style={{ fontWeight: 600, color: '#EA580C' }}>
                                    -₹{(selectedInvoice.platformFee || ((selectedInvoice.grossAmount || 0) * 0.05) || 1250).toLocaleString('en-IN')}.00
                                  </span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                                  <span>TDS Deducted (1% Sec 194J)</span>
                                  <span style={{ fontWeight: 600, color: '#DC2626' }}>
                                    -₹{(selectedInvoice.tdsDeduction || ((selectedInvoice.grossAmount || 0) * 0.01) || 250).toLocaleString('en-IN')}.00
                                  </span>
                                </div>
                              </>
                            )}
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #E2E8F0', paddingTop: '8px', marginTop: '2px', fontSize: '13px' }}>
                              <div>
                                <span style={{ fontWeight: 800, color: '#0F172A' }}>
                                  {isCreditPurchase ? 'Total Paid' : 'Net Disbursed by TIA'}
                                </span>
                                {!isCreditPurchase && (
                                  <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 500 }}>Direct to Bank Account</div>
                                )}
                              </div>
                              <span style={{ fontWeight: 900, color: '#0052FF' }}>
                                ₹{(selectedInvoice.netAmount || 23500).toLocaleString('en-IN')}.00
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Verified Banner for Paid Tx */}
                        {isPaid && (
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
                                Claim Verified & Disbursed
                              </div>
                              <div style={{ fontSize: '10.5px', color: '#047857', marginTop: '1px' }}>
                                Credited to {bankAccount?.bankName || 'HDFC Bank'} (•••• {bankAccount?.accountNumber ? bankAccount.accountNumber.slice(-4) : '0482'}) • UTR: {selectedInvoice.utrNumber || 'HDFC9821049219'}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Bottom Primary Action Button */}
                        {!isPaid ? (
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
