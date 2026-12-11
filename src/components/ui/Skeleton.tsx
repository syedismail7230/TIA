import React from 'react';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  style?: React.CSSProperties;
}

export function Skeleton({
  width = '100%',
  height = '14px',
  borderRadius = '6px',
  style,
}: SkeletonProps) {
  return (
    <span
      className="tia-skeleton"
      aria-hidden="true"
      style={{
        width,
        height,
        borderRadius,
        ...style,
      }}
    />
  );
}

export function SocialAccountsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          style={{
            border: '1px solid #E2E8F0',
            borderRadius: '12px',
            padding: '14px 16px',
            backgroundColor: '#FAFAFC',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flex: 1, minWidth: '220px' }}>
            <Skeleton width="36px" height="36px" borderRadius="10px" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Skeleton width="120px" height="14px" />
                <Skeleton width="78px" height="18px" borderRadius="999px" />
              </div>
              <Skeleton width="180px" height="12px" />
              <Skeleton width="220px" height="10px" />
            </div>
          </div>
          <Skeleton width="92px" height="32px" borderRadius="8px" />
        </div>
      ))}
    </div>
  );
}

export function CreatorDiscoverySkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
        gap: '24px',
      }}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E2E8F0',
            padding: '22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <Skeleton width="52px" height="52px" borderRadius="50%" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <Skeleton width="130px" height="16px" />
                <Skeleton width="95px" height="12px" />
              </div>
            </div>
            <Skeleton width="64px" height="22px" borderRadius="999px" />
          </div>
          <Skeleton width="100%" height="12px" />
          <Skeleton width="78%" height="12px" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', padding: '12px 0' }}>
            <Skeleton width="100%" height="44px" borderRadius="8px" />
            <Skeleton width="100%" height="44px" borderRadius="8px" />
            <Skeleton width="100%" height="44px" borderRadius="8px" />
          </div>
          <Skeleton width="100%" height="38px" borderRadius="10px" />
        </div>
      ))}
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div
      aria-busy="true"
      style={{ maxWidth: '1440px', margin: '24px auto', padding: '0 16px', display: 'flex', flexDirection: 'column', gap: '20px' }}
    >
      <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Skeleton width="120px" height="18px" borderRadius="999px" />
            <Skeleton width="280px" height="24px" />
            <Skeleton width="210px" height="13px" />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <Skeleton width="110px" height="36px" borderRadius="8px" />
            <Skeleton width="130px" height="36px" borderRadius="8px" />
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Skeleton width="160px" height="18px" />
          <Skeleton width="100%" height="56px" borderRadius="10px" />
          <Skeleton width="100%" height="56px" borderRadius="10px" />
          <Skeleton width="100%" height="56px" borderRadius="10px" />
        </div>
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Skeleton width="180px" height="18px" />
          <Skeleton width="100%" height="140px" borderRadius="10px" />
          <Skeleton width="140px" height="36px" borderRadius="8px" />
        </div>
      </div>
    </div>
  );
}

export function KanbanBoardSkeleton() {
  return (
    <div aria-busy="true" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="crm-header-bar">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <Skeleton width="180px" height="11px" />
          <Skeleton width="260px" height="22px" />
        </div>
        <Skeleton width="120px" height="34px" borderRadius="8px" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
        {Array.from({ length: 4 }).map((_, colIdx) => (
          <div
            key={colIdx}
            style={{
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '12px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <Skeleton width="110px" height="14px" />
              <Skeleton width="26px" height="20px" borderRadius="999px" />
            </div>
            {Array.from({ length: 3 }).map((_, cardIdx) => (
              <div
                key={cardIdx}
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <Skeleton width="30px" height="30px" borderRadius="50%" />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <Skeleton width="110px" height="12px" />
                    <Skeleton width="75px" height="10px" />
                  </div>
                </div>
                <Skeleton width="100%" height="10px" />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Skeleton width="60px" height="16px" borderRadius="4px" />
                  <Skeleton width="52px" height="14px" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function NotificationListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div aria-busy="true" style={{ padding: '4px 0' }}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          style={{
            display: 'flex',
            gap: '12px',
            padding: '12px 16px',
            borderBottom: '1px solid #F1F5F9',
          }}
        >
          <Skeleton width="34px" height="34px" borderRadius="10px" />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <Skeleton width="70%" height="12px" />
            <Skeleton width="92%" height="10px" />
            <Skeleton width="35%" height="10px" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminOverviewSkeleton() {
  return (
    <div aria-busy="true">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '28px' }}>
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '14px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Skeleton width="130px" height="12px" />
              <Skeleton width="34px" height="34px" borderRadius="10px" />
            </div>
            <Skeleton width="140px" height="28px" />
            <Skeleton width="180px" height="11px" />
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        {Array.from({ length: 2 }).map((_, panelIdx) => (
          <div
            key={panelIdx}
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '14px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <Skeleton width="180px" height="16px" />
            {Array.from({ length: 4 }).map((__, rowIdx) => (
              <Skeleton key={rowIdx} width="100%" height="44px" borderRadius="8px" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
