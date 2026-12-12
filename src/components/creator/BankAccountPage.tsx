import React from 'react';
import { Check, CheckCircle2 } from 'lucide-react';
import type { CreatorBankAccount } from './types';
import { InfoHint } from '@/components/ui/InfoHint';

export interface BankFormState {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  confirmAccountNumber: string;
  ifscCode: string;
  accountType: 'SAVINGS' | 'CURRENT';
  upiId: string;
  panNumber: string;
}

export interface IfscLookupState {
  ifsc: string;
  bank: string;
  branch: string;
  city: string;
  state: string;
  neft: boolean;
  imps: boolean;
  rtgs: boolean;
  upi: boolean;
}

interface BankAccountPageProps {
  bankAccount: CreatorBankAccount | null;
  bankForm: BankFormState;
  setBankForm: React.Dispatch<React.SetStateAction<BankFormState>>;
  resolvedCreatorName: string;
  isVerifyingBank: boolean;
  isSyncingBank?: boolean;
  bankVerificationSuccess: string | null;
  bankVerificationError: string | null;
  ifscLookup: IfscLookupState | null;
  ifscLoading: boolean;
  ifscError: string | null;
  onBack: () => void;
  onSubmitVerify: (e: React.FormEvent) => void;
  onUnlinkBank: () => void;
  onSyncBankStatus?: () => void;
}

function toCleanTitleCase(text: string): string {
  return text
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function BankAccountPage({
  bankAccount,
  bankForm,
  setBankForm,
  resolvedCreatorName,
  isVerifyingBank,
  isSyncingBank,
  bankVerificationSuccess,
  bankVerificationError,
  ifscLookup,
  ifscLoading,
  ifscError,
  onBack,
  onSubmitVerify,
  onUnlinkBank,
  onSyncBankStatus,
}: BankAccountPageProps) {
  const [confirmUnlink, setConfirmUnlink] = React.useState(false);

  React.useEffect(() => {
    if (!bankAccount?.verified) {
      setConfirmUnlink(false);
    }
  }, [bankAccount?.verified]);

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '1060px',
        margin: '0 auto',
        paddingBottom: '72px',
      }}
    >
      {/* Back Button Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <button
          type="button"
          onClick={onBack}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '999px',
            padding: '8px 16px',
            fontSize: '13px',
            fontWeight: 700,
            color: '#0F172A',
            cursor: 'pointer',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          <span>Back</span>
        </button>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: '#EFF6FF',
            color: '#0052FF',
            border: '1px solid #BFDBFE',
            borderRadius: '999px',
            padding: '5px 12px',
            fontSize: '11.5px',
            fontWeight: 700,
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <span>Secured by Razorpay</span>
        </div>
      </div>

      {/* Main Split Container */}
      <div
        className="credits-store-split"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: '22px',
          alignItems: 'start',
        }}
      >
        {/* Left: Bank Details & Razorpay Verification Form */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '24px',
            border: '1px solid #E2E8F0',
            padding: '26px',
            boxShadow: '0 10px 30px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '14px',
                backgroundColor: '#EFF6FF',
                color: '#0052FF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="22" x2="21" y2="22" />
                <line x1="6" y1="18" x2="6" y2="11" />
                <line x1="10" y1="18" x2="10" y2="11" />
                <line x1="14" y1="18" x2="14" y2="11" />
                <line x1="18" y1="18" x2="18" y2="11" />
                <polygon points="12 2 20 7 4 7" />
              </svg>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.02em', display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  <span>{bankAccount?.verified ? 'Bank Account Linked' : 'Link Bank Account for Payouts'}</span>
                  <InfoHint
                    title="₹1 Verification & Security"
                    description="Razorpay runs a refundable ₹1 check to verify account ownership and IFSC routing. Account numbers are encrypted with AES-256-GCM, only 1 verified payout account can stay active at a time, and failed attempts never block retrying."
                    size={15}
                  />
                </h2>
                {bankAccount?.verified && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#059669',
                    }}
                  >
                    <CheckCircle2 size={14} strokeWidth={2.3} />
                    <span>Linked &amp; Active</span>
                  </span>
                )}
              </div>
              <p style={{ fontSize: '12.5px', color: '#64748B', margin: '3px 0 0 0' }}>
                {bankAccount?.verified
                  ? `Active for payouts — funds settle directly to ${bankAccount.bankName} (•••• ${bankAccount.accountNumberLast4}).`
                  : 'No bank account is currently linked. Verify your IFSC and complete the refundable ₹1 Razorpay check to link.'}
              </p>
            </div>
          </div>

          {bankVerificationSuccess && (
            <div
              style={{
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                color: '#065F46',
                padding: '12px 14px',
                borderRadius: '14px',
                fontSize: '12.5px',
                fontWeight: 700,
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Check size={15} strokeWidth={2.5} style={{ flexShrink: 0 }} />
              <span>{bankVerificationSuccess}</span>
            </div>
          )}

          {bankVerificationError && (
            <div
              style={{
                backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#B91C1C',
                padding: '12px 14px',
                borderRadius: '14px',
                fontSize: '12.5px',
                fontWeight: 700,
                marginBottom: '16px',
              }}
            >
              {bankVerificationError}
            </div>
          )}

          {bankAccount?.verified ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                }}
              >
                <Check
                  size={15}
                  strokeWidth={2.5}
                  style={{
                    color: '#059669',
                    flexShrink: 0,
                    marginTop: '2px',
                  }}
                />
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#059669' }}>
                    Your bank account is linked &amp; ready for payouts
                  </div>
                  <div style={{ fontSize: '12px', color: '#047857', marginTop: '2px', lineHeight: 1.45 }}>
                    No action needed — approved campaign earnings will transfer to this verified account automatically.
                  </div>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: '#F8FAFC',
                  borderRadius: '16px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  fontSize: '13px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 800, fontSize: '15px', color: '#0F172A' }}>{bankAccount.bankName}</span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#059669',
                    }}
                  >
                    <CheckCircle2 size={14} strokeWidth={2.3} />
                    <span>Linked · Razorpay Verified</span>
                  </span>
                </div>
                {bankAccount.branchName && (
                  <div style={{ fontSize: '12px', color: '#64748B' }}>
                    {toCleanTitleCase(bankAccount.branchName)}
                    {bankAccount.branchCity ? `, ${toCleanTitleCase(bankAccount.branchCity)}` : ''}
                  </div>
                )}
                <div style={{ height: '1px', backgroundColor: '#E2E8F0', margin: '2px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748B' }}>Account Holder</span>
                  <span style={{ fontWeight: 700, color: '#0F172A' }}>{bankAccount.accountHolderName}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748B' }}>Account Number</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0F172A' }}>
                    {bankAccount.accountNumberMasked || `••••${bankAccount.accountNumberLast4 || '****'}`}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748B' }}>IFSC Code</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0F172A' }}>{bankAccount.ifscCode}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748B' }}>PAN</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0F172A' }}>{bankAccount.panNumber || 'Verified'}</span>
                </div>
                {bankAccount.verificationPaymentId && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748B' }}>Razorpay Auth ID</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0052FF', fontSize: '12px' }}>
                      {bankAccount.verificationPaymentId}
                    </span>
                  </div>
                )}
                {bankAccount.verificationRefundId && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748B' }}>₹1 Refund ID</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#059669', fontSize: '12px' }}>
                      {bankAccount.verificationRefundId}
                    </span>
                  </div>
                )}
              </div>

              {!confirmUnlink ? (
                <div
                  style={{
                    backgroundColor: '#F8FAFC',
                    borderRadius: '14px',
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.45, flex: '1 1 220px' }}>
                    Want to switch to a different bank? Unlink this account to add a new one.
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmUnlink(true)}
                    disabled={isVerifyingBank || isSyncingBank}
                    style={{
                      backgroundColor: '#FFFFFF',
                      color: '#DC2626',
                      border: '1px solid #FECACA',
                      borderRadius: '10px',
                      padding: '8px 14px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Change / Unlink Bank
                  </button>
                </div>
              ) : (
                <div
                  style={{
                    backgroundColor: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: '14px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#991B1B' }}>
                    Unlink {bankAccount.bankName} (•••• {bankAccount.accountNumberLast4})?
                  </div>
                  <div style={{ fontSize: '12px', color: '#B91C1C', lineHeight: 1.4 }}>
                    You will need to verify another bank account via Razorpay before receiving future payouts.
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setConfirmUnlink(false)}
                      disabled={isVerifyingBank || isSyncingBank}
                      style={{
                        flex: 1,
                        backgroundColor: '#FFFFFF',
                        color: '#0F172A',
                        border: '1px solid #CBD5E1',
                        borderRadius: '10px',
                        padding: '9px 14px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Keep Linked
                    </button>
                    <button
                      type="button"
                      onClick={onUnlinkBank}
                      disabled={isVerifyingBank || isSyncingBank}
                      style={{
                        flex: 1,
                        backgroundColor: '#DC2626',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '10px',
                        padding: '9px 14px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {isVerifyingBank ? 'Unlinking...' : 'Confirm Unlink'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={onSubmitVerify} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                Account Holder Full Name (as per Bank / PAN) *
              </label>
              <input
                type="text"
                required
                placeholder={`e.g. ${resolvedCreatorName}`}
                value={bankForm.accountHolderName}
                onChange={(e) => setBankForm({ ...bankForm, accountHolderName: e.target.value })}
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '12px',
                  border: '1px solid #CBD5E1',
                  fontSize: '14px',
                  outline: 'none',
                  backgroundColor: '#FFFFFF',
                }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                  IFSC Code *
                </label>
                <input
                  type="text"
                  required
                  maxLength={11}
                  placeholder="e.g. HDFC0000128"
                  value={bankForm.ifscCode}
                  onChange={(e) =>
                    setBankForm({
                      ...bankForm,
                      ifscCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                    })
                  }
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: `1px solid ${ifscError ? '#FCA5A5' : ifscLookup ? '#6EE7B7' : '#CBD5E1'}`,
                    fontSize: '14px',
                    fontFamily: 'monospace',
                    textTransform: 'uppercase',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                  Account Type *
                </label>
                <select
                  value={bankForm.accountType}
                  onChange={(e) => setBankForm({ ...bankForm, accountType: e.target.value as 'SAVINGS' | 'CURRENT' })}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1px solid #CBD5E1',
                    fontSize: '14px',
                    backgroundColor: '#FFFFFF',
                    outline: 'none',
                  }}
                >
                  <option value="SAVINGS">Savings Account</option>
                  <option value="CURRENT">Current Account</option>
                </select>
              </div>
            </div>

            {/* Live RBI / Razorpay IFSC Verification Pill */}
            {(ifscLoading || ifscLookup || ifscError || bankForm.bankName) && (
              <div
                style={{
                  backgroundColor: ifscError ? '#FEF2F2' : '#F8FAFC',
                  borderRadius: '14px',
                  padding: '12px 14px',
                  fontSize: '12.5px',
                  color: ifscError ? '#B91C1C' : '#0F172A',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                {ifscLoading ? (
                  <span style={{ color: '#64748B', fontWeight: 500 }}>Looking up bank branch...</span>
                ) : ifscError ? (
                  <span style={{ fontWeight: 600 }}>{ifscError}</span>
                ) : ifscLookup ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '10px',
                          backgroundColor: '#FFFFFF',
                          color: '#0052FF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
                        }}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="3" y1="22" x2="21" y2="22" />
                          <line x1="6" y1="18" x2="6" y2="11" />
                          <line x1="10" y1="18" x2="10" y2="11" />
                          <line x1="14" y1="18" x2="14" y2="11" />
                          <line x1="18" y1="18" x2="18" y2="11" />
                          <polygon points="12 2 20 7 4 7" />
                        </svg>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '13.5px', lineHeight: 1.25 }}>
                          {ifscLookup.bank}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {[ifscLookup.branch, ifscLookup.city, ifscLookup.state]
                            .filter(Boolean)
                            .map((part) => toCleanTitleCase(part))
                            .join(', ')}
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        backgroundColor: '#ECFDF5',
                        color: '#059669',
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '4px 9px',
                        borderRadius: '999px',
                        flexShrink: 0,
                      }}
                    >
                      Verified
                    </span>
                  </>
                ) : (
                  <div style={{ fontWeight: 600, color: '#0F172A' }}>{bankForm.bankName}</div>
                )}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                  Account Number *
                </label>
                <input
                  type="password"
                  required
                  placeholder="9-18 digit account no."
                  value={bankForm.accountNumber}
                  onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value.replace(/\D/g, '') })}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1px solid #CBD5E1',
                    fontSize: '14px',
                    fontFamily: 'monospace',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                  Confirm Account Number *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Re-enter account no."
                  value={bankForm.confirmAccountNumber}
                  onChange={(e) => setBankForm({ ...bankForm, confirmAccountNumber: e.target.value.replace(/\D/g, '') })}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1px solid #CBD5E1',
                    fontSize: '14px',
                    fontFamily: 'monospace',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                  UPI ID / VPA (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. name@bank"
                  value={bankForm.upiId}
                  onChange={(e) => setBankForm({ ...bankForm, upiId: e.target.value.trim() })}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1px solid #CBD5E1',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'inline-flex', alignItems: 'center', gap: '5px', marginBottom: '5px' }}>
                  <span>PAN Number (Tax Compliance) *</span>
                  <InfoHint
                    title="PAN & Section 194J TDS"
                    description="Required under Indian tax rules for 1% statutory TDS reporting and compliant brand payout certificates."
                    size={12}
                  />
                </label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  placeholder="e.g. ABCDE1234F"
                  value={bankForm.panNumber}
                  onChange={(e) =>
                    setBankForm({
                      ...bankForm,
                      panNumber: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                    })
                  }
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1px solid #CBD5E1',
                    fontSize: '14px',
                    fontFamily: 'monospace',
                    textTransform: 'uppercase',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isVerifyingBank}
              style={{
                width: '100%',
                backgroundColor: '#0052FF',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '14px',
                padding: '14px 20px',
                fontSize: '14px',
                fontWeight: 800,
                cursor: isVerifyingBank ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginTop: '4px',
                boxShadow: '0 6px 18px rgba(0, 82, 255, 0.25)',
              }}
            >
              {isVerifyingBank ? (
                <>
                  <div
                    style={{
                      width: '15px',
                      height: '15px',
                      border: '2px solid #FFFFFF',
                      borderTopColor: 'transparent',
                      borderRadius: '50%',
                      animation: 'spin 0.8s linear infinite',
                    }}
                  />
                  <span>Verifying with Razorpay...</span>
                </>
              ) : (
                <span>Verify &amp; Link via Razorpay</span>
              )}
            </button>
          </form>
          )}
        </div>

        {/* Right: How Razorpay Verification Works (unverified/failed attempts are never shown as linked) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '24px',
              border: '1px solid #E2E8F0',
              padding: '22px',
              boxShadow: '0 10px 30px rgba(15, 23, 42, 0.04)',
            }}
          >
            <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', margin: '0 0 12px 0' }}>
              How Verification Works
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12.5px', color: '#475569', lineHeight: 1.5 }}>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <span style={{ width: '22px', height: '22px', borderRadius: '999px', backgroundColor: '#EFF6FF', color: '#0052FF', fontWeight: 800, fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  1
                </span>
                <span>Your 11-character IFSC is verified live against RBI and Razorpay bank branch records.</span>
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <span style={{ width: '22px', height: '22px', borderRadius: '999px', backgroundColor: '#EFF6FF', color: '#0052FF', fontWeight: 800, fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  2
                </span>
                <span>Razorpay Checkout opens for a ₹1 verification check via UPI or NetBanking to prove account ownership.</span>
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <span style={{ width: '22px', height: '22px', borderRadius: '999px', backgroundColor: '#ECFDF5', color: '#059669', fontWeight: 800, fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  3
                </span>
                <span>The ₹1 verification amount is automatically refunded and your account number is AES-256 encrypted for payouts.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
