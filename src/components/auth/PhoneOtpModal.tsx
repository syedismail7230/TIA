'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Phone, RefreshCw, CheckCircle2, AlertCircle, ArrowRight, X } from 'lucide-react';
import { SupabaseAuthService } from '@/lib/services/supabase-auth.service';

interface PhoneOtpModalProps {
  isOpen: boolean;
  role?: 'CREATOR' | 'BRAND_ADMIN' | 'BRAND_USER';
  initialPhoneNumber?: string;
  initialCountryCode?: string;
  onSuccess: (user: any) => void;
  onClose: () => void;
}

export function PhoneOtpModal({
  isOpen,
  role = 'CREATOR',
  initialPhoneNumber = '',
  initialCountryCode = '+91',
  onSuccess,
  onClose,
}: PhoneOtpModalProps) {
  const [step, setStep] = useState<'PHONE_INPUT' | 'OTP_INPUT'>('PHONE_INPUT');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [timer, setTimer] = useState(60);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const cleanInitial = (initialPhoneNumber || '').replace(/\D/g, '');
    const code = initialCountryCode || '+91';
    setCountryCode(code);
    setPhoneNumber(cleanInitial);
    setOtpDigits(['', '', '', '', '', '']);
    setError(null);
    setSuccess(false);
    setTimer(60);

    if (cleanInitial.length >= 8) {
      handleSendSmsOtp(undefined, `${code}${cleanInitial}`);
    } else {
      setStep('PHONE_INPUT');
    }
  }, [isOpen, initialPhoneNumber, initialCountryCode]);

  useEffect(() => {
    if (!isOpen || step !== 'OTP_INPUT' || timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, step, timer]);

  if (!isOpen) return null;

  const handleSendSmsOtp = async (e?: React.FormEvent, overridePhone?: string) => {
    if (e) e.preventDefault();
    const cleanDigits = overridePhone
      ? overridePhone.replace(/[^\d+]/g, '')
      : `${countryCode}${phoneNumber.replace(/\D/g, '')}`;

    if (cleanDigits.replace(/\D/g, '').length < 8) {
      setStep('PHONE_INPUT');
      setError('Please enter a valid phone number (at least 8 digits).');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      await SupabaseAuthService.sendPhoneOtp(cleanDigits);
      setStep('OTP_INPUT');
      setTimer(60);

      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 100);
    } catch (err: any) {
      console.error('Supabase Phone OTP Error:', err);
      setError(
        err?.message ||
          'Unable to dispatch SMS OTP via Supabase Auth. Ensure Phone/Twilio provider is enabled in Supabase Dashboard.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (index: number, value: string) => {
    if (value.length > 1) {
      const pasted = value.replace(/\D/g, '').slice(0, 6);
      if (pasted.length === 6) {
        const newDigits = pasted.split('');
        setOtpDigits(newDigits);
        inputRefs.current[5]?.focus();
        handleVerifyCode(pasted);
        return;
      }
    }

    const char = value.slice(-1).replace(/\D/g, '');
    const newDigits = [...otpDigits];
    newDigits[index] = char;
    setOtpDigits(newDigits);

    if (char && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    if (index === 5 && char) {
      const fullCode = newDigits.join('');
      if (fullCode.length === 6) {
        handleVerifyCode(fullCode);
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyCode = async (codeToVerify?: string) => {
    const code = codeToVerify || otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter all 6 digits of the SMS code.');
      return;
    }

    const cleanPhone = phoneNumber.replace(/\D/g, '');
    const fullPhone = `${countryCode}${cleanPhone}`;

    try {
      setLoading(true);
      setError(null);

      await SupabaseAuthService.verifyPhoneOtp(fullPhone, code);

      const res = await fetch('/api/auth/phone/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to sync Supabase phone session.');
      }

      setSuccess(true);
      setTimeout(() => {
        onSuccess(data.user);
      }, 600);
    } catch (err: any) {
      console.error('Verify Phone Code Error:', err);
      setError(err.message || 'Incorrect or expired SMS verification code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tia-modal-backdrop">
      <div className="tia-modal-card">
        <div className="tia-modal-accent-line" />

        <button
          type="button"
          onClick={onClose}
          className="tia-modal-close-btn"
          aria-label="Close"
        >
          <X style={{ width: '18px', height: '18px' }} />
        </button>

        <div className="tia-modal-icon-badge">
          <Phone style={{ width: '28px', height: '28px' }} />
        </div>

        <h3 className="tia-modal-title">
          {step === 'PHONE_INPUT' ? 'Phone SMS Authentication' : 'Enter Verification Code'}
        </h3>
        <p className="tia-modal-desc">
          {step === 'PHONE_INPUT'
            ? 'Enter your mobile phone number to receive a Supabase SMS verification code.'
            : `We sent a 6-digit SMS OTP to ${countryCode} ${phoneNumber}`}
        </p>

        {error && (
          <div style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '12px',
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            color: '#DC2626',
            fontSize: '12.5px',
            lineHeight: 1.45,
          }}>
            <AlertCircle style={{ width: '16px', height: '16px', flexShrink: 0, marginTop: '2px' }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '12px',
            background: '#EFF6FF',
            border: '1px solid #BFDBFE',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            color: '#0052FF',
            fontSize: '13px',
          }}>
            <CheckCircle2 style={{ width: '18px', height: '18px', flexShrink: 0 }} />
            <span style={{ fontWeight: 600 }}>Phone verified via Supabase Auth! Authenticating...</span>
          </div>
        )}

        {step === 'PHONE_INPUT' && (
          <form onSubmit={handleSendSmsOtp} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '8px' }}>
                Mobile Phone Number
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  style={{
                    width: '105px',
                    background: '#F8FAFC',
                    border: '1.5px solid #CBD5E1',
                    borderRadius: '12px',
                    padding: '12px 10px',
                    color: '#0F172A',
                    fontSize: '13.5px',
                    fontWeight: 600,
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <option value="+91">🇮🇳 +91</option>
                  <option value="+1">🇺🇸 +1</option>
                  <option value="+44">🇬🇧 +44</option>
                  <option value="+971">🇦🇪 +971</option>
                  <option value="+65">🇸🇬 +65</option>
                  <option value="+61">🇦🇺 +61</option>
                </select>
                <input
                  type="tel"
                  required
                  placeholder="9876543210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="tia-input"
                  style={{ flex: 1, fontSize: '14px' }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="tia-modal-primary-btn"
            >
              {loading ? 'Sending SMS OTP...' : 'Send Verification Code'}
              <ArrowRight size={16} />
            </button>
          </form>
        )}

        {step === 'OTP_INPUT' && (
          <div>
            <div className="tia-otp-digit-row">
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className="tia-otp-digit-input"
                  disabled={loading || success}
                />
              ))}
            </div>

            <button
              type="button"
              disabled={loading || success || otpDigits.join('').length !== 6}
              onClick={() => handleVerifyCode()}
              className="tia-modal-primary-btn"
            >
              {loading ? 'Verifying SMS OTP...' : 'Verify & Continue'}
              <ArrowRight size={16} />
            </button>

            <div style={{
              marginTop: '18px',
              textAlign: 'center',
              fontSize: '12.5px',
              color: '#64748B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}>
              <button
                type="button"
                onClick={() => setStep('PHONE_INPUT')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748B',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                }}
              >
                Change Number
              </button>
              <span>•</span>
              {timer > 0 ? (
                <span style={{ color: '#94A3B8', fontFamily: 'monospace' }}>Resend in {timer}s</span>
              ) : (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSendSmsOtp()}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#0052FF',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    cursor: 'pointer',
                    fontSize: '12.5px',
                  }}
                >
                  <RefreshCw style={{ width: '12px', height: '12px' }} />
                  <span>Resend SMS OTP</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
