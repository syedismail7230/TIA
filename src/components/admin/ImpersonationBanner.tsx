'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, ArrowLeft, Loader2, UserCheck } from 'lucide-react';

interface ImpersonationMeta {
  adminEmail: string;
  targetEmail: string;
  targetName: string;
  targetRole: string;
}

export function ImpersonationBanner() {
  const router = useRouter();
  const [meta, setMeta] = useState<ImpersonationMeta | null>(null);
  const [reverting, setReverting] = useState(false);

  useEffect(() => {
    // 1. Check client cookie first for instant render
    const parseMetaCookie = () => {
      try {
        const cookies = document.cookie.split(';');
        for (const cookie of cookies) {
          const [key, val] = cookie.trim().split('=');
          if (key === 'tia_impersonation_meta' && val) {
            return JSON.parse(decodeURIComponent(val));
          }
        }
      } catch {}
      return null;
    };

    const localMeta = parseMetaCookie();
    if (localMeta) {
      setMeta(localMeta);
    }

    // 2. Validate with status endpoint
    fetch('/api/admin/impersonate/status')
      .then((res) => res.json())
      .then((data) => {
        if (data.isImpersonating && data.currentUser) {
          setMeta({
            adminEmail: data.admin?.email || 'admin@theinfluencers.agency',
            targetEmail: data.currentUser.email,
            targetName: data.currentUser.name || data.currentUser.email.split('@')[0],
            targetRole: data.currentUser.role,
          });
        } else if (!data.isImpersonating) {
          setMeta(null);
        }
      })
      .catch(() => {});
  }, []);

  const handleReturnToAdmin = async () => {
    setReverting(true);
    try {
      const res = await fetch('/api/admin/impersonate/revert', {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        window.location.href = data.redirectUrl || '/admin';
      } else {
        alert(data.error || 'Failed to revert session.');
        setReverting(false);
      }
    } catch {
      alert('Network error while reverting impersonation.');
      setReverting(false);
    }
  };

  if (!meta) return null;

  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 99999,
        background: 'linear-gradient(90deg, #EFF6FF 0%, #FFFFFF 55%, #F8FAFC 100%)',
        color: '#0F172A',
        borderBottom: '2px solid #0052FF',
        boxShadow: '0 4px 16px rgba(0, 82, 255, 0.10)',
        padding: '10px clamp(14px, 3vw, 24px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '13px',
        fontWeight: 500,
        flexWrap: 'wrap',
        gap: '12px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: '#EFF6FF',
            border: '1px solid #BFDBFE',
            color: '#0052FF',
            fontWeight: 800,
            fontSize: '11px',
            padding: '4px 10px',
            borderRadius: '9999px',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
          }}
        >
          <ShieldAlert size={14} color="#0052FF" />
          Admin Impersonation Mode
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <UserCheck size={16} color="#0052FF" />
          <span style={{ color: '#475569' }}>
            Viewing dashboard as{' '}
            <strong style={{ color: '#0F172A' }}>{meta.targetName}</strong>{' '}
            (<span style={{ color: '#0052FF', fontWeight: 600 }}>{meta.targetEmail}</span>)
          </span>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '6px',
              backgroundColor: '#F1F5F9',
              border: '1px solid #E2E8F0',
              color: '#334155',
              fontFamily: 'monospace',
            }}
          >
            {meta.targetRole}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <button
          onClick={handleReturnToAdmin}
          disabled={reverting}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            borderRadius: '10px',
            backgroundColor: '#0052FF',
            color: '#FFFFFF',
            fontWeight: 700,
            fontSize: '12.5px',
            border: '1px solid #0052FF',
            cursor: reverting ? 'wait' : 'pointer',
            transition: 'all 0.15s ease',
            boxShadow: '0 4px 12px rgba(0, 82, 255, 0.22)',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#0041CC')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#0052FF')}
        >
          {reverting ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Restoring Admin Session...
            </>
          ) : (
            <>
              <ArrowLeft size={14} />
              Return to Admin Dashboard
            </>
          )}
        </button>
      </div>
    </div>
  );
}
