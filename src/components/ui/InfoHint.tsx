'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

export interface InfoHintProps {
  title?: string;
  description: string;
  size?: number;
  tone?: 'muted' | 'brand' | 'light';
  ariaLabel?: string;
}

/**
 * Compact circular (i) hint trigger with an accessible, viewport-clamped
 * popover card that opens on hover/focus (desktop) or click/tap (mobile).
 */
export function InfoHint({
  title,
  description,
  size = 14,
  tone = 'muted',
  ariaLabel,
}: InfoHintProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: 'top' | 'bottom';
    arrowLeft: number;
  }>({ top: 0, left: 0, placement: 'bottom', arrowLeft: 140 });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipId = useId();

  useEffect(() => {
    setMounted(true);
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const popWidth = Math.min(280, window.innerWidth - 24);
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: 'top' | 'bottom' = spaceBelow < 155 && rect.top > 165 ? 'top' : 'bottom';

    const centerX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      12,
      Math.min(centerX - popWidth / 2, window.innerWidth - popWidth - 12),
    );
    const arrowLeft = Math.max(14, Math.min(centerX - clampedLeft, popWidth - 14));
    const top = placement === 'bottom' ? rect.bottom + 8 : rect.top - 8;

    setCoords({ top, left: clampedLeft, placement, arrowLeft });
  }, []);

  const cancelCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    cancelCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, 140);
  }, [cancelCloseTimer]);

  const handleOpen = useCallback(() => {
    cancelCloseTimer();
    updatePosition();
    setOpen(true);
  }, [cancelCloseTimer, updatePosition]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleDocPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    const handleScrollOrResize = () => updatePosition();

    document.addEventListener('pointerdown', handleDocPointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('pointerdown', handleDocPointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open, updatePosition]);

  const baseColor =
    tone === 'brand'
      ? '#0052FF'
      : tone === 'light'
        ? 'rgba(255, 255, 255, 0.85)'
        : '#64748B';

  const activeColor = tone === 'light' ? '#FFFFFF' : '#0052FF';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel || (title ? `Info about ${title}` : 'Feature details')}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            handleOpen();
          }
        }}
        onMouseEnter={handleOpen}
        onMouseLeave={scheduleClose}
        onFocus={handleOpen}
        onBlur={scheduleClose}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: `${size + 4}px`,
          height: `${size + 4}px`,
          padding: 0,
          margin: 0,
          border: 'none',
          borderRadius: '9999px',
          backgroundColor: 'transparent',
          color: open ? activeColor : baseColor,
          cursor: 'pointer',
          verticalAlign: 'middle',
          flexShrink: 0,
          transition: 'color 0.15s ease, transform 0.15s ease',
        }}
      >
        <Info size={size} strokeWidth={1.9} />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={popoverRef}
            id={tooltipId}
            role="tooltip"
            onMouseEnter={cancelCloseTimer}
            onMouseLeave={scheduleClose}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'none',
              width: 'min(280px, calc(100vw - 24px))',
              backgroundColor: 'rgba(255, 255, 255, 0.98)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              border: '1px solid #E2E8F0',
              borderRadius: '14px',
              boxShadow: '0 14px 36px rgba(15, 23, 42, 0.14)',
              padding: '11px 13px',
              zIndex: 9999,
              textAlign: 'left',
              pointerEvents: 'auto',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <Info
                size={15}
                strokeWidth={2}
                color="#0052FF"
                style={{ flexShrink: 0, marginTop: '2px' }}
              />
              <div style={{ minWidth: 0 }}>
                {title && (
                  <div
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#0F172A',
                      lineHeight: 1.3,
                      marginBottom: '3px',
                    }}
                  >
                    {title}
                  </div>
                )}
                <div
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 500,
                    color: '#475569',
                    lineHeight: 1.48,
                  }}
                >
                  {description}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
