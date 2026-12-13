'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  Heart,
  MessageCircle,
  RefreshCw,
  Share2,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  NormalizedContentItem,
  NormalizedSocialAnalytics,
  SupportedSocialProvider,
  SyncAllResult,
} from '@/lib/social/types';
import { Skeleton, SocialAccountsSkeleton } from '@/components/ui/Skeleton';
import { InfoHint } from '@/components/ui/InfoHint';

export interface ConnectedAccountsProps {
  onStatusChange?: (platformLabel: string, connected: boolean) => void;
}

type PlatformKey = SupportedSocialProvider;

interface ExternalAccountLike {
  id: string;
  provider: string;
  emailAddress?: string | null;
  username?: string | null;
  approvedScopes?: string;
  verification?: {
    status?: string | null;
    externalVerificationRedirectURL?: URL | null;
  } | null;
  reauthorize: (params: {
    additionalScopes?: string[];
    redirectUrl?: string;
  }) => Promise<ExternalAccountLike>;
  destroy?: () => Promise<void>;
}

const PLATFORM_CARDS: Array<{
  key: PlatformKey;
  title: string;
  subtitle: string;
  bioLocationHint: string;
  inputPlaceholder: string;
  legacyToastKey: string;
  accentBg: string;
  accentColor: string;
  comingSoon?: boolean;
}> = [
  {
    key: 'instagram',
    title: 'Instagram',
    subtitle: 'Instant Bio Code verification (no Meta app review needed)',
    bioLocationHint: 'Paste this code anywhere in your Instagram bio (Settings → Edit Profile → Bio).',
    inputPlaceholder: '@username or https://instagram.com/username',
    legacyToastKey: 'Instagram',
    accentBg: '#FDF2F8',
    accentColor: '#DB2777',
  },
  {
    key: 'facebook',
    title: 'Facebook Pages',
    subtitle: 'Instant Bio Code verification on your public Facebook Page',
    bioLocationHint: 'Paste this code into your public Facebook Page Intro / Bio.',
    inputPlaceholder: 'Page handle or https://facebook.com/yourpage',
    legacyToastKey: 'Facebook',
    accentBg: '#EFF6FF',
    accentColor: '#0052FF',
  },
  {
    key: 'youtube',
    title: 'YouTube',
    subtitle: 'Instant Bio Code verification via your YouTube Channel Description',
    bioLocationHint: 'Paste this code anywhere in YouTube Studio → Customization → Description.',
    inputPlaceholder: '@channel or https://youtube.com/@channel',
    legacyToastKey: 'YouTube',
    accentBg: '#FEF2F2',
    accentColor: '#DC2626',
  },
  {
    key: 'x',
    title: 'X (Twitter)',
    subtitle: 'Instant Bio Code verification via your public X profile bio',
    bioLocationHint: 'Paste this code anywhere in your X Edit Profile → Bio.',
    inputPlaceholder: '@username or https://x.com/username',
    legacyToastKey: 'X (Twitter)',
    accentBg: '#F1F5F9',
    accentColor: '#0F172A',
  },
];

function formatCompactNumber(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return String(Math.round(val));
}

function buildSmoothSvgPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i === 0 ? i : i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function AudienceBarMiniChart({
  connected,
  heights,
}: {
  connected: boolean;
  heights: number[];
}) {
  if (heights.length < 2) {
    return null;
  }
  const maxVal = Math.max(...heights, 1);
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${heights.length}, 1fr)`,
        alignItems: 'end',
        gap: '8px',
        height: '58px',
        marginTop: '14px',
      }}
      aria-hidden="true"
    >
      {heights.map((h, idx) => {
        const isPrimary = idx === heights.length - 1;
        const pct = Math.max(16, Math.round((h / maxVal) * 100));
        return (
          <div
            key={idx}
            style={{
              height: `${pct}%`,
              borderRadius: '8px',
              backgroundColor: isPrimary
                ? connected
                  ? '#0052FF'
                  : '#93C5FD'
                : '#E2E8F0',
              transition: 'height 0.3s ease',
            }}
          />
        );
      })}
    </div>
  );
}

function EngagementGaugeArc({
  rate,
  connected,
}: {
  rate: number;
  connected: boolean;
}) {
  const fillPct = connected ? Math.max(10, Math.min(100, (rate / 8) * 100)) : 28;
  return (
    <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'center' }} aria-hidden="true">
      <svg width="116" height="62" viewBox="0 0 120 68" style={{ overflow: 'visible' }}>
        <path
          d="M 14 58 A 46 46 0 0 1 106 58"
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="13"
          strokeLinecap="round"
          pathLength={100}
        />
        <path
          d="M 14 58 A 46 46 0 0 1 106 58"
          fill="none"
          stroke={connected ? '#0052FF' : '#93C5FD'}
          strokeWidth="13"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${fillPct.toFixed(1)} 100`}
        />
      </svg>
    </div>
  );
}

function MomentumAreaSparkline({
  values,
  gradientId,
  badgeText,
  muted = false,
}: {
  values: number[];
  gradientId: string;
  badgeText?: string;
  muted?: boolean;
}) {
  if (values.length < 2) {
    return null;
  }
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(maxVal - minVal, 1);

  const width = 176;
  const height = 64;
  const padX = 8;
  const padTop = 18;
  const padBottom = 8;

  const pts = values.map((v, idx) => ({
    x: padX + (idx / (values.length - 1)) * (width - padX * 2),
    y: padTop + (1 - (v - minVal) / span) * (height - padTop - padBottom),
  }));

  const linePath = buildSmoothSvgPath(pts);
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)},${height} L ${pts[0].x.toFixed(1)},${height} Z`;

  let peakIdx = pts.length - 1;
  pts.forEach((p, idx) => {
    if (p.y < pts[peakIdx].y) peakIdx = idx;
  });
  const peak = pts[peakIdx];
  const strokeColor = muted ? '#93C5FD' : '#0052FF';

  return (
    <svg width="176" height="64" viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible', flexShrink: 0 }}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity={muted ? '0.18' : '0.26'} />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx={peak.x} cy={peak.y} r="3.5" fill={strokeColor} stroke="#FFFFFF" strokeWidth="1.5" />
      {badgeText && (
        <g transform={`translate(${Math.max(26, Math.min(width - 28, peak.x))}, ${Math.max(10, peak.y - 12)})`}>
          <rect x="-24" y="-9" width="48" height="17" rx="8.5" fill="#0F172A" />
          <text
            x="0"
            y="2.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9"
            fontWeight="700"
            fontFamily="inherit"
          >
            {badgeText}
          </text>
        </g>
      )}
    </svg>
  );
}

interface HeroChartPoint {
  date: string;
  reach: number;
  previewY?: number;
}

function evaluateSplineAtRatio(
  pts: Array<{ x: number; y: number }>,
  ratio: number
): { x: number; y: number; nearestIndex: number } {
  if (pts.length === 0) return { x: 0, y: 0, nearestIndex: 0 };
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y, nearestIndex: 0 };

  const clamped = Math.max(0, Math.min(1, ratio));
  const scaled = clamped * (pts.length - 1);
  const seg = Math.min(pts.length - 2, Math.floor(scaled));
  const t = scaled - seg;

  const p0 = pts[seg === 0 ? seg : seg - 1];
  const p1 = pts[seg];
  const p2 = pts[seg + 1];
  const p3 = pts[seg + 2 < pts.length ? seg + 2 : seg + 1];

  const cp1x = p1.x + (p2.x - p0.x) / 6;
  const cp1y = p1.y + (p2.y - p0.y) / 6;
  const cp2x = p2.x - (p3.x - p1.x) / 6;
  const cp2y = p2.y - (p3.y - p1.y) / 6;

  const u = 1 - t;
  const x =
    u * u * u * p1.x +
    3 * u * u * t * cp1x +
    3 * u * t * t * cp2x +
    t * t * t * p2.x;
  const y =
    u * u * u * p1.y +
    3 * u * u * t * cp1y +
    3 * u * t * t * cp2y +
    t * t * t * p2.y;

  return { x, y, nearestIndex: Math.round(scaled) };
}

function RealInsightsWaveGraph({
  series,
  hasConnectedAccount,
  fallbackValueLabel,
  onScrubChange,
}: {
  series: HeroChartPoint[];
  hasConnectedAccount: boolean;
  fallbackValueLabel: string;
  onScrubChange: (point: { date: string; reach: number } | null) => void;
}) {
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const width = 440;
  const height = 142;
  const padLeft = 10;
  const padRight = 24;
  const padTop = 38;
  const padBottom = 18;
  const innerWidth = width - padLeft - padRight;

  const pts = useMemo(() => {
    if (series.length < 2) return [];
    const usesPreview = series.every((pt) => typeof pt.previewY === 'number');
    if (usesPreview) {
      return series.map((pt, idx) => ({
        x: padLeft + (idx / (series.length - 1)) * innerWidth,
        y: pt.previewY ?? height * 0.6,
      }));
    }
    const vals = series.map((pt) => Math.max(0, pt.reach));
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const span = Math.max(maxVal - minVal, 1);
    return vals.map((v, idx) => ({
      x: padLeft + (idx / (series.length - 1)) * innerWidth,
      y: padTop + (1 - (v - minVal) / span) * (height - padTop - padBottom),
    }));
  }, [series, innerWidth]);

  // Default to the rightmost chronological point (today / latest synced date)
  const activeRatio = scrubRatio ?? 1;
  const evaluated = evaluateSplineAtRatio(pts, activeRatio);
  const activePointData = series[evaluated.nearestIndex];

  const handlePointerScrub = (clientX: number, rect: DOMRect) => {
    if (rect.width <= 0 || series.length < 2) return;
    const leftOffsetPx = (padLeft / width) * rect.width;
    const activeTrackWidthPx = (innerWidth / width) * rect.width;
    const raw = (clientX - rect.left - leftOffsetPx) / Math.max(activeTrackWidthPx, 1);
    const ratio = Math.max(0, Math.min(1, raw));
    setScrubRatio(ratio);
    const { nearestIndex } = evaluateSplineAtRatio(pts, ratio);
    const target = series[nearestIndex];
    if (target) {
      onScrubChange({ date: target.date, reach: target.reach });
    }
  };

  if (pts.length < 2) {
    return null;
  }

  const linePath = buildSmoothSvgPath(pts);
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)},${height} L ${pts[0].x.toFixed(1)},${height} Z`;

  const pillLabel =
    hasConnectedAccount && activePointData
      ? activePointData.reach > 0 || !fallbackValueLabel
        ? formatCompactNumber(activePointData.reach)
        : fallbackValueLabel
      : 'Link to sync';

  const dotLeftPct = (evaluated.x / width) * 100;
  const dotTopPct = (evaluated.y / height) * 100;

  return (
    <div
      style={{
        position: 'relative',
        marginTop: '8px',
        height: 'clamp(145px, 20vw, 225px)',
        width: '100%',
        lineHeight: 0,
        touchAction: 'none',
        cursor: isDragging ? 'grabbing' : 'ew-resize',
        userSelect: 'none',
      }}
      onPointerDown={(e) => {
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Pointer capture optional
        }
        handlePointerScrub(e.clientX, e.currentTarget.getBoundingClientRect());
      }}
      onPointerMove={(e) => {
        if (isDragging || e.pointerType === 'mouse') {
          handlePointerScrub(e.clientX, e.currentTarget.getBoundingClientRect());
        }
      }}
      onPointerUp={(e) => {
        setIsDragging(false);
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Pointer capture optional
        }
      }}
      onPointerLeave={() => {
        if (!isDragging) {
          setScrubRatio(null);
          onScrubChange(null);
        }
      }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        style={{ width: '100%', height: '100%', overflow: 'visible', display: 'block' }}
      >
        <defs>
          <linearGradient id="tiaRealWaveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.44" />
            <stop offset="68%" stopColor="#93C5FD" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="tiaRealWaveEdgeStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.15" />
            <stop offset="8%" stopColor="#0052FF" stopOpacity="1" />
            <stop offset="92%" stopColor="#0052FF" stopOpacity="1" />
            <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        <path d={areaPath} fill="url(#tiaRealWaveFill)" />
        <path
          d={linePath}
          fill="none"
          stroke="#60A5FA"
          strokeWidth="7"
          strokeOpacity="0.22"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={linePath}
          fill="none"
          stroke="url(#tiaRealWaveEdgeStroke)"
          strokeWidth="2.8"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Soft vertical guide line while sliding */}
      {scrubRatio !== null && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: `${dotLeftPct}%`,
            top: `${dotTopPct}%`,
            bottom: 0,
            width: '1.5px',
            borderLeft: '1.5px dashed rgba(0, 82, 255, 0.25)',
            transform: 'translateX(-50%)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Glowing Circular Cobalt Node */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: `${dotLeftPct}%`,
          top: `${dotTopPct}%`,
          transform: 'translate(-50%, -50%)',
          width: '24px',
          height: '24px',
          borderRadius: '50%',
          backgroundColor: 'rgba(0, 82, 255, 0.18)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            width: '11px',
            height: '11px',
            borderRadius: '50%',
            backgroundColor: '#0052FF',
          }}
        />
      </div>

      {/* Crisp Unstretched White Value Pill */}
      <div
        style={{
          position: 'absolute',
          left: `clamp(52px, ${dotLeftPct}%, calc(100% - 52px))`,
          top: `${dotTopPct}%`,
          transform: 'translate(-50%, calc(-100% - 14px))',
          backgroundColor: '#FFFFFF',
          color: '#0F172A',
          padding: '5px 12px',
          borderRadius: '9999px',
          fontSize: '12px',
          fontWeight: 700,
          lineHeight: 1.2,
          whiteSpace: 'nowrap',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.1)',
          border: '1px solid rgba(226, 232, 240, 0.85)',
          pointerEvents: 'none',
        }}
      >
        {pillLabel}
      </div>
    </div>
  );
}

function PerformanceCorrelationChart({
  items,
  viewsLabel,
}: {
  items: NormalizedContentItem[];
  viewsLabel: string;
}) {
  const chronological = useMemo(() => [...items].slice(0, 7).reverse(), [items]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  if (chronological.length < 2) {
    return null;
  }

  const primaryVals = chronological.map((item) =>
    Math.max(0, item.views > 0 ? item.views : item.likes + item.comments + item.shares)
  );
  const secondaryVals = chronological.map((item) => Math.max(0, item.engagementRate || 0));

  const maxPrimary = Math.max(...primaryVals, 1);
  const maxSecondary = Math.max(...secondaryVals, 1);

  const width = 420;
  const height = 148;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 26;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const primaryPts = primaryVals.map((v, i) => ({
    x: padLeft + (i / (chronological.length - 1)) * innerW,
    y: padTop + (1 - v / maxPrimary) * innerH,
  }));
  const secondaryPts = secondaryVals.map((v, i) => ({
    x: padLeft + (i / (chronological.length - 1)) * innerW,
    y: padTop + (1 - v / maxSecondary) * innerH,
  }));

  let defaultIdx = 0;
  primaryVals.forEach((v, idx) => {
    if (v >= primaryVals[defaultIdx]) defaultIdx = idx;
  });
  const activeIdx = selectedIndex !== null && chronological[selectedIndex] ? selectedIndex : defaultIdx;
  const activePt = primaryPts[activeIdx];
  const activeItem = chronological[activeIdx];
  const activeStatText =
    activeItem.views > 0
      ? `${formatCompactNumber(activeItem.views)} · ${activeItem.engagementRate.toFixed(1)}%`
      : `${formatCompactNumber(activeItem.likes + activeItem.comments)} · ${activeItem.engagementRate.toFixed(1)}%`;

  const primaryLine = buildSmoothSvgPath(primaryPts);
  const primaryArea = `${primaryLine} L ${primaryPts[primaryPts.length - 1].x.toFixed(1)},${height - padBottom} L ${primaryPts[0].x.toFixed(1)},${height - padBottom} Z`;
  const secondaryLine = buildSmoothSvgPath(secondaryPts);

  return (
    <div
      style={{
        backgroundColor: '#F8FAFC',
        borderRadius: '18px',
        padding: '16px 18px',
        border: '1px solid #F1F5F9',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.01em' }}>
          Performance Correlation
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11px', fontWeight: 600, color: '#64748B' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '7px', height: '7px', borderRadius: '999px', backgroundColor: '#0052FF' }} />
            <span>{viewsLabel}</span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '7px', height: '7px', borderRadius: '999px', backgroundColor: '#94A3B8' }} />
            <span>Engagement %</span>
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
        <defs>
          <linearGradient id="tiaCorrGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0052FF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0052FF" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((step) => {
          const y = padTop + step * innerH;
          const labelVal = Math.round((1 - step) * maxPrimary);
          return (
            <g key={step}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" strokeWidth="1" />
              <text x={padLeft - 6} y={y + 3} textAnchor="end" fill="#94A3B8" fontSize="9.5" fontWeight="600">
                {formatCompactNumber(labelVal)}
              </text>
            </g>
          );
        })}

        <path d={secondaryLine} fill="none" stroke="#CBD5E1" strokeWidth="1.7" strokeLinecap="round" />
        <path d={primaryArea} fill="url(#tiaCorrGrad)" />
        <path d={primaryLine} fill="none" stroke="#0052FF" strokeWidth="2.5" strokeLinecap="round" />

        {primaryPts.map((pt, idx) => (
          <g
            key={chronological[idx].id}
            style={{ cursor: 'pointer' }}
            onClick={() => setSelectedIndex(idx)}
            onMouseEnter={() => setSelectedIndex(idx)}
          >
            <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
            <circle
              cx={pt.x}
              cy={pt.y}
              r={idx === activeIdx ? '4.5' : '2.8'}
              fill={idx === activeIdx ? '#0052FF' : '#93C5FD'}
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <text
              x={pt.x}
              y={height - 6}
              textAnchor="middle"
              fill={idx === activeIdx ? '#0F172A' : '#94A3B8'}
              fontSize="9.5"
              fontWeight={idx === activeIdx ? '700' : '600'}
            >
              {new Date(chronological[idx].publishedAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
              })}
            </text>
          </g>
        ))}

        <g transform={`translate(${Math.max(padLeft + 44, Math.min(width - 52, activePt.x))}, ${Math.max(12, activePt.y - 16)})`}>
          <rect x="-42" y="-10" width="84" height="19" rx="9.5" fill="#0F172A" />
          <text
            x="0"
            y="2.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="700"
          >
            {activeStatText}
          </text>
        </g>
      </svg>
    </div>
  );
}

function ContentMixDonutChart({
  rows,
  total,
}: {
  rows: Array<{ label: string; count: number }>;
  total: number;
}) {
  const palette = ['#0052FF', '#3B82F6', '#93C5FD', '#CBD5E1'];
  let cumulative = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
      <svg width="78" height="78" viewBox="0 0 42 42" style={{ flexShrink: 0, transform: 'rotate(-90deg)' }}>
        <circle cx="21" cy="21" r="15.9155" fill="transparent" stroke="#F1F5F9" strokeWidth="6.5" />
        {rows.map((row, idx) => {
          const pct = total > 0 ? (row.count / total) * 100 : 0;
          const offset = cumulative;
          cumulative += pct;
          return (
            <circle
              key={row.label}
              cx="21"
              cy="21"
              r="15.9155"
              fill="transparent"
              stroke={palette[idx % palette.length]}
              strokeWidth="6.5"
              strokeDasharray={`${pct.toFixed(2)} ${(100 - pct).toFixed(2)}`}
              strokeDashoffset={`-${offset.toFixed(2)}`}
            />
          );
        })}
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: 1, minWidth: '120px' }}>
        {rows.map((row, idx) => {
          const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
          return (
            <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#475569' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '999px', backgroundColor: palette[idx % palette.length] }} />
                <span>{row.label}</span>
              </span>
              <span style={{ fontWeight: 800, color: '#0F172A' }}>{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface BioVerifyPanelProps {
  card: (typeof PLATFORM_CARDS)[number];
  code?: string;
  inputValue: string;
  copied: boolean;
  verifying: boolean;
  cooldownSeconds?: number;
  submittingReview?: boolean;
  canSubmitManualReview?: boolean;
  error?: string;
  onInputChange: (value: string) => void;
  onCopyCode: () => void;
  onVerify: () => void;
  onSubmitManualReview?: () => void;
  onCancel?: () => void;
}

function BioVerifyPanel({
  card,
  code,
  inputValue,
  copied,
  verifying,
  cooldownSeconds = 0,
  submittingReview,
  canSubmitManualReview,
  error,
  onInputChange,
  onCopyCode,
  onVerify,
  onSubmitManualReview,
  onCancel,
}: BioVerifyPanelProps) {
  const isCoolingDown = cooldownSeconds > 0;
  const formatCooldown = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return mins > 0 ? `${mins}:${String(rem).padStart(2, '0')}` : `${secs}s`;
  };
  return (
    <div
      style={{
        marginTop: '6px',
        padding: '14px',
        borderRadius: '16px',
        backgroundColor: '#F8FAFC',
        border: '1px solid #E2E8F0',
        display: 'flex',
        flexDirection: 'column',
        gap: '11px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#0F172A' }}>
          <ShieldCheck size={14} color="#0052FF" />
          <span>Step 1 · Copy your unique Bio Code</span>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '11.5px',
              fontWeight: 600,
              color: '#64748B',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            Close
          </button>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <code
          style={{
            padding: '7px 12px',
            borderRadius: '10px',
            backgroundColor: '#EFF6FF',
            border: '1px dashed #93C5FD',
            color: '#0052FF',
            fontSize: '14px',
            fontWeight: 800,
            letterSpacing: '0.08em',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          }}
        >
          {code || 'Generating...'}
        </code>

        <button
          type="button"
          onClick={onCopyCode}
          disabled={!code}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '7px 12px',
            borderRadius: '9999px',
            backgroundColor: copied ? '#DCFCE7' : '#FFFFFF',
            color: copied ? '#15803D' : '#0F172A',
            border: `1px solid ${copied ? '#86EFAC' : '#CBD5E1'}`,
            fontSize: '12px',
            fontWeight: 700,
            cursor: code ? 'pointer' : 'not-allowed',
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Copied!' : 'Copy code'}</span>
        </button>
      </div>

      <div style={{ fontSize: '11.5px', color: '#475569', lineHeight: 1.45 }}>
        {card.bioLocationHint} You can remove the code right after verification succeeds.
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A' }}>
          Step 2 · Enter your {card.title} handle or public URL
        </label>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !verifying && !isCoolingDown && !submittingReview) {
                e.preventDefault();
                onVerify();
              }
            }}
            placeholder={card.inputPlaceholder}
            style={{
              flex: '1 1 200px',
              minWidth: 0,
              padding: '9px 12px',
              borderRadius: '12px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              fontSize: '13px',
              color: '#0F172A',
              outline: 'none',
            }}
          />
          <button
            type="button"
            onClick={onVerify}
            disabled={verifying || isCoolingDown || submittingReview || !inputValue.trim()}
            style={{
              padding: '9px 18px',
              backgroundColor: isCoolingDown ? '#CBD5E1' : '#0052FF',
              color: isCoolingDown ? '#475569' : '#FFFFFF',
              border: 'none',
              borderRadius: '9999px',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor:
                verifying || isCoolingDown || submittingReview || !inputValue.trim()
                  ? 'not-allowed'
                  : 'pointer',
              opacity: verifying || submittingReview || !inputValue.trim() ? 0.7 : 1,
              boxShadow: isCoolingDown ? 'none' : '0 4px 12px rgba(0, 82, 255, 0.2)',
            }}
          >
            {verifying
              ? 'Verifying Profile...'
              : isCoolingDown
                ? `Try again in ${formatCooldown(cooldownSeconds)}`
                : 'Verify Bio Code'}
          </button>
        </div>
      </div>

      {error && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '10px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#DC2626',
            fontSize: '12px',
            fontWeight: 600,
            lineHeight: 1.4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
            <AlertCircle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{error}</span>
          </div>
          {isCoolingDown && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '5px 10px', borderRadius: '8px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', color: '#B45309', fontSize: '11.5px', fontWeight: 700, alignSelf: 'flex-start' }}>
              <span>Please wait — you can retry verification in {formatCooldown(cooldownSeconds)}</span>
            </div>
          )}
          {canSubmitManualReview && onSubmitManualReview && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #FECACA' }}>
              <span style={{ fontSize: '11.5px', color: '#7F1D1D', fontWeight: 500 }}>
                Need instant fallback? Submit your handle &amp; Bio Code to our admin team:
              </span>
              <button
                type="button"
                onClick={onSubmitManualReview}
                disabled={Boolean(submittingReview || !inputValue.trim())}
                style={{
                  padding: '6px 14px',
                  borderRadius: '9999px',
                  backgroundColor: '#0F172A',
                  color: '#FFFFFF',
                  border: 'none',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: submittingReview ? 'not-allowed' : 'pointer',
                }}
              >
                {submittingReview ? 'Submitting...' : 'Submit for Manual Bio Check'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function renderPlatformIcon(platform: PlatformKey) {
  if (platform === 'youtube') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    );
  }
  if (platform === 'instagram') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  if (platform === 'facebook') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M22.675 0h-21.35C.597 0 0 .597 0 1.326v21.348C0 23.403.597 24 1.326 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.597 1.323-1.326V1.326C24 .597 23.405 0 22.675 0z" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function ConnectedAccounts({ onStatusChange }: ConnectedAccountsProps) {
  const { user, isLoaded, isSignedIn } = useUser();

  const [snapshots, setSnapshots] = useState<
    Partial<Record<PlatformKey, NormalizedSocialAnalytics>>
  >({});
  const [linkedProviders, setLinkedProviders] = useState<PlatformKey[]>([]);
  const [bioCodes, setBioCodes] = useState<Partial<Record<PlatformKey, string>>>({});
  const [bioInputs, setBioInputs] = useState<Partial<Record<PlatformKey, string>>>({});
  const [expandedVerifyPlatform, setExpandedVerifyPlatform] = useState<PlatformKey | null>(null);
  const [copiedCodePlatform, setCopiedCodePlatform] = useState<PlatformKey | null>(null);
  const [cardErrors, setCardErrors] = useState<Partial<Record<PlatformKey, string>>>({});
  const [fallbackEligiblePlatforms, setFallbackEligiblePlatforms] = useState<
    Partial<Record<PlatformKey, boolean>>
  >({});
  const [submittingReviewPlatform, setSubmittingReviewPlatform] = useState<PlatformKey | null>(
    null
  );
  const [cooldownUntilByPlatform, setCooldownUntilByPlatform] = useState<
    Partial<Record<PlatformKey, number>>
  >(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem('tia_bio_cooldowns_v1');
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Partial<Record<PlatformKey, number>>;
      const now = Date.now();
      const active: Partial<Record<PlatformKey, number>> = {};
      for (const [k, ts] of Object.entries(parsed)) {
        if (typeof ts === 'number' && ts > now) {
          active[k as PlatformKey] = ts;
        }
      }
      return active;
    } catch {
      return {};
    }
  });
  const [cooldownNow, setCooldownNow] = useState<number>(() => Date.now());
  const [syncingPlatform, setSyncingPlatform] = useState<PlatformKey | 'all' | null>(null);
  const [connectingPlatform, setConnectingPlatform] = useState<PlatformKey | null>(null);
  const [selectedInsightsPlatform, setSelectedInsightsPlatform] = useState<PlatformKey | null>(null);
  const [scrubbedHeroPoint, setScrubbedHeroPoint] = useState<{
    date: string;
    reach: number;
  } | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);
  const autoSyncTriggeredRef = useRef(false);
  const snapshotsRef = useRef(snapshots);
  snapshotsRef.current = snapshots;
  const linkedProvidersRef = useRef(linkedProviders);
  linkedProvidersRef.current = linkedProviders;
  const syncingPlatformRef = useRef(syncingPlatform);
  syncingPlatformRef.current = syncingPlatform;

  // Tick active retry cooldown timers every second cleanly
  const hasActiveCooldown = Object.values(cooldownUntilByPlatform).some(
    (ts) => typeof ts === 'number' && ts > cooldownNow
  );
  useEffect(() => {
    if (!hasActiveCooldown) return;
    const id = window.setInterval(() => {
      setCooldownNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasActiveCooldown]);

  const getCooldownSeconds = useCallback(
    (platform: PlatformKey): number => {
      const until = cooldownUntilByPlatform[platform];
      if (!until || until <= cooldownNow) return 0;
      return Math.ceil((until - cooldownNow) / 1000);
    },
    [cooldownUntilByPlatform, cooldownNow]
  );

  const startPlatformCooldown = useCallback((platform: PlatformKey, seconds: number) => {
    if (seconds <= 0) return;
    const now = Date.now();
    const until = now + seconds * 1000;
    setCooldownNow(now);
    setCooldownUntilByPlatform((prev) => {
      const next = { ...prev, [platform]: until };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('tia_bio_cooldowns_v1', JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
      }
      return next;
    });
  }, []);

  // Surface Meta / Instagram direct OAuth callback feedback and clean URL query params
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const metaConnected = params.get('meta_connected');
    const metaError = params.get('meta_error');
    const igConnected = params.get('ig_connected');
    const igError = params.get('ig_error');

    if (metaConnected || metaError || igConnected || igError) {
      if (igError) {
        setBannerMessage({
          type: 'error',
          text: `Instagram connection failed: ${igError}`,
        });
      } else if (metaError) {
        setBannerMessage({
          type: 'error',
          text: `Meta connection failed: ${metaError}`,
        });
      } else if (igConnected) {
        setBannerMessage({
          type: 'success',
          text: 'Instagram Business / Creator connected! Live analytics have been synced.',
        });
        onStatusChange?.('Instagram', true);
      } else if (metaConnected) {
        setBannerMessage({
          type: 'success',
          text: 'Facebook Pages connected! Live analytics have been synced.',
        });
        onStatusChange?.('Facebook', true);
      }
      params.delete('meta_connected');
      params.delete('meta_error');
      params.delete('ig_connected');
      params.delete('ig_error');
      const nextQuery = params.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [onStatusChange]);

  const runSyncAll = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    setSyncingPlatform('all');
    if (!silent) {
      setBannerMessage(null);
    }

    try {
      const res = await fetch('/api/social/sync-all', {
        method: 'POST',
        cache: 'no-store',
      });
      const data = (await res.json()) as SyncAllResult & { errorMessage?: string };

      if (data.results) {
        setSnapshots((prev) => ({ ...prev, ...data.results }));
      }
      if (Array.isArray(data.linkedProviders)) {
        setLinkedProviders(data.linkedProviders);
      }

      if (data.errorMessage) {
        setBannerMessage({ type: 'error', text: data.errorMessage });
      } else if (data.errors && data.errors.length > 0) {
        setBannerMessage({
          type: 'info',
          text: `Sync finished with ${data.errors.length} notice(s): ${data.errors
            .map((e) => `${e.platform}: ${e.message}`)
            .join(' | ')}`,
        });
      } else if (!silent) {
        if ((data.linkedProviders ?? []).length === 0) {
          setBannerMessage({
            type: 'info',
            text: 'No channels verified yet. Add your unique TIA Bio Code to any channel bio below to connect.',
          });
        } else {
          setBannerMessage({
            type: 'success',
            text: `Synced public metrics for ${data.linkedProviders.join(', ')}.`,
          });
        }
      }
    } catch (err) {
      if (!silent) {
        setBannerMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Failed to sync connected accounts.',
        });
      }
    } finally {
      setSyncingPlatform(null);
    }
  }, []);

  // Hydrate previously persisted analytics snapshots on mount, then auto-sync fresh metrics in background
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;

    async function loadStoredAndAutoSync() {
      try {
        const [res, bioRes] = await Promise.all([
          fetch('/api/social/sync-all', { cache: 'no-store' }),
          fetch('/api/social/bio', { cache: 'no-store' }),
        ]);
        if (bioRes.ok && !cancelled) {
          const bioData = (await bioRes.json()) as {
            codes?: Partial<Record<PlatformKey, string>>;
          };
          if (bioData?.codes) {
            setBioCodes(bioData.codes);
          }
        }
        if (!res.ok) return;
        const data = (await res.json()) as SyncAllResult;
        if (cancelled) return;

        if (data?.results) {
          setSnapshots(data.results);
        }
        const providers = Array.isArray(data?.linkedProviders) ? data.linkedProviders : [];
        if (Array.isArray(data?.linkedProviders)) {
          setLinkedProviders(providers);
        }

        const activeProviders = providers.filter(
          (p) => !PLATFORM_CARDS.find((card) => card.key === p)?.comingSoon
        );

        if (activeProviders.length > 0 && !autoSyncTriggeredRef.current) {
          const now = Date.now();
          const hasStaleOrMissing = activeProviders.some((p) => {
            const snap = data.results?.[p];
            if (!snap?.syncedAt) return true;
            return now - new Date(snap.syncedAt).getTime() > 60 * 1000;
          });
          if (hasStaleOrMissing) {
            autoSyncTriggeredRef.current = true;
            void runSyncAll({ silent: true });
          } else {
            autoSyncTriggeredRef.current = true;
          }
        }
      } catch {
        // Non-blocking initial load
      }
    }

    loadStoredAndAutoSync();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, runSyncAll]);

  // Periodically auto-sync while active channels are connected and the tab is visible
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    const maybeAutoSync = () => {
      if (syncingPlatformRef.current !== null) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const active = linkedProvidersRef.current.filter(
        (p) => !PLATFORM_CARDS.find((card) => card.key === p)?.comingSoon
      );
      if (active.length === 0) return;

      const now = Date.now();
      const needsRefresh = active.some((p) => {
        const snap = snapshotsRef.current[p];
        if (!snap?.syncedAt) return true;
        return now - new Date(snap.syncedAt).getTime() > 2 * 60 * 1000;
      });
      if (needsRefresh) {
        void runSyncAll({ silent: true });
      }
    };

    const intervalId = window.setInterval(maybeAutoSync, 120 * 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        maybeAutoSync();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isLoaded, isSignedIn, runSyncAll]);

  const ensureBioCodesLoaded = useCallback(async () => {
    if (Object.keys(bioCodes).length > 0) return;
    try {
      const res = await fetch('/api/social/bio', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        codes?: Partial<Record<PlatformKey, string>>;
      };
      if (data?.codes) {
        setBioCodes(data.codes);
      }
    } catch {
      // ignore
    }
  }, [bioCodes]);

  const handleConnect = (platform: PlatformKey) => {
    if (!user) {
      setBannerMessage({
        type: 'error',
        text: 'Please sign in before linking social accounts.',
      });
      return;
    }
    setCardErrors((prev) => {
      const next = { ...prev };
      delete next[platform];
      return next;
    });
    setExpandedVerifyPlatform((prev) => (prev === platform ? null : platform));
    void ensureBioCodesLoaded();
  };

  const handleCopyBioCode = async (platform: PlatformKey) => {
    const code = bioCodes[platform];
    if (!code || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodePlatform(platform);
      window.setTimeout(() => {
        setCopiedCodePlatform((curr) => (curr === platform ? null : curr));
      }, 2200);
    } catch {
      // Clipboard blocked in non-HTTPS or denied context
    }
  };

  const handleVerifyBioCode = async (platform: PlatformKey) => {
    if (!user) {
      setBannerMessage({
        type: 'error',
        text: 'Please sign in before verifying social accounts.',
      });
      return;
    }

    const remaining = getCooldownSeconds(platform);
    if (remaining > 0) {
      setCardErrors((prev) => ({
        ...prev,
        [platform]:
          prev[platform] ||
          `Please wait ${remaining}s before retrying Bio Code verification.`,
      }));
      return;
    }

    const handleOrUrl = (bioInputs[platform] || '').trim();
    if (!handleOrUrl) {
      setCardErrors((prev) => ({
        ...prev,
        [platform]: 'Enter your channel @handle or full public profile URL first.',
      }));
      return;
    }

    setConnectingPlatform(platform);
    setBannerMessage(null);
    setCardErrors((prev) => {
      const next = { ...prev };
      delete next[platform];
      return next;
    });
    setFallbackEligiblePlatforms((prev) => ({ ...prev, [platform]: false }));

    try {
      const res = await fetch('/api/social/bio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, handleOrUrl }),
      });
      const data = (await res.json()) as {
        verified?: boolean;
        canFallbackToReview?: boolean;
        retryAfterSeconds?: number;
        errorCode?: string;
        expectedCode?: string;
        snapshot?: NormalizedSocialAnalytics;
        errorMessage?: string;
      };

      if (data.expectedCode) {
        setBioCodes((prev) => ({ ...prev, [platform]: data.expectedCode }));
      }

      if (!res.ok || !data.verified || !data.snapshot) {
        const msg =
          data.errorMessage ||
          'Could not confirm the Bio Code on that public profile. Please try again after some time.';
        setCardErrors((prev) => ({ ...prev, [platform]: msg }));
        if (data.canFallbackToReview) {
          setFallbackEligiblePlatforms((prev) => ({ ...prev, [platform]: true }));
        }
        const retrySecs =
          typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0
            ? data.retryAfterSeconds
            : data.errorCode === 'CODE_NOT_FOUND' || data.errorCode === 'RATE_LIMITED'
              ? 60
              : 0;
        if (retrySecs > 0) {
          startPlatformCooldown(platform, retrySecs);
        }
        setBannerMessage({ type: 'error', text: msg });
        return;
      }

      const verifiedSnap = data.snapshot;
      setSnapshots((prev) => ({ ...prev, [platform]: verifiedSnap }));
      setLinkedProviders((prev) =>
        prev.includes(platform) ? prev : [...prev, platform]
      );
      setExpandedVerifyPlatform(null);

      const card = PLATFORM_CARDS.find((c) => c.key === platform);
      if (card) {
        onStatusChange?.(card.legacyToastKey, true);
      }

      setBannerMessage({
        type: 'success',
        text: `${card?.title || platform} verified via Bio Code (${verifiedSnap.handle})! You can remove the code from your bio whenever you like.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Network error while verifying Bio Code.';
      setCardErrors((prev) => ({ ...prev, [platform]: msg }));
      setBannerMessage({ type: 'error', text: msg });
    } finally {
      setConnectingPlatform(null);
    }
  };

  const handleSubmitManualReview = async (platform: PlatformKey) => {
    if (!user) return;
    const handleOrUrl = (
      bioInputs[platform] ||
      snapshots[platform]?.profileUrl ||
      snapshots[platform]?.handle ||
      ''
    ).trim();
    if (!handleOrUrl) {
      setCardErrors((prev) => ({
        ...prev,
        [platform]: 'Enter your channel @handle or profile URL first.',
      }));
      return;
    }

    setSubmittingReviewPlatform(platform);
    setBannerMessage(null);
    try {
      const res = await fetch('/api/social/bio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, handleOrUrl, action: 'submit_review' }),
      });
      const data = (await res.json()) as {
        pendingReview?: boolean;
        expectedCode?: string;
        snapshot?: NormalizedSocialAnalytics;
        errorMessage?: string;
      };

      if (!res.ok || !data.pendingReview || !data.snapshot) {
        throw new Error(data.errorMessage || 'Could not submit for review.');
      }

      const pendingSnap = data.snapshot;
      setSnapshots((prev) => ({ ...prev, [platform]: pendingSnap }));
      setExpandedVerifyPlatform(null);
      setFallbackEligiblePlatforms((prev) => ({ ...prev, [platform]: false }));
      setCardErrors((prev) => {
        const next = { ...prev };
        delete next[platform];
        return next;
      });

      setBannerMessage({
        type: 'info',
        text: `${PLATFORM_CARDS.find((c) => c.key === platform)?.title || platform} submitted (${pendingSnap.handle})! Keep ${data.expectedCode || bioCodes[platform] || 'your Bio Code'} in your bio while an admin verifies it.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit review request.';
      setCardErrors((prev) => ({ ...prev, [platform]: msg }));
      setBannerMessage({ type: 'error', text: msg });
    } finally {
      setSubmittingReviewPlatform(null);
    }
  };

  const handleDisconnectBioPlatform = async (platform: PlatformKey) => {
    setSyncingPlatform(platform);
    setBannerMessage(null);
    try {
      const res = await fetch(
        `/api/social/bio?platform=${encodeURIComponent(platform)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        throw new Error(`Unable to disconnect ${platform}.`);
      }
      setSnapshots((prev) => {
        const next = { ...prev };
        delete next[platform];
        return next;
      });
      setLinkedProviders((prev) => prev.filter((p) => p !== platform));
      const card = PLATFORM_CARDS.find((c) => c.key === platform);
      if (card) {
        onStatusChange?.(card.legacyToastKey, false);
      }
      setBannerMessage({
        type: 'info',
        text: `${card?.title || platform} disconnected.`,
      });
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Disconnect failed.',
      });
    } finally {
      setSyncingPlatform(null);
    }
  };

  const handleSyncPlatform = async (platform: PlatformKey, silent = false) => {
    setSyncingPlatform(platform);
    if (!silent) {
      setBannerMessage(null);
    }

    try {
      const res = await fetch('/api/social/bio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, action: 'refresh' }),
      });
      const payload = (await res.json()) as {
        verified?: boolean;
        snapshot?: NormalizedSocialAnalytics;
        errorMessage?: string;
      };
      if (res.ok && payload.snapshot) {
        const updatedSnap = payload.snapshot;
        setSnapshots((prev) => ({ ...prev, [platform]: updatedSnap }));
        const toastKey =
          PLATFORM_CARDS.find((c) => c.key === platform)?.legacyToastKey || platform;
        onStatusChange?.(toastKey, updatedSnap.status === 'connected');
        if (!silent) {
          setBannerMessage({
            type: 'success',
            text: `${PLATFORM_CARDS.find((c) => c.key === platform)?.title || platform} metrics refreshed.`,
          });
        }
      } else if (!silent && payload.errorMessage) {
        setBannerMessage({ type: 'error', text: payload.errorMessage });
      }
    } catch (err) {
      if (!silent) {
        setBannerMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Network error while refreshing metrics.',
        });
      }
    } finally {
      setSyncingPlatform(null);
    }
  };

  const recentFeed = useMemo(() => {
    const items = Object.values(snapshots)
      .flatMap((s) => s?.recentContent ?? [])
      .sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    return items.slice(0, 8);
  }, [snapshots]);

  const activePlatformSnapshots = useMemo(
    () =>
      (['instagram', 'facebook', 'youtube', 'x'] as PlatformKey[])
        .map((key) => snapshots[key])
        .filter((s): s is NormalizedSocialAnalytics =>
          Boolean(s && (s.status === 'connected' || s.followers > 0))
        ),
    [snapshots]
  );
  const hasAnyConnectedChannel =
    activePlatformSnapshots.length > 0 ||
    linkedProviders.some((p) => !PLATFORM_CARDS.find((card) => card.key === p)?.comingSoon);
  const totalHeroAudience = activePlatformSnapshots.reduce(
    (sum, s) => sum + (s.followers || 0),
    0
  );
  const totalHeroReach = activePlatformSnapshots.reduce(
    (sum, s) =>
      sum +
      (s.engagementMetrics.reach30d ??
        s.engagementMetrics.impressions30d ??
        s.totalViews ??
        0),
    0
  );
  const avgHeroEr =
    activePlatformSnapshots.length > 0
      ? activePlatformSnapshots.reduce(
          (sum, s) => sum + (s.engagementMetrics.engagementRate || 0),
          0
        ) / activePlatformSnapshots.length
      : 0;

  const latestSyncedTimestamp = activePlatformSnapshots
    .map((s) => s.syncedAt)
    .filter(Boolean)
    .sort()
    .pop();

  const heroChartSeries: HeroChartPoint[] = useMemo(() => {
    // 1. Prefer real daily reach time-series summed across connected channels
    const byDay = new Map<string, number>();
    for (const snap of activePlatformSnapshots) {
      for (const pt of snap.engagementMetrics.dailyReach ?? []) {
        const dayKey = pt.date.slice(0, 10);
        byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + (Number(pt.reach) || 0));
      }
    }
    if (byDay.size >= 2) {
      return [...byDay.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-14)
        .map(([date, reach]) => ({ date, reach }));
    }

    // 2. Fallback to real chronological post reach/engagement series
    if (recentFeed.length >= 2) {
      return [...recentFeed]
        .reverse()
        .map((item) => ({
          date: item.publishedAt,
          reach: Math.max(
            0,
            item.views > 0 ? item.views : item.likes + item.comments + item.shares
          ),
        }));
    }

    // 3. Before accounts are synced (or <2 posts), build 7-day baseline dates matching the visual curve
    const baseWaveY = [108, 48, 86, 98, 22, 58, 66];
    const baseRefMs = latestSyncedTimestamp
      ? new Date(latestSyncedTimestamp).getTime()
      : Date.now();
    return baseWaveY.map((previewY, idx) => ({
      date: new Date(baseRefMs - (baseWaveY.length - 1 - idx) * 86_400_000).toISOString(),
      reach: hasAnyConnectedChannel ? totalHeroReach : 0,
      previewY,
    }));
  }, [
    activePlatformSnapshots,
    recentFeed,
    latestSyncedTimestamp,
    hasAnyConnectedChannel,
    totalHeroReach,
  ]);

  const openChannelInsights = (
    platform: PlatformKey,
    hasConnection: boolean,
    hasSnapshot: boolean
  ) => {
    setSelectedInsightsPlatform(platform);
    const snap = snapshots[platform];
    const isStale =
      !snap?.syncedAt || Date.now() - new Date(snap.syncedAt).getTime() > 30 * 1000;
    if (hasConnection && (!hasSnapshot || isStale) && syncingPlatform === null) {
      void handleSyncPlatform(platform, true);
    }
  };

  const selectedCard = selectedInsightsPlatform
    ? PLATFORM_CARDS.find((c) => c.key === selectedInsightsPlatform) || null
    : null;

  if (selectedCard) {
    const snapshot = snapshots[selectedCard.key];
    const hasConnection =
      Boolean(snapshot && snapshot.status === 'connected') ||
      linkedProviders.includes(selectedCard.key);
    const isConnected = hasConnection;

    const connectedHandle =
      snapshot?.handle && snapshot.handle !== 'Not connected'
        ? snapshot.handle
        : null;

    const recentItems = snapshot?.recentContent ?? [];
    const derivedTotalLikes =
      snapshot?.engagementMetrics.likes ??
      recentItems.reduce((sum, item) => sum + (Number(item.likes) || 0), 0);
    const derivedTotalComments =
      snapshot?.engagementMetrics.comments ??
      recentItems.reduce((sum, item) => sum + (Number(item.comments) || 0), 0);
    const derivedTotalShares =
      snapshot?.engagementMetrics.shares ??
      recentItems.reduce((sum, item) => sum + (Number(item.shares) || 0), 0);
    const avgLikesPerPost =
      recentItems.length > 0 ? Math.round(derivedTotalLikes / recentItems.length) : 0;
    const avgCommentsPerPost =
      recentItems.length > 0 ? Math.round(derivedTotalComments / recentItems.length) : 0;
    const totalInteractions = derivedTotalLikes + derivedTotalComments + derivedTotalShares;
    const heroReach =
      snapshot?.engagementMetrics.reach30d ??
      snapshot?.engagementMetrics.impressions30d ??
      snapshot?.totalViews ??
      0;
    const channelMomentumSeries = [...recentItems]
      .slice(0, 7)
      .reverse()
      .map((item) => (item.views > 0 ? item.views : item.likes + item.comments + item.shares));

    // Content format breakdown by mediaType
    const formatGroups = recentItems.reduce<
      Record<string, { label: string; count: number; erSum: number; viewsSum: number }>
    >((acc, item) => {
      const rawType = String(item.mediaType || (selectedCard.key === 'youtube' ? 'VIDEO' : 'POST')).toUpperCase();
      const label =
        rawType === 'CAROUSEL_ALBUM'
          ? 'Carousel'
          : rawType === 'REELS' || rawType === 'REEL'
            ? 'Reel'
            : rawType.charAt(0) + rawType.slice(1).toLowerCase();
      if (!acc[label]) {
        acc[label] = { label, count: 0, erSum: 0, viewsSum: 0 };
      }
      acc[label].count += 1;
      acc[label].erSum += Number(item.engagementRate) || 0;
      acc[label].viewsSum += Number(item.views) || 0;
      return acc;
    }, {});
    const formatRows = Object.values(formatGroups).sort((a, b) => b.count - a.count);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Top Back Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            onClick={() => setSelectedInsightsPlatform(null)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '9999px',
              padding: '8px 16px',
              fontSize: '12.5px',
              fontWeight: 700,
              color: '#0F172A',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
            }}
          >
            <ArrowLeft size={14} strokeWidth={2.3} />
            <span>Back to Social Channels</span>
          </button>

          {hasConnection && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              {(syncingPlatform === selectedCard.key || syncingPlatform === 'all') ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#0052FF',
                  }}
                >
                  <RefreshCw size={13} strokeWidth={2.2} className="animate-spin" />
                  <span>Syncing live insights...</span>
                </span>
              ) : (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#15803D',
                  }}
                >
                  <CheckCircle2 size={14} strokeWidth={2.2} />
                  <span>Auto-sync active</span>
                </span>
              )}

              <button
                type="button"
                onClick={async () => {
                  await handleDisconnectBioPlatform(selectedCard.key);
                  setSelectedInsightsPlatform(null);
                }}
                disabled={syncingPlatform !== null}
                style={{
                  padding: '8px 14px',
                  backgroundColor: '#FFFFFF',
                  color: '#DC2626',
                  border: '1px solid #FECACA',
                  borderRadius: '9999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: syncingPlatform !== null ? 'not-allowed' : 'pointer',
                }}
              >
                Disconnect
              </button>
            </div>
          )}
        </div>

        {/* Profile Overview Card (clean previous layout) */}
        {!hasConnection ? (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '22px',
              border: '1px solid rgba(241, 245, 249, 0.95)',
              padding: '22px',
              boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
              <div
                style={{
                  width: '54px',
                  height: '54px',
                  borderRadius: '16px',
                  backgroundColor: selectedCard.accentBg,
                  color: selectedCard.accentColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {renderPlatformIcon(selectedCard.key)}
              </div>

              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.02em', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span>{selectedCard.title}</span>
                    <InfoHint
                      title="Bio Code Verification"
                      description="Paste your unique TIA-XXXXXX code temporarily into your public bio or channel description to prove ownership instantly—zero OAuth waitlists or password sharing."
                      size={14}
                    />
                  </h2>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748B' }}>Not linked</span>
                </div>
                <div style={{ fontSize: '12.5px', color: '#64748B', marginTop: '3px' }}>
                  {selectedCard.subtitle}
                </div>
              </div>
            </div>

            <div style={{ marginTop: '20px', paddingTop: '18px', borderTop: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.55 }}>
                Connect your <strong>{selectedCard.title}</strong> account to unlock complete verified insights for brands and higher campaign match scores:
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'Verified Followers', sub: 'Real-time audience count', icon: <Users size={15} color="#0052FF" /> },
                  { label: '30-Day Reach & Views', sub: 'Organic reach benchmark', icon: <Eye size={15} color="#0052FF" /> },
                  { label: 'Engagement Rate', sub: 'Likes, comments & ER%', icon: <TrendingUp size={15} color="#0052FF" /> },
                  { label: 'Post-by-Post Analytics', sub: 'Reels, posts & carousels', icon: <BarChart3 size={15} color="#0052FF" /> },
                ].map((feat) => (
                  <div
                    key={feat.label}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '14px',
                      border: '1px solid #F1F5F9',
                      backgroundColor: '#F8FAFC',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                    }}
                  >
                    <div style={{ marginTop: '2px', flexShrink: 0 }}>{feat.icon}</div>
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>{feat.label}</div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>{feat.sub}</div>
                    </div>
                  </div>
                ))}
              </div>
              <BioVerifyPanel
                card={selectedCard}
                code={bioCodes[selectedCard.key]}
                inputValue={bioInputs[selectedCard.key] || ''}
                copied={copiedCodePlatform === selectedCard.key}
                verifying={connectingPlatform === selectedCard.key}
                cooldownSeconds={getCooldownSeconds(selectedCard.key)}
                submittingReview={submittingReviewPlatform === selectedCard.key}
                canSubmitManualReview={Boolean(fallbackEligiblePlatforms[selectedCard.key])}
                error={cardErrors[selectedCard.key]}
                onInputChange={(val) =>
                  setBioInputs((prev) => ({ ...prev, [selectedCard.key]: val }))
                }
                onCopyCode={() => void handleCopyBioCode(selectedCard.key)}
                onVerify={() => void handleVerifyBioCode(selectedCard.key)}
                onSubmitManualReview={() => void handleSubmitManualReview(selectedCard.key)}
              />
            </div>
          </div>
        ) : (
          <>
            {/* Connected Profile Header Card */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '22px',
                border: '1px solid rgba(241, 245, 249, 0.95)',
                padding: '20px 22px',
                boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                  {snapshot?.profileImageUrl ? (
                    <img
                      src={snapshot.profileImageUrl}
                      alt={snapshot.displayName || selectedCard.title}
                      style={{
                        width: '54px',
                        height: '54px',
                        borderRadius: '16px',
                        objectFit: 'cover',
                        border: '1px solid #E2E8F0',
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '54px',
                        height: '54px',
                        borderRadius: '16px',
                        backgroundColor: selectedCard.accentBg,
                        color: selectedCard.accentColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {renderPlatformIcon(selectedCard.key)}
                    </div>
                  )}

                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.02em', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span>{snapshot?.displayName || selectedCard.title}</span>
                        <InfoHint
                          title="Bio-Verified Public Metrics"
                          description="Your verified channel ownership and public audience metrics sync automatically to power your public Creator Profile and Marketplace Best Match score."
                          size={14}
                        />
                      </h2>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 700, color: '#059669' }}>
                        <CheckCircle2 size={14} strokeWidth={2.4} />
                        <span>Bio Verified</span>
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '3px', fontSize: '12.5px', color: '#64748B' }}>
                      {connectedHandle && (
                        <span style={{ color: '#0052FF', fontWeight: 700 }}>
                          {connectedHandle.startsWith('@') || connectedHandle.includes(' ')
                            ? connectedHandle
                            : `@${connectedHandle}`}
                        </span>
                      )}
                      {snapshot?.profileUrl && (
                        <a
                          href={snapshot.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            color: '#475569',
                            textDecoration: 'none',
                            fontWeight: 600,
                          }}
                        >
                          <span>Open profile</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {snapshot?.syncedAt && (
                  <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                    Synced {new Date(snapshot.syncedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>

              {(snapshot?.warning || snapshot?.errorMessage) && (
                <div
                  style={{
                    marginTop: '16px',
                    paddingTop: '14px',
                    borderTop: '1px solid #F1F5F9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    fontSize: '12.5px',
                    color: snapshot?.status === 'error' ? '#DC2626' : '#B45309',
                    fontWeight: 600,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <AlertCircle size={15} style={{ flexShrink: 0 }} />
                    <span>{snapshot?.errorMessage || snapshot?.warning}</span>
                  </div>
                </div>
              )}
            </div>

            {!snapshot && syncingPlatform === selectedCard.key && (
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '22px',
                  padding: '22px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '12px',
                }}
              >
                <Skeleton width="100%" height="64px" borderRadius="14px" />
                <Skeleton width="100%" height="64px" borderRadius="14px" />
                <Skeleton width="100%" height="64px" borderRadius="14px" />
              </div>
            )}

            {snapshot && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* 2-Column Visual Pulse Cards (Channel Audience + Engagement Gauge) */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                    gap: '12px',
                  }}
                >
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '20px',
                      padding: '16px 18px',
                      border: '1px solid rgba(241, 245, 249, 0.95)',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748B' }}>
                      {selectedCard.key === 'youtube' ? 'Subscribers' : 'Total audience'}
                    </div>
                    <div style={{ fontSize: '23px', fontWeight: 800, color: '#0F172A', marginTop: '3px', letterSpacing: '-0.02em' }}>
                      {formatCompactNumber(snapshot.followers)}
                    </div>
                    <AudienceBarMiniChart
                      connected={Boolean(isConnected || snapshot.followers > 0)}
                      heights={channelMomentumSeries.slice(-4)}
                    />
                  </div>

                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '20px',
                      padding: '16px 18px',
                      border: '1px solid rgba(241, 245, 249, 0.95)',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748B' }}>Avg. engagement</div>
                    <div style={{ fontSize: '23px', fontWeight: 800, color: '#0052FF', marginTop: '3px', letterSpacing: '-0.02em' }}>
                      {snapshot.engagementMetrics.engagementRate.toFixed(2)}%
                    </div>
                    <EngagementGaugeArc
                      rate={snapshot.engagementMetrics.engagementRate}
                      connected={Boolean(isConnected || snapshot.engagementMetrics.engagementRate > 0)}
                    />
                  </div>
                </div>

                {/* Hero Momentum Card */}
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '22px',
                    border: '1px solid rgba(241, 245, 249, 0.95)',
                    padding: '20px 22px',
                    boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: '200px', flex: 1 }}>
                    {snapshot.profileImageUrl ? (
                      <img
                        src={snapshot.profileImageUrl}
                        alt={snapshot.displayName || selectedCard.title}
                        style={{
                          width: '52px',
                          height: '52px',
                          borderRadius: '16px',
                          objectFit: 'cover',
                          border: '1px solid #E2E8F0',
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '52px',
                          height: '52px',
                          borderRadius: '16px',
                          backgroundColor: selectedCard.accentBg,
                          color: selectedCard.accentColor,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {renderPlatformIcon(selectedCard.key)}
                      </div>
                    )}
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748B' }}>
                        {selectedCard.key === 'instagram' ? '30d reach momentum' : 'Channel reach & views'}
                      </div>
                      <div style={{ fontSize: '28px', fontWeight: 800, color: '#0F172A', marginTop: '2px', letterSpacing: '-0.03em' }}>
                        {formatCompactNumber(heroReach)}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                        Real-time verified media velocity ·{' '}
                        <span style={{ color: '#0052FF', fontWeight: 700 }}>
                          {snapshot.engagementMetrics.engagementRate.toFixed(2)}% ER
                        </span>
                      </div>
                    </div>
                  </div>

                  <MomentumAreaSparkline
                    values={channelMomentumSeries}
                    gradientId={`channel-mom-${selectedCard.key}`}
                    badgeText={`${snapshot.engagementMetrics.engagementRate.toFixed(1)}% ER`}
                  />
                </div>

                {/* 3-Column Compact KPI Strip */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px' }}>
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '18px',
                      padding: '16px 18px',
                      border: '1px solid rgba(241, 245, 249, 0.95)',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                    }}
                  >
                    <div style={{ fontSize: '22px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em' }}>
                      {formatCompactNumber(snapshot.followers)}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600, marginTop: '3px' }}>
                      {selectedCard.key === 'youtube' ? 'Subscribers' : 'Followers'}
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '18px',
                      padding: '16px 18px',
                      border: '1px solid rgba(241, 245, 249, 0.95)',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                    }}
                  >
                    <div style={{ fontSize: '22px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em' }}>
                      {formatCompactNumber(totalInteractions)}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600, marginTop: '3px' }}>
                      Interactions
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '18px',
                      padding: '16px 18px',
                      border: '1px solid rgba(241, 245, 249, 0.95)',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                    }}
                  >
                    <div style={{ fontSize: '22px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em' }}>
                      {snapshot.contentCount ?? recentItems.length}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600, marginTop: '3px' }}>
                      Posts
                    </div>
                  </div>
                </div>

                {/* Performance Correlation + Content Mix Card */}
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '22px',
                    border: '1px solid rgba(241, 245, 249, 0.95)',
                    padding: '20px 22px',
                    boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  {recentItems.length >= 2 && (
                    <PerformanceCorrelationChart
                      items={recentItems}
                      viewsLabel={selectedCard.key === 'instagram' ? 'Views / Reach' : 'Views'}
                    />
                  )}

                  {/* Secondary Engagement Summary + Format Donut */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                    <div style={{ padding: '14px 16px', borderRadius: '16px', backgroundColor: '#F8FAFC' }}>
                      <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0F172A', marginBottom: '10px' }}>
                        Engagement Breakdown
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                            <Heart size={11} color="#DB2777" />
                            <span>Likes</span>
                          </div>
                          <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                            {formatCompactNumber(derivedTotalLikes)}
                          </div>
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                            <MessageCircle size={11} color="#0052FF" />
                            <span>Comments</span>
                          </div>
                          <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                            {formatCompactNumber(derivedTotalComments)}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>Avg Likes / Post</div>
                          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                            {formatCompactNumber(avgLikesPerPost)}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                            {derivedTotalShares > 0 ? 'Shares' : 'Avg Comments'}
                          </div>
                          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                            {formatCompactNumber(derivedTotalShares > 0 ? derivedTotalShares : avgCommentsPerPost)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {formatRows.length > 0 && (
                      <div style={{ padding: '14px 16px', borderRadius: '16px', backgroundColor: '#F8FAFC' }}>
                        <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0F172A', marginBottom: '10px' }}>
                          Content Format Mix
                        </div>
                        <ContentMixDonutChart rows={formatRows} total={recentItems.length} />
                      </div>
                    )}
                  </div>

                  {/* Post & Reel Performance Feed */}
                  <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '14px' }}>
                    <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: '0 0 10px 0' }}>
                      Post &amp; Reel Performance ({recentItems.length})
                    </h3>

                    {recentItems.length === 0 ? (
                      <div style={{ fontSize: '12.5px', color: '#64748B', padding: '8px 0' }}>
                        No recent posts returned yet for this account. Insights sync automatically once posts are published.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        {recentItems.map((item, idx) => (
                          <div
                            key={`${item.platform}-${item.id}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '12px',
                              padding: '11px 0',
                              borderBottom: idx < recentItems.length - 1 ? '1px solid #F1F5F9' : 'none',
                              flexWrap: 'wrap',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '200px', flex: 1 }}>
                              {item.thumbnailUrl && (
                                <img
                                  src={item.thumbnailUrl}
                                  alt={item.title}
                                  style={{ width: '42px', height: '42px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0, border: '1px solid #E2E8F0' }}
                                />
                              )}
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#0052FF', textTransform: 'uppercase' }}>
                                    {item.mediaType || 'Post'}
                                  </span>
                                  <span style={{ color: '#CBD5E1' }}>•</span>
                                  <span style={{ fontSize: '11px', color: '#64748B' }}>
                                    {new Date(item.publishedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                  </span>
                                </div>
                                {item.url ? (
                                  <a
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      fontSize: '13px',
                                      fontWeight: 600,
                                      color: '#0F172A',
                                      textDecoration: 'none',
                                      marginTop: '2px',
                                      maxWidth: '100%',
                                    }}
                                  >
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                                    <ExternalLink size={12} color="#94A3B8" style={{ flexShrink: 0 }} />
                                  </a>
                                ) : (
                                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A', marginTop: '2px' }}>
                                    {item.title}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '12px', color: '#475569', fontWeight: 600, flexWrap: 'wrap' }}>
                              {item.views > 0 && <span>{formatCompactNumber(item.views)} views</span>}
                              <span>{formatCompactNumber(item.likes)} likes</span>
                              <span>{formatCompactNumber(item.comments)} comments</span>
                              {item.shares > 0 && <span>{formatCompactNumber(item.shares)} shares</span>}
                              <span style={{ color: '#0052FF', fontWeight: 800 }}>{item.engagementRate}% ER</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Connection & Scope Metadata Footer */}
                  <div
                    style={{
                      borderTop: '1px solid #F1F5F9',
                      paddingTop: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px',
                      fontSize: '11.5px',
                      color: '#64748B',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <ShieldCheck size={14} color="#059669" />
                      <span>
                        Bio Code Ownership Verification
                        {typeof snapshot.metadata?.bioCode === 'string'
                          ? ` · Code: ${snapshot.metadata.bioCode}`
                          : ''}
                      </span>
                    </span>
                    {snapshot.accountId && (
                      <span style={{ fontFamily: 'monospace', fontSize: '11px' }}>ID: {snapshot.accountId}</span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  const activeDateIso =
    scrubbedHeroPoint?.date ||
    heroChartSeries[heroChartSeries.length - 1]?.date ||
    latestSyncedTimestamp;
  const heroDateLabel = activeDateIso
    ? new Date(activeDateIso).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

  const displayedHeroReachValue = hasAnyConnectedChannel
    ? formatCompactNumber(
        scrubbedHeroPoint ? scrubbedHeroPoint.reach : totalHeroReach
      )
    : 'Auto-sync';
  const displayedHeroReachLabel =
    hasAnyConnectedChannel && scrubbedHeroPoint
      ? `Reach (${new Date(scrubbedHeroPoint.date).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        })})`
      : '30-Day Reach & Views';

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Cardless Seamless Hero Header + Cobalt Wave Graph */}
      <div style={{ padding: '4px 4px 0 4px', display: 'flex', flexDirection: 'column' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <h2
            style={{
              fontSize: '25px',
              fontWeight: 500,
              color: '#0F172A',
              margin: 0,
              letterSpacing: '-0.025em',
              lineHeight: 1.18,
              maxWidth: '300px',
            }}
          >
            Connect your social accounts
          </h2>

          {syncingPlatform !== null ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 600,
                color: '#0052FF',
                whiteSpace: 'nowrap',
                marginTop: '6px',
              }}
            >
              <RefreshCw size={13} strokeWidth={2.2} className="animate-spin" />
              <span>Syncing...</span>
            </span>
          ) : hasAnyConnectedChannel ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                fontWeight: 600,
                color: '#15803D',
                whiteSpace: 'nowrap',
                marginTop: '6px',
              }}
            >
              <CheckCircle2 size={13} strokeWidth={2.2} />
              <span>Auto-sync active</span>
            </span>
          ) : null}
        </div>

        {/* 3 Clean Key-Value Metrics */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px' }}>
          {[
            {
              label: 'Verified Audience',
              value: hasAnyConnectedChannel ? formatCompactNumber(totalHeroAudience) : 'Not linked',
              highlight: false,
            },
            {
              label: displayedHeroReachLabel,
              value: displayedHeroReachValue,
              highlight: false,
            },
            {
              label: hasAnyConnectedChannel ? 'Avg. Engagement' : 'Campaign Match Boost',
              value: hasAnyConnectedChannel ? `${avgHeroEr.toFixed(2)}%` : 'Unlock',
              highlight: true,
            },
          ].map((row) => (
            <div
              key={row.label}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                fontSize: '13.5px',
              }}
            >
              <span style={{ color: '#2563EB', fontWeight: 500 }}>{row.label}</span>
              <span
                style={{
                  color: row.highlight ? '#0052FF' : '#0F172A',
                  fontWeight: row.highlight ? 600 : 500,
                }}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>

        <div style={{ fontSize: '11.5px', color: '#0F172A', fontWeight: 500, marginTop: '6px' }}>
          {heroDateLabel}
        </div>

        {/* Inline Status Notice (if any) */}
        {bannerMessage && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              fontSize: '12.5px',
              fontWeight: 600,
              color:
                bannerMessage.type === 'error'
                  ? '#DC2626'
                  : bannerMessage.type === 'success'
                    ? '#059669'
                    : '#0052FF',
              marginTop: '10px',
            }}
          >
            {bannerMessage.type === 'success' ? (
              <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
            ) : (
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
            )}
            <span>{bannerMessage.text}</span>
          </div>
        )}

        <RealInsightsWaveGraph
          series={heroChartSeries}
          hasConnectedAccount={hasAnyConnectedChannel}
          fallbackValueLabel={
            totalHeroReach > 0
              ? formatCompactNumber(totalHeroReach)
              : totalHeroAudience > 0
                ? formatCompactNumber(totalHeroAudience)
                : 'Synced'
          }
          onScrubChange={setScrubbedHeroPoint}
        />
      </div>

      {/* Overlapping Stacked White Channel Cards */}
      <div style={{ marginTop: '-26px', position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {!isLoaded ? (
        <SocialAccountsSkeleton count={3} />
      ) : !isSignedIn ? (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '18px 20px',
            fontSize: '13px',
            color: '#64748B',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.045)',
          }}
        >
          Sign in with your TIA creator account to connect social channels.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {PLATFORM_CARDS.map((card) => {
            const snapshot = snapshots[card.key];
            const isPendingReview = snapshot?.status === 'pending_review';
            const hasConnection =
              Boolean(snapshot && snapshot.status === 'connected') ||
              linkedProviders.includes(card.key);
            const isConnected = hasConnection;
            const isExpanded = expandedVerifyPlatform === card.key;

            const connectedHandle =
              snapshot?.handle && snapshot.handle !== 'Not connected'
                ? snapshot.handle
                : null;

            return (
              <div
                key={card.key}
                onClick={() => {
                  if (hasConnection) {
                    openChannelInsights(card.key, hasConnection, Boolean(snapshot));
                  } else if (isSignedIn) {
                    handleConnect(card.key);
                  }
                }}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '20px',
                  padding: '16px 18px',
                  boxShadow: '0 8px 26px rgba(15, 23, 42, 0.045)',
                  border: isConnected
                    ? '1px solid #DBEAFE'
                    : isPendingReview
                      ? '1px solid #FDE68A'
                      : isExpanded
                        ? '1px solid #93C5FD'
                        : '1px solid rgba(241, 245, 249, 0.9)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', minWidth: 0 }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '12px',
                      backgroundColor: card.accentBg,
                      color: card.accentColor,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {renderPlatformIcon(card.key)}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A', letterSpacing: '-0.01em' }}>
                        {card.title}
                      </span>
                      {isConnected ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700, color: '#15803D' }}>
                          <ShieldCheck size={12} />
                          <span>Bio Verified</span>
                        </span>
                      ) : isPendingReview ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700, color: '#B45309' }}>
                          <AlertCircle size={12} />
                          <span>Pending Review</span>
                        </span>
                      ) : (
                        <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#94A3B8' }}>
                          Not linked
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {(hasConnection || isPendingReview) && connectedHandle ? (
                        <span style={{ color: isPendingReview ? '#B45309' : '#0052FF', fontWeight: 700 }}>
                          {connectedHandle.startsWith('@') || connectedHandle.includes(' ')
                            ? connectedHandle
                            : `@${connectedHandle}`}
                        </span>
                      ) : (
                        card.subtitle
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Bottom Action Row */}
                <div onClick={(e) => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {!hasConnection ? (
                    isPendingReview && !isExpanded ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', borderRadius: '14px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A' }}>
                        <div style={{ fontSize: '12px', color: '#92400E', fontWeight: 600, lineHeight: 1.45 }}>
                          Submitted for quick manual Bio Code verification. Please keep{' '}
                          <code style={{ fontWeight: 800, backgroundColor: '#FEF3C7', padding: '1px 6px', borderRadius: '5px' }}>
                            {(typeof snapshot?.metadata?.bioCode === 'string' && snapshot.metadata.bioCode) || bioCodes[card.key] || 'your Bio Code'}
                          </code>{' '}
                          in your bio until approved.
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setBioInputs((prev) => ({
                                ...prev,
                                [card.key]: snapshot?.profileUrl || snapshot?.handle || prev[card.key] || '',
                              }));
                              handleConnect(card.key);
                            }}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '9999px',
                              backgroundColor: '#FFFFFF',
                              border: '1px solid #F59E0B',
                              color: '#B45309',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Retry Auto-Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDisconnectBioPlatform(card.key)}
                            disabled={syncingPlatform !== null}
                            style={{
                              padding: '6px 10px',
                              backgroundColor: 'transparent',
                              color: '#64748B',
                              border: '1px solid #CBD5E1',
                              borderRadius: '9999px',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              cursor: syncingPlatform !== null ? 'not-allowed' : 'pointer',
                            }}
                          >
                            Cancel Request
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => handleConnect(card.key)}
                            disabled={!isSignedIn || connectingPlatform !== null}
                            style={{
                              padding: '8px 20px',
                              backgroundColor: isExpanded ? '#EFF6FF' : '#0052FF',
                              color: isExpanded ? '#0052FF' : '#FFFFFF',
                              border: isExpanded ? '1px solid #BFDBFE' : 'none',
                              borderRadius: '9999px',
                              fontSize: '12.5px',
                              fontWeight: 700,
                              cursor: !isSignedIn || connectingPlatform !== null ? 'not-allowed' : 'pointer',
                              boxShadow: isExpanded ? 'none' : '0 4px 12px rgba(0, 82, 255, 0.22)',
                            }}
                          >
                            {isExpanded ? 'Hide Verification' : 'Verify via Bio Code'}
                          </button>
                        </div>

                        {isExpanded && (
                          <BioVerifyPanel
                            card={card}
                            code={bioCodes[card.key]}
                            inputValue={bioInputs[card.key] || ''}
                            copied={copiedCodePlatform === card.key}
                            verifying={connectingPlatform === card.key}
                            cooldownSeconds={getCooldownSeconds(card.key)}
                            submittingReview={submittingReviewPlatform === card.key}
                            canSubmitManualReview={Boolean(fallbackEligiblePlatforms[card.key])}
                            error={cardErrors[card.key]}
                            onInputChange={(val) =>
                              setBioInputs((prev) => ({ ...prev, [card.key]: val }))
                            }
                            onCopyCode={() => void handleCopyBioCode(card.key)}
                            onVerify={() => void handleVerifyBioCode(card.key)}
                            onSubmitManualReview={() => void handleSubmitManualReview(card.key)}
                            onCancel={() => setExpandedVerifyPlatform(null)}
                          />
                        )}
                      </>
                    )
                  ) : !snapshot && (syncingPlatform === card.key || syncingPlatform === 'all') ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                      <Skeleton width="100%" height="28px" borderRadius="8px" />
                      <Skeleton width="100%" height="28px" borderRadius="8px" />
                      <Skeleton width="100%" height="28px" borderRadius="8px" />
                    </div>
                  ) : (
                    <>
                      {snapshot && (snapshot.followers > 0 || snapshot.totalViews > 0 || snapshot.status === 'connected') && (
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                          <div>
                            <span style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em' }}>
                              {formatCompactNumber(snapshot.followers)}
                            </span>
                            <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginLeft: '5px' }}>
                              {card.key === 'youtube' ? 'subscribers' : 'followers'}
                            </span>
                          </div>
                          <div style={{ fontSize: '12px', fontWeight: 700, color: '#0052FF' }}>
                            {snapshot.engagementMetrics.engagementRate.toFixed(1)}% ER ·{' '}
                            {formatCompactNumber(snapshot.engagementMetrics.reach30d ?? snapshot.totalViews)} views
                          </div>
                        </div>
                      )}

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #F1F5F9' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => openChannelInsights(card.key, hasConnection, Boolean(snapshot))}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '6px 12px',
                              backgroundColor: '#EFF6FF',
                              color: '#0052FF',
                              border: 'none',
                              borderRadius: '9999px',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <span>View Insights</span>
                            <ChevronRight size={13} strokeWidth={2.3} />
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleSyncPlatform(card.key)}
                            disabled={syncingPlatform !== null}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '6px 10px',
                              backgroundColor: '#F8FAFC',
                              color: '#475569',
                              border: '1px solid #E2E8F0',
                              borderRadius: '9999px',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              cursor: syncingPlatform !== null ? 'not-allowed' : 'pointer',
                            }}
                          >
                            <RefreshCw size={12} className={syncingPlatform === card.key ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleDisconnectBioPlatform(card.key)}
                          disabled={syncingPlatform !== null}
                          style={{
                            padding: '6px 10px',
                            backgroundColor: 'transparent',
                            color: '#64748B',
                            border: '1px solid #E2E8F0',
                            borderRadius: '9999px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            cursor: syncingPlatform !== null ? 'not-allowed' : 'pointer',
                          }}
                        >
                          Disconnect
                        </button>
                      </div>
                    </>
                  )}

                  {(snapshot?.warning || snapshot?.errorMessage) && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '11.5px', color: snapshot.status === 'error' ? '#DC2626' : '#B45309', fontWeight: 600 }}>
                      <AlertCircle size={13} style={{ flexShrink: 0 }} />
                      <span>{snapshot.errorMessage || snapshot.warning}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* Recent Synced Content Feed */}
      {recentFeed.length > 0 && (
        <div
          style={{
            marginTop: '14px',
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            border: '1px solid rgba(241, 245, 249, 0.9)',
            padding: '18px 20px',
            boxShadow: '0 8px 26px rgba(15, 23, 42, 0.04)',
          }}
        >
          <h3 style={{ fontSize: '14.5px', fontWeight: 800, color: '#0F172A', margin: '0 0 8px 0', letterSpacing: '-0.01em' }}>
            Recent Synced Posts
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {recentFeed.map((item, idx) => (
              <div
                key={`${item.platform}-${item.id}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '10px 0',
                  borderBottom: idx < recentFeed.length - 1 ? '1px solid #F1F5F9' : 'none',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 0, flex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#0052FF', flexShrink: 0 }}>
                    {item.platform}
                  </span>
                  <span style={{ color: '#CBD5E1' }}>•</span>
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: '#0F172A',
                        textDecoration: 'none',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                      <ExternalLink size={12} color="#94A3B8" style={{ flexShrink: 0 }} />
                    </a>
                  ) : (
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>
                      {item.title}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {item.views > 0 ? `${formatCompactNumber(item.views)} views · ` : ''}
                  {formatCompactNumber(item.likes)} likes · {formatCompactNumber(item.comments)} comments ·{' '}
                  <span style={{ color: '#0052FF', fontWeight: 700 }}>{item.engagementRate}% ER</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
