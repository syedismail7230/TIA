import React from 'react';
import { CollabFilter, CreatorCollab, TabType } from './types';
import { useDebounce } from '@/hooks/useDebounce';

interface CollabsTabProps {
  collabFilter: CollabFilter;
  setCollabFilter: (f: CollabFilter) => void;
  collabFilterDropdownOpen: boolean;
  setCollabFilterDropdownOpen: (b: boolean | ((prev: boolean) => boolean)) => void;
  collabSearchQuery: string;
  setCollabSearchQuery: (q: string) => void;
  collabs: CreatorCollab[];
  setCollabs: React.Dispatch<React.SetStateAction<CreatorCollab[]>>;
  selectedCollabId: string;
  setSelectedCollabId: (id: string) => void;
  mobileChatViewActive: boolean;
  setMobileChatViewActive: (b: boolean) => void;
  replyMessage: string;
  setReplyMessage: (m: string) => void;
  isBrandTyping: boolean;
  handleSendMessage: (customText?: string) => void;
  handleToggleArchiveCollab: (id: string) => void;
  handleAcceptDeal: (id: string) => void;
  setShowDeliverableModal: (b: boolean) => void;
  handleTabChange: (tab: TabType) => void;
  hasVerifiedSocial?: boolean;
  sendMessageError?: string | null;
  onClearSendMessageError?: () => void;
}

export function CollabsTab({
  collabFilter,
  setCollabFilter,
  collabSearchQuery,
  setCollabSearchQuery,
  collabs,
  setCollabs,
  selectedCollabId,
  setSelectedCollabId,
  mobileChatViewActive,
  setMobileChatViewActive,
  replyMessage,
  setReplyMessage,
  isBrandTyping,
  handleSendMessage,
  handleToggleArchiveCollab,
  handleAcceptDeal,
  setShowDeliverableModal,
  handleTabChange,
  hasVerifiedSocial = true,
  sendMessageError,
  onClearSendMessageError,
}: CollabsTabProps) {
  const composerInputRef = React.useRef<HTMLInputElement | null>(null);
  const chatStreamRef = React.useRef<HTMLDivElement | null>(null);
  const [mobileViewportBox, setMobileViewportBox] = React.useState<{ height: number; offsetTop: number } | null>(null);
  const [localCollabSearch, setLocalCollabSearch] = React.useState(collabSearchQuery);
  const debouncedCollabSearch = useDebounce(localCollabSearch, 220);

  React.useEffect(() => {
    setLocalCollabSearch(collabSearchQuery);
  }, [collabSearchQuery]);

  React.useEffect(() => {
    if (debouncedCollabSearch !== collabSearchQuery) {
      setCollabSearchQuery(debouncedCollabSearch);
    }
  }, [debouncedCollabSearch, collabSearchQuery, setCollabSearchQuery]);

  const scrollChatToBottom = React.useCallback((smooth = false) => {
    const el = chatStreamRef.current;
    if (!el) return;
    if (smooth) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  React.useEffect(() => {
    scrollChatToBottom(false);
  }, [selectedCollabId, mobileChatViewActive, scrollChatToBottom]);

  React.useEffect(() => {
    scrollChatToBottom(true);
  }, [collabs, isBrandTyping, scrollChatToBottom]);

  React.useEffect(() => {
    if (typeof window === 'undefined' || !mobileChatViewActive) {
      setMobileViewportBox(null);
      return;
    }

    const isMobileWidth = window.innerWidth <= 768;
    if (!isMobileWidth) {
      setMobileViewportBox(null);
      return;
    }

    const updateViewport = () => {
      const vv = window.visualViewport;
      if (vv) {
        setMobileViewportBox({
          height: Math.round(vv.height),
          offsetTop: Math.round(vv.offsetTop),
        });
      } else {
        setMobileViewportBox({
          height: window.innerHeight,
          offsetTop: 0,
        });
      }
      requestAnimationFrame(() => scrollChatToBottom(false));
    };

    updateViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', updateViewport);
    vv?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);

    return () => {
      vv?.removeEventListener('resize', updateViewport);
      vv?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
    };
  }, [mobileChatViewActive, scrollChatToBottom]);

  const statusFilteredCount = collabs.filter(
    (c) => c.status.toLowerCase() === collabFilter
  ).length;

  React.useEffect(() => {
    if (statusFilteredCount === 0 && mobileChatViewActive) {
      setMobileChatViewActive(false);
    }
  }, [statusFilteredCount, mobileChatViewActive, setMobileChatViewActive]);

  const filteredThreads = collabs
    .filter((c) => c.status.toLowerCase() === collabFilter)
    .filter((c) => {
      if (!collabSearchQuery.trim()) return true;
      const q = collabSearchQuery.toLowerCase();
      return (
        c.campaignTitle.toLowerCase().includes(q) ||
        c.brandName.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q)
      );
    });

  const selectedCollab =
    filteredThreads.find((c) => c.id === selectedCollabId) ||
    filteredThreads[0] ||
    collabs.find((c) => c.id === selectedCollabId) ||
    collabs[0];

  const filterPills: Array<{ id: CollabFilter; label: string; count: number }> = [
    {
      id: 'awaiting',
      label: 'Awaiting',
      count: collabs.filter((c) => c.status === 'AWAITING').length,
    },
    {
      id: 'accepted',
      label: 'Active',
      count: collabs.filter((c) => c.status === 'ACCEPTED').length,
    },
    {
      id: 'rejected',
      label: 'Archived',
      count: collabs.filter((c) => c.status === 'REJECTED').length,
    },
  ];

  const statusMeta = (collab: CreatorCollab) => {
    if (collab.status === 'REJECTED') {
      return { label: 'Archived', color: '#64748B', bg: '#F1F5F9' };
    }
    if (collab.paymentProtected && collab.workApprovedByAdmin) {
      return { label: 'Approved · Payment Protected', color: '#059669', bg: '#ECFDF5' };
    }
    if (collab.status === 'ACCEPTED' || collab.creatorAcceptedBid) {
      const hasPendingWork = collab.messages?.some(
        (m) => m.type === 'DELIVERABLE' && m.deliverableMeta?.status === 'UNDER_REVIEW'
      );
      return hasPendingWork
        ? { label: 'Work Submitted · Awaiting Admin Approval', color: '#D97706', bg: '#FFFBEB' }
        : { label: 'Bid Accepted · Submit Deliverable', color: '#0052FF', bg: '#EFF6FF' };
    }
    if (collab.adminBidAllowed) {
      return { label: 'Bid Approved · Ready to Accept', color: '#059669', bg: '#ECFDF5' };
    }
    return { label: 'Awaiting Brand Approval', color: '#D97706', bg: '#FFFBEB' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      {/* SMS Inbox Header & Horizontal Glass Pill Switcher */}
      <div
        className={`collabs-top-filter-bar ${mobileChatViewActive ? 'hide-on-mobile-chat' : ''}`}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '14px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
          <h2
            style={{
              fontSize: '24px',
              fontWeight: 800,
              color: '#0F172A',
              letterSpacing: '-0.03em',
              margin: 0,
            }}
          >
            Messages
          </h2>
          {collabs.filter((c) => c.unreadCount > 0).length > 0 && (
            <span
              style={{
                fontSize: '11.5px',
                fontWeight: 700,
                color: '#0052FF',
              }}
            >
              {collabs.filter((c) => c.unreadCount > 0).length} unread
            </span>
          )}
        </div>

        {/* Unified SMS Filter Pills (Mobile + Desktop) */}
        <div
          className="collabs-filter-desktop-segmented"
          style={{
            alignItems: 'center',
            gap: '6px',
            backgroundColor: 'rgba(255, 255, 255, 0.72)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            padding: '4px',
            borderRadius: '9999px',
            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
          }}
        >
          {filterPills.map((pill) => {
            const isActive = collabFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setCollabFilter(pill.id)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '9999px',
                  fontSize: '12.5px',
                  fontWeight: isActive ? 700 : 500,
                  backgroundColor: isActive ? '#0052FF' : 'transparent',
                  color: isActive ? '#FFFFFF' : '#475569',
                  border: 'none',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.15s ease',
                  flex: '1 0 auto',
                  justifyContent: 'center',
                }}
              >
                <span>{pill.label}</span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    backgroundColor: isActive ? 'rgba(255, 255, 255, 0.22)' : '#F1F5F9',
                    color: isActive ? '#FFFFFF' : '#64748B',
                    padding: '1px 7px',
                    borderRadius: '9999px',
                  }}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty Filter State (Full-Height Balanced Layout, Zero Blank Void) */}
      {statusFilteredCount === 0 ? (
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '28px 20px',
            backgroundColor: '#FFFFFF',
            borderRadius: '22px',
            border: '1px solid rgba(241, 245, 249, 0.9)',
            boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
            overflowY: 'auto',
          }}
        >
          <div style={{ width: '100%', maxWidth: '400px', textAlign: 'center' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(0, 82, 255, 0.11) 0%, rgba(0, 82, 255, 0.03) 70%, transparent 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 14px auto',
                color: '#0052FF',
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#0F172A', margin: '0 0 6px 0' }}>
              {collabFilter === 'awaiting'
                ? 'No awaiting proposals'
                : collabFilter === 'accepted'
                ? 'No active deals yet'
                : 'No archived conversations'}
            </h3>
            <p style={{ fontSize: '13px', color: '#64748B', margin: '0 auto 18px auto', lineHeight: 1.5 }}>
              {hasVerifiedSocial
                ? 'Apply or message verified brands in the marketplace to chat directly with brand managers.'
                : 'Connect and verify at least one social media account to unlock direct brand messaging.'}
            </p>
            {!hasVerifiedSocial && (
              <button
                type="button"
                onClick={() => handleTabChange('social-media')}
                style={{
                  marginBottom: '18px',
                  padding: '10px 18px',
                  borderRadius: '9999px',
                  border: 'none',
                  backgroundColor: '#0052FF',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0, 82, 255, 0.22)',
                }}
              >
                Connect &amp; Verify Social Account →
              </button>
            )}

            {/* Quick Workflow Preview Rows */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px', textAlign: 'left' }}>
              {[
                {
                  title: 'Apply to matched campaigns',
                  desc: 'Submit your rate & timeline using an Application Hash',
                  color: '#0052FF',
                  bg: '#EFF6FF',
                  icon: (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  ),
                },
                {
                  title: 'Chat with brand leads',
                  desc: 'Discuss creative direction & deliverables in real time',
                  color: '#059669',
                  bg: '#ECFDF5',
                  icon: (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  ),
                },
                {
                  title: 'Submit drafts & unlock payouts',
                  desc: 'All milestone payments are 100% protected until release',
                  color: '#7C3AED',
                  bg: '#F5F3FF',
                  icon: (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <polyline points="9 12 11 14 15 10" />
                    </svg>
                  ),
                },
              ].map((step) => (
                <div
                  key={step.title}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: '14px',
                    backgroundColor: '#F8FAFC',
                  }}
                >
                  <div
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      backgroundColor: step.bg,
                      color: step.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {step.icon}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>{step.title}</div>
                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '1px' }}>{step.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => handleTabChange('marketplace')}
                style={{
                  backgroundColor: '#0052FF',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '9999px',
                  padding: '11px 22px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(0, 82, 255, 0.25)',
                }}
              >
                Explore Campaigns
              </button>

              {filterPills
                .filter((p) => p.id !== collabFilter && p.count > 0)
                .map((other) => (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => setCollabFilter(other.id)}
                    style={{
                      backgroundColor: '#F4F6F9',
                      color: '#0F172A',
                      border: 'none',
                      borderRadius: '9999px',
                      padding: '11px 16px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    View {other.label} ({other.count})
                  </button>
                ))}
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(300px, 360px) minmax(0, 1fr)',
            gap: '16px',
            alignItems: 'stretch',
            flex: 1,
            minHeight: 0,
            height: '100%',
            overflow: 'hidden',
          }}
          className={`collabs-grid-layout ${mobileChatViewActive ? 'mobile-chat-open' : ''}`}
        >
          {/* Left Panel: Clean SMS Conversation List */}
          <div
            className="collabs-left-sidebar"
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid rgba(241, 245, 249, 0.9)',
              borderRadius: '22px',
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              overflow: 'hidden',
              boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
            }}
          >
            {/* SMS Pill Search Bar */}
            <div style={{ padding: '14px 14px 10px', flexShrink: 0 }}>
              <div style={{ position: 'relative' }}>
                <svg
                  width="15"
                  height="15"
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
                  value={localCollabSearch}
                  onChange={(e) => setLocalCollabSearch(e.target.value)}
                  placeholder="Search"
                  style={{
                    width: '100%',
                    padding: '9px 14px 9px 38px',
                    fontSize: '16px',
                    border: 'none',
                    borderRadius: '9999px',
                    outline: 'none',
                    backgroundColor: '#F4F6F9',
                    color: '#0F172A',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Conversation Rows (Only Chatlist Scrolls) */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                touchAction: 'pan-y',
                padding: '2px 8px 10px',
              }}
            >
              {filteredThreads.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 16px', fontSize: '13px', color: '#94A3B8' }}>
                  No matching conversations
                </div>
              ) : (
                filteredThreads.map((thread, idx) => {
                  const isSelected = selectedCollab?.id === thread.id;
                  const lastMsg = thread.messages[thread.messages.length - 1];
                  const hasUnread = thread.unreadCount > 0;
                  const cleanBrand = String(thread.brandName || '').replace(/\s*\(Verified\)\s*/gi, '').trim();

                  return (
                    <div
                      key={thread.id}
                      onClick={() => {
                        setSelectedCollabId(thread.id);
                        setMobileChatViewActive(true);
                        if (thread.unreadCount > 0) {
                          setCollabs((prev) =>
                            prev.map((c) => (c.id === thread.id ? { ...c, unreadCount: 0 } : c))
                          );
                          fetch('/api/collabs', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'MARK_READ', threadId: thread.id }),
                          }).catch(() => {});
                        }
                      }}
                      style={{
                        padding: '12px 10px 12px 6px',
                        borderRadius: '16px',
                        cursor: 'pointer',
                        backgroundColor: isSelected ? 'rgba(0, 82, 255, 0.06)' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        transition: 'background-color 0.15s ease',
                        position: 'relative',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) e.currentTarget.style.backgroundColor = '#F8FAFC';
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                      }}
                    >
                      {/* Unread Dot Slot (Left Edge, like SMS/Messages) */}
                      <div style={{ width: '10px', display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
                        {hasUnread && (
                          <span
                            style={{
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              backgroundColor: '#0052FF',
                              display: 'block',
                            }}
                          />
                        )}
                      </div>

                      {/* Circular SMS Contact Avatar */}
                      <div style={{ position: 'relative', flexShrink: 0 }}>
                        <div
                          style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '50%',
                            background: 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)',
                            color: '#0052FF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '14.5px',
                            letterSpacing: '-0.02em',
                          }}
                        >
                          {thread.brandInitials || 'BR'}
                        </div>
                        {thread.status === 'ACCEPTED' && (
                          <span
                            title="Active Deal"
                            style={{
                              position: 'absolute',
                              right: '0px',
                              bottom: '0px',
                              width: '12px',
                              height: '12px',
                              borderRadius: '50%',
                              backgroundColor: '#10B981',
                              border: '2px solid #FFFFFF',
                            }}
                          />
                        )}
                      </div>

                      {/* 3-Line SMS Content + Inset Divider */}
                      <div
                        style={{
                          flex: 1,
                          minWidth: 0,
                          paddingBottom: idx < filteredThreads.length - 1 ? '10px' : '0',
                          marginBottom: idx < filteredThreads.length - 1 ? '-10px' : '0',
                          borderBottom: idx < filteredThreads.length - 1 ? '1px solid #F1F5F9' : 'none',
                        }}
                      >
                        {/* Row 1: Title + Timestamp + Disclosure Chevron */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '2px' }}>
                          <div
                            style={{
                              fontSize: '14px',
                              fontWeight: hasUnread ? 700 : 600,
                              color: '#0F172A',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              flex: 1,
                              minWidth: 0,
                            }}
                          >
                            {thread.campaignTitle}
                          </div>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0, color: '#94A3B8', fontSize: '11.5px' }}>
                            <span>{thread.appliedAt}</span>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="9 18 15 12 9 6" />
                            </svg>
                          </div>
                        </div>

                        {/* Row 2: Clean Brand & Rate Subtitle */}
                        <div style={{ fontSize: '12px', color: '#475569', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{cleanBrand}</span>
                          <span style={{ color: '#CBD5E1' }}>·</span>
                          <span style={{ fontWeight: 600, color: '#0052FF', flexShrink: 0 }}>{thread.proposedRate}</span>
                        </div>

                        {/* Row 3: SMS Message Snippet */}
                        {lastMsg && (
                          <p
                            style={{
                              fontSize: '12.5px',
                              color: hasUnread ? '#334155' : '#64748B',
                              fontWeight: hasUnread ? 500 : 400,
                              margin: 0,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              lineHeight: 1.35,
                            }}
                          >
                            {lastMsg.sender === 'CREATOR' ? 'You: ' : ''}{lastMsg.text}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Panel: Native SMS Conversation Thread */}
          {selectedCollab ? (
            <div
              className="collabs-right-studio"
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid rgba(241, 245, 249, 0.9)',
                borderRadius: '22px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                height: mobileChatViewActive && mobileViewportBox ? `${mobileViewportBox.height}px` : '100%',
                top: mobileChatViewActive && mobileViewportBox ? `${mobileViewportBox.offsetTop}px` : undefined,
                minHeight: 0,
                position: 'relative',
                boxShadow: '0 6px 24px rgba(15, 23, 42, 0.04)',
              }}
            >
              {/* Frosted SMS App Header */}
              <div
                style={{
                  padding: '12px 16px',
                  borderBottom: '1px solid #F1F5F9',
                  backgroundColor: 'rgba(255, 255, 255, 0.92)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexShrink: 0,
                  minHeight: '62px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                  <button
                    type="button"
                    onClick={() => setMobileChatViewActive(false)}
                    className="collabs-mobile-back-btn"
                    title="All messages"
                    aria-label="Back to messages"
                    style={{
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '34px',
                      height: '34px',
                      backgroundColor: '#F4F6F9',
                      color: '#0052FF',
                      borderRadius: '50%',
                      border: 'none',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>

                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)',
                      color: '#0052FF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '13.5px',
                      flexShrink: 0,
                    }}
                  >
                    {selectedCollab.brandInitials || 'BR'}
                  </div>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <h3
                        style={{
                          fontSize: '14.5px',
                          fontWeight: 700,
                          color: '#0F172A',
                          margin: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {selectedCollab.campaignTitle}
                      </h3>
                    </div>

                    <div style={{ fontSize: '11.5px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden', whiteSpace: 'nowrap', marginTop: '1px' }}>
                      <span style={{ color: statusMeta(selectedCollab).color, fontWeight: 600 }}>
                        {statusMeta(selectedCollab).label}
                      </span>
                      <span style={{ color: '#CBD5E1' }}>·</span>
                      <span style={{ fontWeight: 600, color: '#0052FF' }}>{selectedCollab.proposedRate}</span>
                    </div>
                  </div>
                </div>

                {/* Compact Thread Actions (Admin-Gated Bid & Work Workflow) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  {selectedCollab.status === 'AWAITING' && !selectedCollab.adminBidAllowed && (
                    <span
                      style={{
                        backgroundColor: '#FFFBEB',
                        color: '#B45309',
                        border: '1px solid #FDE68A',
                        borderRadius: '9999px',
                        padding: '6px 12px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Awaiting Brand Approval
                    </span>
                  )}

                  {selectedCollab.status === 'AWAITING' && selectedCollab.adminBidAllowed && (
                    <button
                      type="button"
                      onClick={() => handleAcceptDeal(selectedCollab.id)}
                      style={{
                        backgroundColor: '#059669',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '9999px',
                        padding: '7px 14px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Accept Bid</span>
                    </button>
                  )}

                  {selectedCollab.status === 'ACCEPTED' && selectedCollab.creatorAcceptedBid && !selectedCollab.workApprovedByAdmin && (
                    <button
                      type="button"
                      onClick={() => setShowDeliverableModal(true)}
                      style={{
                        backgroundColor: '#0052FF',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '9999px',
                        padding: '7px 14px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                      </svg>
                      <span>Submit Work</span>
                    </button>
                  )}

                  {selectedCollab.workApprovedByAdmin && selectedCollab.paymentProtected && (
                    <span
                      style={{
                        backgroundColor: '#ECFDF5',
                        color: '#059669',
                        border: '1px solid #A7F3D0',
                        borderRadius: '9999px',
                        padding: '6px 12px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Payment Protected
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleArchiveCollab(selectedCollab.id)}
                    title={selectedCollab.status === 'REJECTED' ? 'Restore conversation' : 'Archive conversation'}
                    aria-label={selectedCollab.status === 'REJECTED' ? 'Restore conversation' : 'Archive conversation'}
                    style={{
                      backgroundColor: '#F4F6F9',
                      color: '#64748B',
                      border: 'none',
                      borderRadius: '50%',
                      width: '34px',
                      height: '34px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="21 8 21 21 3 21 3 8" />
                      <rect x="1" y="3" width="22" height="5" />
                      <line x1="10" y1="12" x2="14" y2="12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Native SMS Chat Canvas (Only Chats Scroll) */}
              <div
                ref={chatStreamRef}
                style={{
                  padding: '16px 16px 12px',
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  overscrollBehavior: 'contain',
                  touchAction: 'pan-y',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  backgroundColor: '#FFFFFF',
                }}
              >
                {/* Clean Borderless SMS Timestamp Header & Live Stage Banner */}
                <div style={{ textAlign: 'center', margin: '2px 0 6px 0' }}>
                  <span style={{ fontSize: '11px', fontWeight: 500, color: '#94A3B8' }}>
                    {selectedCollab.brandName.replace(/\s*\(Verified\)\s*/gi, '')} · {selectedCollab.appliedAt}
                  </span>
                </div>

                {/* Honest Admin Approval & Payment Protection Status Notice */}
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '14px',
                    backgroundColor: selectedCollab.paymentProtected
                      ? '#ECFDF5'
                      : selectedCollab.adminBidAllowed
                      ? '#EFF6FF'
                      : '#F8FAFC',
                    fontSize: '12px',
                    color: selectedCollab.paymentProtected
                      ? '#065F46'
                      : selectedCollab.adminBidAllowed
                      ? '#1E40AF'
                      : '#475569',
                    textAlign: 'center',
                    lineHeight: 1.45,
                  }}
                >
                  {selectedCollab.paymentProtected && selectedCollab.workApprovedByAdmin
                    ? `Work approved by admin. Payment protection for ${selectedCollab.proposedRate} is now active.`
                    : selectedCollab.status === 'ACCEPTED' && selectedCollab.creatorAcceptedBid
                    ? selectedCollab.messages?.some((m) => m.type === 'DELIVERABLE' && m.deliverableMeta?.status === 'UNDER_REVIEW')
                      ? 'Deliverable submitted. Awaiting admin approval before payment protection goes ahead.'
                      : 'Bid accepted. Submit your deliverable work so admin can verify and activate payment protection.'
                    : selectedCollab.adminBidAllowed
                    ? 'Admin approved your bid! Tap Accept Bid above to start work.'
                    : 'Bid submitted and awaiting brand & admin approval before work can begin.'}
                </div>

                {selectedCollab.messages.map((msg: any, mIdx: number) => {
                  const isCreator = msg.sender === 'CREATOR';
                  const isLastMessage = mIdx === selectedCollab.messages.length - 1;

                  if (msg.type === 'SYSTEM' || msg.type === 'APPROVAL') {
                    return (
                      <div key={msg.id} style={{ textAlign: 'center', margin: '4px 0' }}>
                        <div
                          style={{
                            display: 'inline-block',
                            padding: '8px 14px',
                            borderRadius: '14px',
                            backgroundColor: msg.type === 'APPROVAL' ? '#EFF6FF' : '#F4F6F9',
                            color: msg.type === 'APPROVAL' ? '#1E40AF' : '#475569',
                            fontSize: '12px',
                            fontWeight: 500,
                            lineHeight: 1.4,
                            maxWidth: '88%',
                          }}
                        >
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  if (msg.type === 'ESCROW') {
                    return (
                      <div
                        key={msg.id}
                        style={{
                          backgroundColor: '#F8FAFC',
                          borderRadius: '18px',
                          padding: '12px 14px',
                          display: 'flex',
                          gap: '10px',
                          alignItems: 'center',
                        }}
                      >
                        <div
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            backgroundColor: '#ECFDF5',
                            color: '#059669',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                            <polyline points="9 12 11 14 15 10" />
                          </svg>
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>
                            Milestone Protected ({msg.escrowMeta?.amount || selectedCollab.proposedRate})
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                            {msg.text?.replace(/escrow/gi, 'milestone balance')}
                          </div>
                        </div>
                        <span style={{ fontSize: '10.5px', color: '#94A3B8', flexShrink: 0 }}>
                          {msg.date}
                        </span>
                      </div>
                    );
                  }

                  if (msg.type === 'DELIVERABLE') {
                    return (
                      <div
                        key={msg.id}
                        style={{
                          alignSelf: isCreator ? 'flex-end' : 'flex-start',
                          maxWidth: '80%',
                          backgroundColor: isCreator ? '#0052FF' : '#F1F5F9',
                          color: isCreator ? '#FFFFFF' : '#0F172A',
                          borderRadius: isCreator ? '20px 20px 6px 20px' : '20px 20px 20px 6px',
                          padding: '12px 15px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '4px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: isCreator ? '#DBEAFE' : '#0052FF', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                            </svg>
                            <span>Deliverable</span>
                          </span>
                          <span style={{ fontSize: '10.5px', color: isCreator ? 'rgba(255, 255, 255, 0.78)' : '#94A3B8' }}>{msg.date}</span>
                        </div>

                        <div style={{ fontSize: '13.5px', fontWeight: 700, marginBottom: '4px' }}>
                          {msg.deliverableMeta?.title || 'Deliverable Asset'}
                        </div>

                        {msg.deliverableMeta?.notes && (
                          <p style={{ fontSize: '12.5px', color: isCreator ? 'rgba(255, 255, 255, 0.92)' : '#475569', margin: '0 0 10px 0', lineHeight: 1.45 }}>
                            {msg.deliverableMeta.notes}
                          </p>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '8px', borderTop: isCreator ? '1px solid rgba(255, 255, 255, 0.18)' : '1px solid rgba(15, 23, 42, 0.08)' }}>
                          {msg.deliverableMeta?.url ? (
                            <a
                              href={msg.deliverableMeta.url}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                fontSize: '11.5px',
                                fontWeight: 700,
                                color: '#0052FF',
                                backgroundColor: '#FFFFFF',
                                padding: '5px 11px',
                                borderRadius: '9999px',
                                textDecoration: 'none',
                              }}
                            >
                              Open Asset ↗
                            </a>
                          ) : <div />}

                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 700,
                              color: isCreator
                                ? '#FFFFFF'
                                : msg.deliverableMeta?.status === 'APPROVED'
                                ? '#059669'
                                : msg.deliverableMeta?.status === 'REVISION_REQUESTED'
                                ? '#DC2626'
                                : '#0052FF',
                              backgroundColor: isCreator ? 'rgba(255, 255, 255, 0.22)' : '#FFFFFF',
                              padding: '3px 9px',
                              borderRadius: '9999px',
                            }}
                          >
                            {msg.deliverableMeta?.status === 'APPROVED'
                              ? 'Approved by Admin'
                              : msg.deliverableMeta?.status === 'REVISION_REQUESTED'
                              ? 'Revision Requested'
                              : 'Awaiting Admin Approval'}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      style={{
                        alignSelf: isCreator ? 'flex-end' : 'flex-start',
                        maxWidth: '78%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isCreator ? 'flex-end' : 'flex-start',
                      }}
                    >
                      {!isCreator && (
                        <span style={{ fontSize: '11px', fontWeight: 500, color: '#94A3B8', marginBottom: '3px', paddingLeft: '6px' }}>
                          {msg.senderName} · {msg.date}
                        </span>
                      )}

                      <div
                        style={{
                          backgroundColor: isCreator ? '#0052FF' : '#F1F5F9',
                          color: isCreator ? '#FFFFFF' : '#0F172A',
                          padding: '10px 14px',
                          borderRadius: isCreator ? '20px 20px 6px 20px' : '20px 20px 20px 6px',
                          fontSize: '13.5px',
                          lineHeight: 1.45,
                        }}
                      >
                        {msg.text}
                      </div>

                      {isCreator && isLastMessage && (
                        <span style={{ fontSize: '10.5px', color: '#94A3B8', marginTop: '3px', paddingRight: '4px' }}>
                          Delivered · {msg.date}
                        </span>
                      )}
                    </div>
                  );
                })}

                {isBrandTyping && (
                  <div style={{ alignSelf: 'flex-start' }}>
                    <div
                      style={{
                        backgroundColor: '#F1F5F9',
                        padding: '9px 14px',
                        borderRadius: '18px 18px 18px 6px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#94A3B8', display: 'inline-block' }} />
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#94A3B8', display: 'inline-block' }} />
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#94A3B8', display: 'inline-block' }} />
                    </div>
                  </div>
                )}
              </div>

              {sendMessageError && (
                <div
                  style={{
                    margin: '0 12px 6px 12px',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    backgroundColor: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#B91C1C',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <span>{sendMessageError}</span>
                  {onClearSendMessageError && (
                    <button
                      type="button"
                      onClick={onClearSendMessageError}
                      style={{ background: 'none', border: 'none', color: '#B91C1C', cursor: 'pointer', fontWeight: 700 }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              )}

              {/* Native SMS Pill Composer */}
              {!hasVerifiedSocial ? (
                <div
                  style={{
                    padding: '12px 16px max(14px, env(safe-area-inset-bottom, 0px))',
                    backgroundColor: '#EFF6FF',
                    borderTop: '1px solid #BFDBFE',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#1E3A8A' }}>
                    Connect and verify at least one social media account before messaging brands.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleTabChange('social-media')}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '9999px',
                      border: 'none',
                      backgroundColor: '#0052FF',
                      color: '#FFFFFF',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Verify Social Account →
                  </button>
                </div>
              ) : (
              <div
                style={{
                  padding: '8px 12px max(12px, env(safe-area-inset-bottom, 0px))',
                  backgroundColor: '#FFFFFF',
                  borderTop: '1px solid #F1F5F9',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexShrink: 0,
                }}
              >
                <button
                  type="button"
                  disabled={!selectedCollab.creatorAcceptedBid || selectedCollab.status !== 'ACCEPTED'}
                  onClick={() => {
                    if (selectedCollab.creatorAcceptedBid && selectedCollab.status === 'ACCEPTED') {
                      setShowDeliverableModal(true);
                    }
                  }}
                  title={
                    selectedCollab.creatorAcceptedBid && selectedCollab.status === 'ACCEPTED'
                      ? 'Submit work deliverable'
                      : 'Available after brand approves your bid and you accept it'
                  }
                  aria-label="Submit work deliverable"
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    border: 'none',
                    backgroundColor: '#F4F6F9',
                    color: selectedCollab.creatorAcceptedBid && selectedCollab.status === 'ACCEPTED' ? '#0052FF' : '#CBD5E1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: selectedCollab.creatorAcceptedBid && selectedCollab.status === 'ACCEPTED' ? 'pointer' : 'not-allowed',
                    flexShrink: 0,
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </button>

                <div
                  onClick={() => composerInputRef.current?.focus()}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '9999px',
                    padding: '4px 4px 4px 14px',
                    cursor: 'text',
                  }}
                >
                  <input
                    ref={composerInputRef}
                    type="text"
                    inputMode="text"
                    enterKeyHint="send"
                    autoComplete="off"
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    onFocus={() => {
                      setTimeout(() => scrollChatToBottom(true), 120);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder="Text Message..."
                    style={{
                      flex: 1,
                      padding: '6px 0',
                      border: 'none',
                      backgroundColor: 'transparent',
                      fontSize: '16px',
                      lineHeight: 1.35,
                      color: '#0F172A',
                      outline: 'none',
                      minWidth: 0,
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    aria-label="Send message"
                    style={{
                      backgroundColor: replyMessage.trim() ? '#0052FF' : '#CBD5E1',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '50%',
                      width: '32px',
                      height: '32px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      transition: 'background-color 0.15s ease',
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="19" x2="12" y2="5" />
                      <polyline points="5 12 12 5 19 12" />
                    </svg>
                  </button>
                </div>
              </div>
              )}
            </div>
          ) : (
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: '13.5px' }}>
              Select a conversation to start messaging
            </div>
          )}
        </div>
      )}
    </div>
  );
}
