'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useClerk } from '@clerk/nextjs';
import { AdminOverviewSkeleton } from '@/components/ui/Skeleton';
import { BroadcastsTab } from '@/components/admin/BroadcastsTab';
import {
  Users,
  Mail,
  ShieldAlert,
  Sparkles,
  Building2,
  Briefcase,
  CreditCard,
  Scale,
  ShieldCheck,
  FileText,
  Search,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  X,
  LogOut,
  ExternalLink,
  Sliders,
  DollarSign,
  TrendingUp,
  Activity,
  Check,
  ChevronRight,
  Filter,
  MessageSquare,
  Send
} from 'lucide-react';

interface AdminDashboardViewProps {
  initialUser: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
}

export function AdminDashboardView({ initialUser }: AdminDashboardViewProps) {
  const router = useRouter();
  const { signOut } = useClerk();

  // Active Navigation Tab
  const [activeTab, setActiveTab] = useState<
    'OVERVIEW' | 'USERS' | 'CREATORS' | 'ORGS' | 'CAMPAIGNS' | 'BRAND_INQUIRIES' | 'COLLABS' | 'FINANCIALS' | 'DISPUTES' | 'MODERATION' | 'SOCIAL_QUEUE' | 'BROADCASTS' | 'AUDIT'
  >('OVERVIEW');

  // Loading & Global States
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Tab Data States
  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [creators, setCreators] = useState<any[]>([]);
  const [orgs, setOrgs] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [brandInquiries, setBrandInquiries] = useState<any[]>([]);
  const [collabThreads, setCollabThreads] = useState<any[]>([]);
  const [selectedCollabId, setSelectedCollabId] = useState<string>('');
  const [adminReplyText, setAdminReplyText] = useState<string>('');
  const [collabActionLoading, setCollabActionLoading] = useState<boolean>(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [disputes, setDisputes] = useState<any[]>([]);
  const [moderation, setModeration] = useState<any[]>([]);
  const [socialQueue, setSocialQueue] = useState<any[]>([]);
  const [socialPendingCount, setSocialPendingCount] = useState<number>(0);
  const [socialReviewEdits, setSocialReviewEdits] = useState<Record<string, { followers?: string; er?: string; note?: string }>>({});
  const [socialActionLoadingId, setSocialActionLoadingId] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Search & Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [modalType, setModalType] = useState<string | null>(null);
  const [modalData, setModalData] = useState<any>(null);
  const [modalLoading, setModalLoading] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // -------------------------------------------------------------
  // Data Fetching Handlers
  // -------------------------------------------------------------
  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/overview');
      const data = await res.json();
      if (data.success) setOverview(data);
    } catch (e: any) {
      console.error(e);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users?search=${encodeURIComponent(searchTerm)}&role=${roleFilter}`);
      const data = await res.json();
      if (data.success) setUsers(data.users || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, roleFilter]);

  const fetchCreators = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/creators?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`);
      const data = await res.json();
      if (data.success) setCreators(data.creators || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter]);

  const fetchOrgs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/organizations?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`);
      const data = await res.json();
      if (data.success) setOrgs(data.organizations || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter]);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/campaigns?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`);
      const data = await res.json();
      if (data.success) setCampaigns(data.campaigns || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter]);

  const fetchBrandInquiries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/brand-inquiries?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`);
      const data = await res.json();
      if (data.success) setBrandInquiries(data.inquiries || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/transactions?status=${statusFilter}`);
      const data = await res.json();
      if (data.success) setTransactions(data.transactions || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  const fetchDisputes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/disputes?status=${statusFilter}`);
      const data = await res.json();
      if (data.success) setDisputes(data.disputes || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  const fetchModeration = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/moderation');
      const data = await res.json();
      if (data.success) setModeration(data.messages || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSocialQueue = useCallback(async (status = 'PENDING') => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/social-verifications?status=${encodeURIComponent(status)}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setSocialQueue(data.items || []);
        setSocialPendingCount(Number(data.pendingCount) || 0);
      }
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleReviewSocialBio = async (
    socialAccountId: string,
    decision: 'APPROVE' | 'REJECT'
  ) => {
    setSocialActionLoadingId(socialAccountId);
    try {
      const edits = socialReviewEdits[socialAccountId] || {};
      const followersNum = edits.followers ? Number(edits.followers) : undefined;
      const erNum = edits.er ? Number(edits.er) : undefined;
      const res = await fetch('/api/admin/social-verifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          socialAccountId,
          decision,
          followers: Number.isFinite(followersNum) ? followersNum : undefined,
          engagementRate: Number.isFinite(erNum) ? erNum : undefined,
          note: edits.note,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      showToast(
        decision === 'APPROVE'
          ? 'Creator channel approved and marked Bio Verified!'
          : 'Submission rejected'
      );
      await fetchSocialQueue('PENDING');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSocialActionLoadingId(null);
    }
  };

  const fetchCollabThreads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/collabs?search=${encodeURIComponent(searchTerm)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.success) {
        const list = data.threads || [];
        setCollabThreads(list);
        setSelectedCollabId((curr) => curr || list[0]?.id || '');
      }
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  const handleAdminCollabAction = async (
    action: 'SEND_ADMIN_MESSAGE' | 'ALLOW_BID_ACCEPTANCE' | 'APPROVE_WORK' | 'REQUEST_REVISION',
    threadId: string,
    text?: string
  ) => {
    if (!threadId) return;
    setCollabActionLoading(true);
    try {
      const res = await fetch('/api/admin/collabs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, threadId, text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      if (data.thread) {
        setCollabThreads((prev) => prev.map((t) => (t.id === data.thread.id ? data.thread : t)));
      }
      if (action === 'SEND_ADMIN_MESSAGE') setAdminReplyText('');
      showToast(
        action === 'ALLOW_BID_ACCEPTANCE'
          ? 'Creator can now accept this bid!'
          : action === 'APPROVE_WORK'
          ? 'Work approved & payment protection activated!'
          : action === 'REQUEST_REVISION'
          ? 'Revision feedback sent to creator'
          : 'Message sent to creator'
      );
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setCollabActionLoading(false);
    }
  };

  const fetchAuditLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/audit-logs');
      const data = await res.json();
      if (data.success) setAuditLogs(data.logs || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  // Sync active tab
  useEffect(() => {
    if (activeTab === 'OVERVIEW') fetchOverview();
    if (activeTab === 'USERS') fetchUsers();
    if (activeTab === 'CREATORS') fetchCreators();
    if (activeTab === 'ORGS') fetchOrgs();
    if (activeTab === 'CAMPAIGNS') fetchCampaigns();
    if (activeTab === 'BRAND_INQUIRIES') fetchBrandInquiries();
    if (activeTab === 'COLLABS') fetchCollabThreads();
    if (activeTab === 'FINANCIALS') fetchTransactions();
    if (activeTab === 'DISPUTES') fetchDisputes();
    if (activeTab === 'MODERATION') fetchModeration();
    if (activeTab === 'SOCIAL_QUEUE') fetchSocialQueue('PENDING');
    if (activeTab === 'AUDIT') fetchAuditLogs();
  }, [activeTab, fetchOverview, fetchUsers, fetchCreators, fetchOrgs, fetchCampaigns, fetchBrandInquiries, fetchCollabThreads, fetchTransactions, fetchDisputes, fetchModeration, fetchSocialQueue, fetchAuditLogs]);

  // Logout Handler
  const handleLogout = async () => {
    try {
      await signOut().catch(() => {});
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch (e) {
      router.push('/login');
    }
  };

  // -------------------------------------------------------------
  // CRUD Actions Execution
  // -------------------------------------------------------------
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    try {
      const isEdit = Boolean(modalData.id);
      const url = '/api/admin/users';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modalData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save user');

      showToast(`User ${isEdit ? 'updated' : 'created'} successfully!`);
      setModalType(null);
      fetchUsers();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!confirm('Are you sure you want to permanently delete this user and all associated records?')) return;
    try {
      const res = await fetch(`/api/admin/users?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete user');
      showToast('User deleted successfully');
      fetchUsers();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);

  const handleImpersonate = async (userId?: string, email?: string) => {
    if (!userId && !email) {
      showToast('No user identity provided for direct dashboard access', 'error');
      return;
    }
    const targetKey = userId || email || 'unknown';
    setImpersonatingId(targetKey);
    showToast('Initializing direct dashboard access...', 'success');
    try {
      const res = await fetch('/api/admin/impersonate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to access user dashboard');
      showToast(`Redirecting to ${data.targetUser?.name || 'user'} dashboard...`);
      window.location.href = data.redirectUrl || '/creator';
    } catch (err: any) {
      showToast(err.message, 'error');
      setImpersonatingId(null);
    }
  };

  const handleSaveCreator = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    try {
      const isEdit = Boolean(modalData.id);
      const url = '/api/admin/creators';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modalData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save creator');

      showToast(`Creator ${isEdit ? 'updated' : 'created'} successfully!`);
      setModalType(null);
      fetchCreators();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const handleDeleteCreator = async (id: string) => {
    if (!confirm('Are you sure you want to delete this creator profile?')) return;
    try {
      const res = await fetch(`/api/admin/creators?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete creator');
      showToast('Creator deleted successfully');
      fetchCreators();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    try {
      const isEdit = Boolean(modalData.id);
      const url = '/api/admin/organizations';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modalData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save organization');

      showToast(`Organization ${isEdit ? 'updated' : 'created'} successfully!`);
      setModalType(null);
      fetchOrgs();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const handleDeleteOrg = async (id: string) => {
    if (!confirm('Are you sure you want to delete this organization and brand profile?')) return;
    try {
      const res = await fetch(`/api/admin/organizations?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete organization');
      showToast('Organization deleted successfully');
      fetchOrgs();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const formatScopeText = (scope: any) =>
    Array.isArray(scope)
      ? scope.map((s: any) => `${s.title}: ${s.detail}`).join('\n')
      : '';
  const formatMilestonesText = (ms: any) =>
    Array.isArray(ms) ? ms.join('\n') : '';

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    try {
      const isEdit = Boolean(modalData.id);
      const url = '/api/admin/campaigns';
      const method = isEdit ? 'PATCH' : 'POST';

      const payload = {
        ...modalData,
        scopeOfWork:
          modalData.scopeOfWorkText !== undefined
            ? modalData.scopeOfWorkText
            : modalData.scopeOfWork,
        milestones:
          modalData.milestonesText !== undefined
            ? modalData.milestonesText
            : modalData.milestones,
        contentDirections: {
          tone: modalData.tone || modalData.contentDirections?.tone || '',
          videoSetup: modalData.videoSetup || modalData.contentDirections?.videoSetup || '',
          hashtags: modalData.hashtags || modalData.contentDirections?.hashtags || '',
          audio: modalData.audio || modalData.contentDirections?.audio || '',
        },
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save campaign');

      showToast(`Campaign ${isEdit ? 'updated' : 'created'} successfully!`);
      setModalType(null);
      fetchCampaigns();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    if (!confirm('Are you sure you want to delete this campaign?')) return;
    try {
      const res = await fetch(`/api/admin/campaigns?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete campaign');
      showToast('Campaign deleted successfully');
      fetchCampaigns();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateInquiryStatus = async (id: string, status: string) => {
    try {
      const res = await fetch('/api/brand-inquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update inquiry');
      showToast(`Inquiry marked as ${status}`);
      fetchBrandInquiries();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateTxStatus = async (id: string, newStatus: string) => {
    try {
      const res = await fetch('/api/admin/transactions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update transaction status');
      showToast(`Transaction marked as ${newStatus}`);
      fetchTransactions();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleResolveDispute = async (id: string, verdict: string, resolutionNotes: string) => {
    try {
      const res = await fetch('/api/admin/disputes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: verdict, resolutionNotes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to resolve dispute');
      showToast(`Dispute resolved with verdict: ${verdict}`);
      fetchDisputes();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleModerateMessage = async (id: string, action: 'DISMISS' | 'REDACT') => {
    try {
      const res = await fetch('/api/admin/moderation', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to moderate message');
      showToast(`Flagged message ${action === 'DISMISS' ? 'cleared' : 'redacted'}`);
      fetchModeration();
      fetchOverview();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', color: '#0F172A', display: 'flex', flexDirection: 'column' }}>
      {/* Toast Alert */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '24px',
          zIndex: 9999,
          background: toast.type === 'error' ? '#EF4444' : '#0052FF',
          color: '#FFFFFF',
          padding: '12px 20px',
          borderRadius: '12px',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2)',
          fontSize: '13.5px',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          animation: 'slideIn 0.25s ease',
        }}>
          {toast.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <span>{toast.message}</span>
        </div>
      )}

      <style>{`
        .tia-admin-nav-btn {
          background-color: #FFFFFF;
          border: 1px solid #E2E8F0;
          color: #334155;
          transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
        }
        .tia-admin-nav-btn:hover {
          background-color: #EFF6FF;
          border-color: #93C5FD;
          color: #0052FF;
          transform: translateY(-1px);
        }
        .tia-admin-nav-btn-active {
          background-color: #0052FF;
          border: 1px solid #0052FF;
          color: #FFFFFF;
          box-shadow: 0 4px 12px rgba(0, 82, 255, 0.22);
        }
        .tia-admin-refresh-btn:hover {
          border-color: #0052FF !important;
          color: #0052FF !important;
          background-color: #EFF6FF !important;
        }
        .tia-admin-signout-btn:hover {
          background-color: #FEE2E2 !important;
          border-color: #FCA5A5 !important;
        }
      `}</style>

      {/* TOP COMMAND BAR */}
      <header style={{
        background: '#FFFFFF',
        borderBottom: '1px solid #E2E8F0',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}>
        <div style={{
          maxWidth: '1600px',
          margin: '0 auto',
          padding: '12px clamp(16px, 3vw, 28px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: 0 }}>
            <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none', flexShrink: 0 }}>
              <img src="/logo-cropped.png" alt="TIA Logo" width={126} height={32} decoding="async" style={{ height: '32px', width: 'auto' }} />
            </Link>
            <div style={{ height: '24px', width: '1px', background: '#E2E8F0', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A', letterSpacing: '0.03em' }}>
                  GOVERNANCE &amp; COMMAND CENTER
                </span>
                <span style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  background: '#EFF6FF',
                  color: '#0052FF',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  border: '1px solid #BFDBFE',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#0052FF', animation: 'pulse 1.5s infinite' }} />
                  LIVE PRODUCTION
                </span>
              </div>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                The Influencer&apos;s Agency • Full Relational Control &amp; Settlement System
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
            <div className="admin-pooler-badge" style={{
              background: '#ECFDF5',
              border: '1px solid #A7F3D0',
              borderRadius: '10px',
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              fontSize: '12px',
              color: '#065F46',
            }}>
              <ShieldCheck size={14} color="#059669" />
              <span>Supabase Pooler: <strong>Connected</strong></span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="admin-user-details" style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>{initialUser.name || 'TIA Administrator'}</div>
                <div style={{ fontSize: '11px', color: '#0052FF', fontWeight: 700 }}>{initialUser.role}</div>
              </div>
              <button
                onClick={handleLogout}
                className="tia-admin-signout-btn"
                style={{
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#DC2626',
                  padding: '8px 13px',
                  borderRadius: '10px',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* SECONDARY BUTTON NAVIGATION */}
      <nav
        aria-label="Admin sections"
        style={{
          background: '#F8FAFC',
          borderBottom: '1px solid #E2E8F0',
        }}
      >
        <div style={{
          maxWidth: '1600px',
          margin: '0 auto',
          padding: '12px clamp(16px, 3vw, 28px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', flex: '1 1 auto' }}>
            {[
              { id: 'OVERVIEW', label: 'Platform Pulse', icon: Activity },
              { id: 'USERS', label: 'Users', icon: Users, count: overview?.stats?.userCount },
              { id: 'CREATORS', label: 'Verified Creators', icon: Sparkles, count: overview?.stats?.creatorCount },
              { id: 'ORGS', label: 'Brands & Orgs', icon: Building2, count: overview?.stats?.orgCount },
              { id: 'CAMPAIGNS', label: 'Campaigns', icon: Briefcase, count: overview?.stats?.campaignCount },
              { id: 'BRAND_INQUIRIES', label: 'Brand Requests', icon: Building2, count: brandInquiries.filter((i) => i.status === 'NEW').length },
              { id: 'COLLABS', label: 'Messages & Approvals', icon: MessageSquare, count: collabThreads.filter((t) => (t.unreadByAdmin || 0) > 0 || !t.adminBidAllowed || (t.milestoneStage === 3 && !t.workApprovedByAdmin)).length },
              { id: 'FINANCIALS', label: 'Protection & Financials', icon: CreditCard },
              { id: 'DISPUTES', label: 'Disputes & Governance', icon: Scale, count: overview?.stats?.disputeCount, badgeColor: '#EF4444' },
              { id: 'MODERATION', label: 'Moderation Queue', icon: ShieldAlert, count: overview?.stats?.flaggedCount, badgeColor: '#F59E0B' },
              { id: 'SOCIAL_QUEUE', label: 'Bio Verification Queue', icon: ShieldCheck, count: socialPendingCount, badgeColor: '#F59E0B' },
              { id: 'BROADCASTS', label: 'Broadcasts', icon: Mail },
              { id: 'AUDIT', label: 'System Audit Log', icon: FileText },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id as any);
                    setSearchTerm('');
                    setStatusFilter('ALL');
                    setRoleFilter('ALL');
                  }}
                  className={active ? 'tia-admin-nav-btn-active' : 'tia-admin-nav-btn'}
                  style={{
                    borderRadius: '10px',
                    padding: '8px 13px',
                    fontSize: '12.5px',
                    fontWeight: active ? 700 : 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Icon size={15} color={active ? '#FFFFFF' : '#64748B'} />
                  <span>{item.label}</span>
                  {item.count !== undefined && item.count !== null && item.count > 0 && (
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      background: active
                        ? 'rgba(255, 255, 255, 0.22)'
                        : (item.badgeColor || '#EFF6FF'),
                      color: active
                        ? '#FFFFFF'
                        : (item.badgeColor ? '#FFFFFF' : '#0052FF'),
                      padding: '1px 7px',
                      borderRadius: '9999px',
                    }}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginLeft: 'auto', flexShrink: 0 }}>
            <button
              type="button"
              className="tia-admin-refresh-btn"
              onClick={() => {
                if (activeTab === 'OVERVIEW') fetchOverview();
                if (activeTab === 'USERS') fetchUsers();
                if (activeTab === 'CREATORS') fetchCreators();
                if (activeTab === 'ORGS') fetchOrgs();
                if (activeTab === 'CAMPAIGNS') fetchCampaigns();
                if (activeTab === 'BRAND_INQUIRIES') fetchBrandInquiries();
                if (activeTab === 'FINANCIALS') fetchTransactions();
                if (activeTab === 'DISPUTES') fetchDisputes();
                if (activeTab === 'MODERATION') fetchModeration();
                if (activeTab === 'SOCIAL_QUEUE') fetchSocialQueue('PENDING');
                if (activeTab === 'AUDIT') fetchAuditLogs();
                showToast('Data refreshed');
              }}
              style={{
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '10px',
                padding: '8px 14px',
                fontSize: '12.5px',
                fontWeight: 700,
                color: '#334155',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </nav>

      {/* MAIN CONTENT REGION */}
      <main className="admin-main-container">
        {/* =========================================================
            TAB 1: OVERVIEW & PLATFORM PULSE
           ========================================================= */}
        {activeTab === 'OVERVIEW' && (
          <div>
            <div style={{ marginBottom: '24px' }}>
              <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0F172A', margin: 0 }}>Executive Platform Pulse</h1>
              <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>
                Real-time financial volume, active milestone protection balances, settlement commission, and entity health.
              </p>
            </div>

            {loading && !overview ? (
              <AdminOverviewSkeleton />
            ) : (
            <>
            {/* KPI Cards Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '28px' }}>
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Gross Platform Volume</span>
                  <div style={{ background: '#EFF6FF', padding: '8px', borderRadius: '10px' }}><DollarSign size={18} color="#0052FF" /></div>
                </div>
                <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '12px', color: '#0F172A' }}>
                  ₹{((overview?.stats?.totalVolumeMinor || 0) / 100).toLocaleString('en-IN')}
                </div>
                <div style={{ fontSize: '11.5px', color: '#059669', fontWeight: 600, marginTop: '4px' }}>
                  100% Payment-protected contracts
                </div>
              </div>

              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>TIA Commission Earned (5%)</span>
                  <div style={{ background: '#ECFDF5', padding: '8px', borderRadius: '10px' }}><TrendingUp size={18} color="#059669" /></div>
                </div>
                <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '12px', color: '#059669' }}>
                  ₹{((overview?.stats?.totalCommissionMinor || 0) / 100).toLocaleString('en-IN')}
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '4px' }}>
                  Auto-settled upon deliverable approval
                </div>
              </div>

              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Protected Milestone Balance</span>
                  <div style={{ background: '#FEF3C7', padding: '8px', borderRadius: '10px' }}><CreditCard size={18} color="#D97706" /></div>
                </div>
                <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '12px', color: '#D97706' }}>
                  ₹{((overview?.stats?.escrowLockedMinor || 0) / 100).toLocaleString('en-IN')}
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '4px' }}>
                  Secured pending campaign milestone approvals
                </div>
              </div>

              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Total Registered Users</span>
                  <div style={{ background: '#F1F5F9', padding: '8px', borderRadius: '10px' }}><Users size={18} color="#475569" /></div>
                </div>
                <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '12px', color: '#0F172A' }}>
                  {overview?.stats?.userCount || 0}
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '4px' }}>
                  {overview?.stats?.creatorCount || 0} Creators • {overview?.stats?.orgCount || 0} Brands
                </div>
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '14px',
              padding: '16px 20px',
              marginBottom: '28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
            }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>Quick Operational Actions:</span>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => {
                    setModalData({ email: '', name: '', role: 'CREATOR', country: 'India', password: '', emailVerified: true });
                    setModalType('USER');
                  }}
                  style={{
                    background: '#0052FF',
                    color: '#FFFFFF',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Plus size={14} /> New User
                </button>

                <button
                  onClick={() => {
                    setModalData({ name: '', legalName: '', businessCategory: 'Consumer Tech', country: 'India', verificationStatus: 'VERIFIED' });
                    setModalType('ORG');
                  }}
                  style={{
                    background: '#0F172A',
                    color: '#FFFFFF',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Building2 size={14} /> New Brand / Org
                </button>

                <button
                  onClick={() => {
                    setModalData({ title: '', description: '', budget: '50000', category: 'Tech & Gadgets', objective: 'AWARENESS', status: 'PUBLISHED', organizationId: orgs[0]?.id || '' });
                    setModalType('CAMPAIGN');
                  }}
                  style={{
                    background: '#10B981',
                    color: '#FFFFFF',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Briefcase size={14} /> New Campaign
                </button>

                <button
                  onClick={() => {
                    setModalData({ grossAmount: '10000', type: 'BONUS_PAYOUT', status: 'SETTLED', description: 'Administrative settlement' });
                    setModalType('TRANSACTION');
                  }}
                  style={{
                    background: '#6366F1',
                    color: '#FFFFFF',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <CreditCard size={14} /> Record Manual Settlement
                </button>
              </div>
            </div>

            {/* Split Grids: Recent Logins & Security Audit */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: '20px' }}>
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>Recent User Registrations</h3>
                  <button onClick={() => setActiveTab('USERS')} style={{ background: 'none', border: 'none', color: '#0052FF', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>View All →</button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(overview?.recentUsers || []).map((u: any) => (
                    <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: '#F8FAFC', borderRadius: '8px' }}>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>{u.name}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748B' }}>{u.email}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, background: '#EFF6FF', color: '#0052FF', padding: '2px 8px', borderRadius: '6px' }}>
                          {u.role}
                        </span>
                        <button
                          onClick={() => handleImpersonate(u.id, u.email)}
                          disabled={impersonatingId === u.id}
                          title="Direct Access to User Dashboard"
                          style={{
                            background: '#FFFFFF',
                            border: '1px solid #CBD5E1',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '11px',
                            fontWeight: 600,
                            color: '#0F172A',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <ExternalLink size={11} />
                          {impersonatingId === u.id ? 'Loading...' : 'Access'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>Live Security &amp; Audit Trail</h3>
                  <button onClick={() => setActiveTab('AUDIT')} style={{ background: 'none', border: 'none', color: '#0052FF', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>View Full Stream →</button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(overview?.recentLogs || []).map((log: any) => (
                    <div key={log.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: '#F8FAFC', borderRadius: '8px' }}>
                      <div>
                        <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>{log.action}</div>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>{log.entityType} • {new Date(log.createdAt).toLocaleTimeString()}</div>
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: 600, background: '#E2E8F0', color: '#475569', padding: '2px 8px', borderRadius: '6px' }}>
                        {log.userRole || 'SYSTEM'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            </>
            )}
          </div>
        )}

        {/* =========================================================
            TAB 2: USERS MANAGEMENT (CRUD)
           ========================================================= */}
        {activeTab === 'USERS' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Platform Users &amp; Identities</h1>
                <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>Manage roles, credentials, verification statuses, and account lifetimes.</p>
              </div>
              <button
                onClick={() => {
                  setModalData({ email: '', name: '', role: 'CREATOR', country: 'India', password: '', emailVerified: true });
                  setModalType('USER');
                }}
                style={{
                  background: '#0052FF',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                }}
              >
                <Plus size={16} /> Add User
              </button>
            </div>

            {/* Filter Bar */}
            <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '6px 12px', flex: 1, minWidth: '220px' }}>
                <Search size={16} color="#64748B" />
                <input
                  type="text"
                  placeholder="Search by name, email, or user ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ border: 'none', outline: 'none', width: '100%', fontSize: '13px' }}
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '6px 12px', fontSize: '13px', fontWeight: 600 }}
              >
                <option value="ALL">All Roles</option>
                <option value="CREATOR">CREATOR</option>
                <option value="BRAND_ADMIN">BRAND_ADMIN</option>
                <option value="BRAND_USER">BRAND_USER</option>
                <option value="TIA_SUPER_ADMIN">TIA_SUPER_ADMIN</option>
                <option value="TIA_SUPPORT">TIA_SUPPORT</option>
                <option value="TIA_FINANCE">TIA_FINANCE</option>
              </select>
            </div>

            {/* Table */}
            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>User / Identity</th>
                    <th style={{ padding: '14px 16px' }}>Assigned Role</th>
                    <th style={{ padding: '14px 16px' }}>Email Verified</th>
                    <th style={{ padding: '14px 16px' }}>Profile Linkage</th>
                    <th style={{ padding: '14px 16px' }}>Registered</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{u.name}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748B' }}>{u.email}</div>
                        <div style={{ fontSize: '10.5px', color: '#94A3B8', fontFamily: 'monospace' }}>{u.id}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: u.role.startsWith('TIA_') ? '#FEF2F2' : u.role.startsWith('BRAND_') ? '#F0FDF4' : '#EFF6FF',
                          color: u.role.startsWith('TIA_') ? '#DC2626' : u.role.startsWith('BRAND_') ? '#16A34A' : '#0052FF',
                        }}>
                          {u.role}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {u.emailVerified ? (
                          <span style={{ color: '#059669', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600, fontSize: '12px' }}>
                            <CheckCircle2 size={14} /> Verified
                          </span>
                        ) : (
                          <span style={{ color: '#D97706', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600, fontSize: '12px' }}>
                            <AlertTriangle size={14} /> Pending
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '12px', color: '#475569' }}>
                        {u.creatorProfile ? (
                          <span style={{ color: '#0052FF', fontWeight: 600 }}>Creator: @{u.creatorProfile.username}</span>
                        ) : u.orgMemberships?.length > 0 ? (
                          <span style={{ color: '#16A34A', fontWeight: 600 }}>Brand: {u.orgMemberships[0]?.organization?.name}</span>
                        ) : (
                          <span style={{ color: '#94A3B8' }}>Unattached</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '12px', color: '#64748B' }}>
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            onClick={() => handleImpersonate(u.id, u.email)}
                            disabled={impersonatingId === u.id}
                            title="Direct Access to User Dashboard"
                            style={{
                              background: '#EFF6FF',
                              border: '1px solid #BFDBFE',
                              padding: '6px 10px',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              color: '#1D4ED8',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '12px',
                              fontWeight: 600,
                            }}
                          >
                            <ExternalLink size={12} />
                            <span>{impersonatingId === u.id ? 'Accessing...' : 'Access'}</span>
                          </button>
                          <button
                            onClick={() => {
                              setModalData({ id: u.id, name: u.name, email: u.email, role: u.role, country: u.country || 'India', emailVerified: u.emailVerified });
                              setModalType('USER');
                            }}
                            title="Edit User"
                            style={{ background: '#F1F5F9', border: 'none', padding: '6px', borderRadius: '6px', cursor: 'pointer', color: '#334155' }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u.id)}
                            title="Delete User"
                            style={{ background: '#FEE2E2', border: 'none', padding: '6px', borderRadius: '6px', cursor: 'pointer', color: '#DC2626' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && !loading && (
                    <tr>
                      <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        No users match the selected query.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 3: CREATORS MANAGEMENT (CRUD & SCORES OVERRIDE)
           ========================================================= */}
        {activeTab === 'CREATORS' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Creator Portfolios &amp; Trust Matrix</h1>
                <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>Adjust Intelligence Scores, BotShield verification badges, and commercial availability.</p>
              </div>
              <button
                onClick={() => {
                  setModalData({ displayName: '', username: '', bio: '', country: 'India', verificationStatus: 'VERIFIED_CREATOR', userId: users[0]?.id || '' });
                  setModalType('CREATOR');
                }}
                style={{
                  background: '#0052FF',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                }}
              >
                <Plus size={16} /> Link Creator
              </button>
            </div>

            {/* Filter Bar */}
            <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '6px 12px', flex: 1, minWidth: '220px' }}>
                <Search size={16} color="#64748B" />
                <input
                  type="text"
                  placeholder="Search by display name, @handle, or account email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ border: 'none', outline: 'none', width: '100%', fontSize: '13px' }}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '6px 12px', fontSize: '13px', fontWeight: 600 }}
              >
                <option value="ALL">All Verification Tiers</option>
                <option value="VERIFIED_CREATOR">VERIFIED_CREATOR</option>
                <option value="IDENTITY_VERIFIED">IDENTITY_VERIFIED</option>
                <option value="EMAIL_VERIFIED">EMAIL_VERIFIED</option>
                <option value="UNVERIFIED">UNVERIFIED</option>
              </select>
            </div>

            {/* Table */}
            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>Creator / Handle</th>
                    <th style={{ padding: '14px 16px' }}>Verification Status</th>
                    <th style={{ padding: '14px 16px' }}>Intelligence Score</th>
                    <th style={{ padding: '14px 16px' }}>Reputation / Safety</th>
                    <th style={{ padding: '14px 16px' }}>Availability</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {creators.map((c) => (
                    <tr key={c.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{c.displayName}</div>
                        <div style={{ fontSize: '12px', color: '#0052FF', fontWeight: 600 }}>@{c.username}</div>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>User: {c.user?.email}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: c.verificationStatus === 'VERIFIED_CREATOR' ? '#ECFDF5' : '#EFF6FF',
                          color: c.verificationStatus === 'VERIFIED_CREATOR' ? '#059669' : '#0052FF',
                        }}>
                          {c.verificationStatus}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 800, fontSize: '14px', color: '#0052FF' }}>{c.intelligenceScore}/100</span>
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontSize: '12px' }}>
                          Rep: <strong>{c.reputationScore}%</strong> • Safety: <strong>{c.brandSafetyScore}%</strong>
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: c.availabilityStatus === 'AVAILABLE' ? '#F0FDF4' : '#FEF2F2',
                          color: c.availabilityStatus === 'AVAILABLE' ? '#16A34A' : '#DC2626',
                        }}>
                          {c.availabilityStatus}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            onClick={() => handleImpersonate(c.userId, c.user?.email)}
                            disabled={impersonatingId === c.userId}
                            title="Direct Access to Creator Dashboard"
                            style={{
                              background: '#EFF6FF',
                              border: '1px solid #BFDBFE',
                              padding: '6px 10px',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              color: '#1D4ED8',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '12px',
                              fontWeight: 600,
                            }}
                          >
                            <ExternalLink size={12} />
                            <span>{impersonatingId === c.userId ? 'Accessing...' : 'View Portal'}</span>
                          </button>
                          <button
                            onClick={() => {
                              setModalData(c);
                              setModalType('CREATOR');
                            }}
                            title="Edit Creator & Scores"
                            style={{ background: '#F1F5F9', border: 'none', padding: '6px', borderRadius: '6px', cursor: 'pointer', color: '#334155' }}
                          >
                            <Sliders size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteCreator(c.id)}
                            title="Delete Creator Profile"
                            style={{ background: '#FEE2E2', border: 'none', padding: '6px', borderRadius: '6px', cursor: 'pointer', color: '#DC2626' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {creators.length === 0 && !loading && (
                    <tr>
                      <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        No creators found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 4: BRANDS & ORGANIZATIONS (CRUD)
           ========================================================= */}
        {activeTab === 'ORGS' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Brands &amp; Enterprise Organizations</h1>
                <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>Review enterprise verification, legal entities, member tiers, and payment reliability.</p>
              </div>
              <button
                onClick={() => {
                  setModalData({ name: '', legalName: '', businessCategory: 'Fashion & Lifestyle', country: 'India', verificationStatus: 'VERIFIED' });
                  setModalType('ORG');
                }}
                style={{
                  background: '#0052FF',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                }}
              >
                <Plus size={16} /> New Organization
              </button>
            </div>

            {/* Table */}
            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>Organization / Legal Entity</th>
                    <th style={{ padding: '14px 16px' }}>Category / Industry</th>
                    <th style={{ padding: '14px 16px' }}>Verification Status</th>
                    <th style={{ padding: '14px 16px' }}>Payment Score</th>
                    <th style={{ padding: '14px 16px' }}>Active Campaigns</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orgs.map((o) => (
                    <tr key={o.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{o.name}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748B' }}>{o.legalName || 'Unregistered Legal Name'}</div>
                      </td>
                      <td style={{ padding: '14px 16px', color: '#475569' }}>
                        {o.businessCategory || 'General'}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: o.verificationStatus === 'VERIFIED' ? '#ECFDF5' : '#EFF6FF',
                          color: o.verificationStatus === 'VERIFIED' ? '#059669' : '#0052FF',
                        }}>
                          {o.verificationStatus}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <strong style={{ color: '#059669' }}>{o.paymentReliabilityScore}%</strong>
                      </td>
                      <td style={{ padding: '14px 16px', color: '#0F172A', fontWeight: 600 }}>
                        {o._count?.campaigns || 0} campaigns
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          {o.members?.[0]?.user && (
                            <button
                              onClick={() => handleImpersonate(o.members[0].user.id, o.members[0].user.email)}
                              disabled={impersonatingId === o.members[0].user.id}
                              title={`Direct Access to ${o.name} Brand Portal`}
                              style={{
                                background: '#EFF6FF',
                                border: '1px solid #BFDBFE',
                                padding: '6px 10px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                color: '#1D4ED8',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '12px',
                                fontWeight: 600,
                              }}
                            >
                              <ExternalLink size={12} />
                              <span>{impersonatingId === o.members[0].user.id ? 'Accessing...' : 'Brand Portal'}</span>
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setModalData(o);
                              setModalType('ORG');
                            }}
                            title="Edit Organization"
                            style={{ background: '#F1F5F9', border: 'none', padding: '6px', borderRadius: '6px', cursor: 'pointer', color: '#334155' }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteOrg(o.id)}
                            title="Delete Organization"
                            style={{ background: '#FEE2E2', border: 'none', padding: '6px', borderRadius: '6px', cursor: 'pointer', color: '#DC2626' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {orgs.length === 0 && !loading && (
                    <tr>
                      <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        No organizations found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 5: CAMPAIGNS & DELIVERABLES (CRUD)
           ========================================================= */}
        {activeTab === 'CAMPAIGNS' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>
                  Campaigns &amp; Deal Flow ({campaigns.length})
                </h1>
                <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>
                  Edit deliverables, rates, categories, timelines, and lifecycle statuses across all marketplace and brand campaigns.
                </p>
              </div>
              <button
                onClick={() => {
                  setModalData({
                    title: '',
                    brandName: 'Verified TIA Brand Partner',
                    description: '',
                    budget: '12000',
                    currency: 'INR',
                    payType: 'Fixed Pay',
                    commercialType: 'FLAT_FEE',
                    deliverablesSummary: '1 Reel • 2 Stories',
                    category: 'Lifestyle',
                    categories: 'Lifestyle, Technology',
                    socials: 'INSTAGRAM, YOUTUBE',
                    country: 'India',
                    language: 'Hindi / English',
                    projectTimeline: 'Jan 5 – Jan 20, 2027',
                    applyBy: 'Dec 30, 2026',
                    minFollowers: 1000,
                    minReach: 5000,
                    bannerImage: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=600&q=80',
                    scopeOfWorkText: 'Main Deliverable: Create authentic short-form video showcasing key product features and CTA.',
                    milestonesText: '1. Concept & hook check\n2. Rough cut review\n3. Final live publication',
                    tone: 'Authentic, clear, and audience-first.',
                    videoSetup: 'Clean natural daylight with sharp product focus.',
                    hashtags: '#TIACollab #VerifiedPartner #Ad',
                    audio: 'Clear voiceover with subtle background music.',
                    objective: 'AWARENESS',
                    status: 'PUBLISHED',
                    organizationId: orgs[0]?.id || '',
                  });
                  setModalType('CAMPAIGN');
                }}
                style={{
                  background: '#0052FF',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                }}
              >
                <Plus size={16} /> New Campaign
              </button>
            </div>

            {/* Search & Lifecycle Filter Bar */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: '1 1 260px' }}>
                <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search campaigns by title, brand, category, or country..."
                  style={{
                    width: '100%',
                    padding: '9px 12px 9px 36px',
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '13px',
                    background: '#FFFFFF',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: '1px solid #E2E8F0',
                  fontSize: '13px',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  fontWeight: 600,
                }}
              >
                <option value="ALL">All Statuses</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="ACCEPTING_APPLICATIONS">ACCEPTING_APPLICATIONS</option>
                <option value="DRAFT">DRAFT (Hidden)</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>

            {/* Table */}
            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>Campaign &amp; Deliverables</th>
                    <th style={{ padding: '14px 16px' }}>Hosting Brand</th>
                    <th style={{ padding: '14px 16px' }}>Budget (Gross)</th>
                    <th style={{ padding: '14px 16px' }}>Status &amp; Region</th>
                    <th style={{ padding: '14px 16px' }}>Activity</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((camp) => (
                    <tr key={camp.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px', maxWidth: '340px' }}>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{camp.title}</div>
                        <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                          {camp.deliverablesSummary || '1 Reel • 2 Stories'}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                          {Array.isArray(camp.categories) ? camp.categories.join(', ') : camp.category} • {camp.objective}
                        </div>
                        <div style={{ fontSize: '11px', color: '#0052FF', fontWeight: 600, marginTop: '2px' }}>
                          {camp.requirementLabel || `Min ${camp.minFollowers || 1000} Followers · ${camp.minReach || 5000} Reach`}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px', color: '#475569' }}>
                        <div>{camp.brandName || camp.organization?.name || 'Verified TIA Partner'}</div>
                        <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>{camp.id}</div>
                      </td>
                      <td style={{ padding: '14px 16px', fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap' }}>
                        <div>{camp.payoutAmount || `₹${(camp.budget / 100).toLocaleString('en-IN')}`}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 500 }}>{camp.payType || 'Fixed Pay'}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: camp.status === 'PUBLISHED' || camp.status === 'ACCEPTING_APPLICATIONS' || camp.status === 'IN_PROGRESS' ? '#ECFDF5' : '#F1F5F9',
                          color: camp.status === 'PUBLISHED' || camp.status === 'ACCEPTING_APPLICATIONS' || camp.status === 'IN_PROGRESS' ? '#059669' : '#475569',
                        }}>
                          {camp.status}
                        </span>
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '4px' }}>
                          {camp.country || 'India'}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '12px', color: '#64748B' }}>
                        {camp._count?.contracts || 0} active • {camp._count?.deliverableItems || 0} items
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            onClick={() => {
                              setModalData({
                                ...camp,
                                budget: camp.budgetMajor ?? Math.round((camp.budget || 0) / 100),
                                currency: camp.currency || 'INR',
                                minFollowers: camp.minFollowers ?? 1000,
                                minReach: camp.minReach ?? 5000,
                                categories: Array.isArray(camp.categories) ? camp.categories.join(', ') : (camp.category || ''),
                                socials: Array.isArray(camp.socials) ? camp.socials.join(', ') : 'INSTAGRAM, YOUTUBE',
                                scopeOfWorkText: formatScopeText(camp.scopeOfWork),
                                milestonesText: formatMilestonesText(camp.milestones),
                                tone: camp.contentDirections?.tone || '',
                                videoSetup: camp.contentDirections?.videoSetup || '',
                                hashtags: camp.contentDirections?.hashtags || '',
                                audio: camp.contentDirections?.audio || '',
                              });
                              setModalType('CAMPAIGN');
                            }}
                            title="Edit Campaign Details"
                            style={{ background: '#F1F5F9', border: 'none', padding: '6px', borderRadius: '6px', cursor: 'pointer', color: '#334155' }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteCampaign(camp.id)}
                            title="Delete Campaign"
                            style={{ background: '#FEE2E2', border: 'none', padding: '6px', borderRadius: '6px', cursor: 'pointer', color: '#DC2626' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {campaigns.length === 0 && !loading && (
                    <tr>
                      <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        No campaigns found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 5B: BRAND LISTING REQUESTS
           ========================================================= */}
        {activeTab === 'BRAND_INQUIRIES' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>
                  Brand Campaign Listing Requests ({brandInquiries.length})
                </h1>
                <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>
                  Review inbound requests from brands, reach out via email or WhatsApp, and publish their campaigns directly to Creator Marketplace.
                </p>
              </div>
              <a
                href="/brand-listing"
                target="_blank"
                rel="noreferrer"
                style={{
                  background: '#EFF6FF',
                  color: '#0052FF',
                  border: '1px solid #BFDBFE',
                  padding: '9px 14px',
                  borderRadius: '10px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>Open Public Form</span>
                <ExternalLink size={14} />
              </a>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: '1 1 260px' }}>
                <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by brand, contact, email, or reference code..."
                  style={{
                    width: '100%',
                    padding: '9px 12px 9px 36px',
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '13px',
                    background: '#FFFFFF',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: '1px solid #E2E8F0',
                  fontSize: '13px',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  fontWeight: 600,
                }}
              >
                <option value="ALL">All Statuses</option>
                <option value="NEW">NEW</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="LISTED">LISTED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>

            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>Brand &amp; Brief</th>
                    <th style={{ padding: '14px 16px' }}>Contact</th>
                    <th style={{ padding: '14px 16px' }}>Budget &amp; Deliverables</th>
                    <th style={{ padding: '14px 16px' }}>Status</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {brandInquiries.map((inq) => (
                    <tr key={inq.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px', maxWidth: '320px' }}>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{inq.companyName}</div>
                        <div style={{ fontSize: '11.5px', color: '#0052FF', fontWeight: 600 }}>
                          {inq.referenceCode} • {inq.category}
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px', lineHeight: 1.45 }}>
                          {inq.campaignGoal}
                        </div>
                        {inq.website && (
                          <div style={{ fontSize: '11px', color: '#64748B', marginTop: '3px' }}>{inq.website}</div>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', color: '#334155' }}>
                        <div style={{ fontWeight: 600 }}>
                          {inq.contactName}{inq.contactRole ? ` (${inq.contactRole})` : ''}
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>{inq.workEmail}</div>
                        <div style={{ fontSize: '12px', color: '#059669', fontWeight: 600, marginTop: '2px' }}>{inq.phone}</div>
                      </td>
                      <td style={{ padding: '14px 16px', color: '#334155' }}>
                        <div style={{ fontWeight: 700 }}>{inq.estimatedBudget}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>{inq.deliverables}</div>
                        <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>
                          {Array.isArray(inq.platforms) ? inq.platforms.join(', ') : ''} • {inq.timeline}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <select
                          value={inq.status || 'NEW'}
                          onChange={(e) => handleUpdateInquiryStatus(inq.id, e.target.value)}
                          style={{
                            padding: '5px 8px',
                            borderRadius: '6px',
                            border: '1px solid #CBD5E1',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            backgroundColor:
                              inq.status === 'LISTED'
                                ? '#ECFDF5'
                                : inq.status === 'NEW'
                                ? '#EFF6FF'
                                : '#F8FAFC',
                            color:
                              inq.status === 'LISTED'
                                ? '#059669'
                                : inq.status === 'NEW'
                                ? '#0052FF'
                                : '#334155',
                          }}
                        >
                          <option value="NEW">NEW</option>
                          <option value="CONTACTED">CONTACTED</option>
                          <option value="LISTED">LISTED</option>
                          <option value="ARCHIVED">ARCHIVED</option>
                        </select>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setModalData({
                              title: `${inq.companyName} Creator Collaboration`,
                              brandName: `${inq.companyName} (Verified)`,
                              description: inq.campaignGoal,
                              budget: '12000',
                              currency: 'INR',
                              payType: 'Fixed Pay',
                              commercialType: 'FLAT_FEE',
                              deliverablesSummary: inq.deliverables || '1 Reel • 2 Stories',
                              category: inq.category || 'Lifestyle',
                              categories: inq.category || 'Lifestyle',
                              socials: Array.isArray(inq.platforms) ? inq.platforms.join(', ') : 'INSTAGRAM, YOUTUBE',
                              country: 'India',
                              language: 'Hindi / English',
                              projectTimeline: inq.timeline || 'Jan 5 – Jan 20, 2027',
                              applyBy: 'Dec 30, 2026',
                              minFollowers: 2500,
                              minReach: 12000,
                              bannerImage: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=600&q=80',
                              scopeOfWorkText: `${inq.companyName} Showcase: ${inq.deliverables || 'Produce short-form hero reel + 2 Story frames featuring brand CTA'}`,
                              milestonesText: '1. Concept & hook check\n2. Rough cut review\n3. Final live publication',
                              tone: 'Authentic, clear, and audience-first.',
                              videoSetup: 'Clean natural daylight with sharp product focus.',
                              hashtags: `#${String(inq.companyName || 'Brand').replace(/[^a-zA-Z0-9]/g, '')} #TIACollab #Ad`,
                              audio: 'Clear voiceover with subtle background music.',
                              objective: 'AWARENESS',
                              status: 'PUBLISHED',
                              organizationId: '',
                            });
                            setModalType('CAMPAIGN');
                            handleUpdateInquiryStatus(inq.id, 'LISTED');
                          }}
                          style={{
                            background: '#0052FF',
                            color: '#FFFFFF',
                            border: 'none',
                            padding: '7px 12px',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Publish as Campaign
                        </button>
                      </td>
                    </tr>
                  ))}
                  {brandInquiries.length === 0 && !loading && (
                    <tr>
                      <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        No brand listing requests yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 6: FINANCIALS & PAYMENT PROTECTION MANAGEMENT
           ========================================================= */}
        {activeTab === 'FINANCIALS' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Settlement Ledger &amp; Payment Protection</h1>
                <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>Inspect transactions, trigger manual settlements, and refund protected milestone balances.</p>
              </div>
              <button
                onClick={() => {
                  setModalData({ grossAmount: '25000', type: 'ADMIN_ADJUSTMENT', status: 'SETTLED', description: 'Manual settlement' });
                  setModalType('TRANSACTION');
                }}
                style={{
                  background: '#0052FF',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                }}
              >
                <Plus size={16} /> Record Transaction
              </button>
            </div>

            {/* Table */}
            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>Transaction ID</th>
                    <th style={{ padding: '14px 16px' }}>Type</th>
                    <th style={{ padding: '14px 16px' }}>Gross Contract</th>
                    <th style={{ padding: '14px 16px' }}>TIA Fee (5%)</th>
                    <th style={{ padding: '14px 16px' }}>Net Creator Payout</th>
                    <th style={{ padding: '14px 16px' }}>Status</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Admin Overrides</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#0F172A', fontFamily: 'monospace' }}>{tx.id}</div>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>{new Date(tx.createdAt).toLocaleString()}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 600, background: '#F1F5F9', padding: '3px 8px', borderRadius: '6px' }}>
                          {tx.type}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', fontWeight: 700, color: '#0F172A' }}>
                        ₹{(tx.grossAmount / 100).toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '14px 16px', fontWeight: 700, color: '#0052FF' }}>
                        ₹{(tx.commissionAmount / 100).toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '14px 16px', fontWeight: 700, color: '#059669' }}>
                        ₹{(tx.netAmount / 100).toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: tx.status === 'SETTLED' ? '#ECFDF5' : tx.status === 'ESCROW_LOCKED' ? '#FEF3C7' : '#FEE2E2',
                          color: tx.status === 'SETTLED' ? '#059669' : tx.status === 'ESCROW_LOCKED' ? '#D97706' : '#DC2626',
                        }}>
                          {tx.status}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          {tx.status !== 'SETTLED' && (
                            <button
                              onClick={() => handleUpdateTxStatus(tx.id, 'SETTLED')}
                              style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#059669', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                            >
                              Force Settle
                            </button>
                          )}
                          {tx.status !== 'REFUNDED' && (
                            <button
                              onClick={() => handleUpdateTxStatus(tx.id, 'REFUNDED')}
                              style={{ background: '#FEE2E2', border: '1px solid #FECACA', color: '#DC2626', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                            >
                              Refund Brand
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {transactions.length === 0 && !loading && (
                    <tr>
                      <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        No transactions recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 7: DISPUTES & GOVERNANCE
           ========================================================= */}
        {activeTab === 'DISPUTES' && (
          <div>
            <div style={{ marginBottom: '20px' }}>
              <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Dispute Arbitration &amp; Governance</h1>
              <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>Review non-delivery, creative divergence, and contractual breaches. Admin verdicts are final.</p>
            </div>

            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>Campaign</th>
                    <th style={{ padding: '14px 16px' }}>Initiator</th>
                    <th style={{ padding: '14px 16px' }}>Claim / Reason</th>
                    <th style={{ padding: '14px 16px' }}>Claimed Amount</th>
                    <th style={{ padding: '14px 16px' }}>Status</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Arbitration Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {disputes.map((d) => (
                    <tr key={d.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px', fontWeight: 700, color: '#0F172A' }}>
                        {d.campaign?.title || 'Unknown Campaign'}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 600 }}>{d.initiator?.name}</div>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>{d.initiator?.email}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, background: '#FEF3C7', color: '#D97706', padding: '2px 8px', borderRadius: '6px' }}>
                          {d.reason}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', fontWeight: 700 }}>
                        ₹{((d.claimedAmount || 0) / 100).toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: d.status === 'RESOLVED' || d.status.startsWith('RESOLVED_') ? '#ECFDF5' : '#FEE2E2',
                          color: d.status === 'RESOLVED' || d.status.startsWith('RESOLVED_') ? '#059669' : '#DC2626',
                        }}>
                          {d.status}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            onClick={() => handleResolveDispute(d.id, 'RESOLVED_CREATOR', 'Administrator determined creator satisfied deliverable requirements.')}
                            style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#059669', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                          >
                            Favor Creator
                          </button>
                          <button
                            onClick={() => handleResolveDispute(d.id, 'RESOLVED_BRAND', 'Administrator determined brand fulfilled contract and deliverable was deficient.')}
                            style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', color: '#0052FF', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                          >
                            Favor Brand
                          </button>
                          <button
                            onClick={() => handleResolveDispute(d.id, 'SPLIT_50_50', 'Administrator determined mutual partial fulfillment. 50/50 settlement split.')}
                            style={{ background: '#FEF3C7', border: '1px solid #FDE68A', color: '#D97706', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                          >
                            Split 50/50
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {disputes.length === 0 && !loading && (
                    <tr>
                      <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        Zero open disputes awaiting administrative verdict.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB: CREATOR BIDS, MESSAGES & DELIVERABLE APPROVALS
           ========================================================= */}
        {activeTab === 'COLLABS' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', gap: '12px', flexWrap: 'wrap' }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Creator Bids, Messages &amp; Approvals</h1>
                <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>
                  Reply to creators, allow bid acceptance, and approve submitted deliverables to unlock payment protection.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fetchCollabThreads()}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                  padding: '8px 14px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <RefreshCw size={14} />
                <span>Refresh</span>
              </button>
            </div>

            {collabThreads.length === 0 ? (
              <div style={{ background: '#FFFFFF', borderRadius: '16px', padding: '48px 24px', textAlign: 'center', border: '1px solid #E2E8F0', color: '#64748B' }}>
                No creator campaign bids or messages yet. Once a creator applies to a campaign, it appears here for admin review and replies.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 340px) minmax(0, 1fr)', gap: '16px', alignItems: 'stretch', minHeight: '560px' }}>
                {/* Left Thread List */}
                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  <div style={{ padding: '12px', borderBottom: '1px solid #F1F5F9' }}>
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search creator or campaign..."
                      style={{ width: '100%', padding: '8px 12px', borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto', padding: '6px' }}>
                    {collabThreads.map((th) => {
                      const active = (selectedCollabId || collabThreads[0]?.id) === th.id;
                      const badge = th.paymentProtected
                        ? { text: 'Payment Protected', color: '#059669', bg: '#ECFDF5' }
                        : th.milestoneStage >= 3
                        ? { text: 'Work Review Pending', color: '#D97706', bg: '#FFFBEB' }
                        : th.creatorAcceptedBid
                        ? { text: 'Bid Accepted', color: '#0052FF', bg: '#EFF6FF' }
                        : th.adminBidAllowed
                        ? { text: 'Bid Allowed', color: '#059669', bg: '#ECFDF5' }
                        : { text: 'Awaiting Brand Approval', color: '#D97706', bg: '#FFFBEB' };
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => setSelectedCollabId(th.id)}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '12px',
                            borderRadius: '12px',
                            border: 'none',
                            background: active ? '#EFF6FF' : 'transparent',
                            cursor: 'pointer',
                            marginBottom: '4px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {th.creatorName || 'Creator'} ({th.creatorHandle || '@creator'})
                            </span>
                            {(th.unreadByAdmin || 0) > 0 && (
                              <span style={{ background: '#0052FF', color: '#FFFFFF', borderRadius: '9999px', fontSize: '10px', fontWeight: 700, padding: '1px 6px' }}>
                                {th.unreadByAdmin}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {th.campaignTitle}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '10.5px', fontWeight: 700, color: badge.color, background: badge.bg, padding: '2px 7px', borderRadius: '9999px' }}>
                              {badge.text}
                            </span>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: '#0052FF' }}>{th.proposedRate}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Admin Review & Reply Studio */}
                {(() => {
                  const activeThread = collabThreads.find((t) => t.id === selectedCollabId) || collabThreads[0];
                  if (!activeThread) return null;
                  const hasDeliverable = activeThread.messages?.some((m: any) => m.type === 'DELIVERABLE');
                  return (
                    <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                      <div style={{ padding: '14px 18px', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <div>
                          <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>{activeThread.campaignTitle}</div>
                          <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                            Creator: <strong>{activeThread.creatorName}</strong> ({activeThread.creatorHandle}) • Rate: <strong>{activeThread.proposedRate}</strong>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                          {!activeThread.adminBidAllowed && (
                            <button
                              type="button"
                              disabled={collabActionLoading}
                              onClick={() => handleAdminCollabAction('ALLOW_BID_ACCEPTANCE', activeThread.id)}
                              style={{
                                background: '#059669',
                                color: '#FFFFFF',
                                border: 'none',
                                borderRadius: '10px',
                                padding: '8px 14px',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              Allow Creator to Accept Bid
                            </button>
                          )}

                          {activeThread.creatorAcceptedBid && hasDeliverable && !activeThread.workApprovedByAdmin && (
                            <>
                              <button
                                type="button"
                                disabled={collabActionLoading}
                                onClick={() => handleAdminCollabAction('APPROVE_WORK', activeThread.id)}
                                style={{
                                  background: '#0052FF',
                                  color: '#FFFFFF',
                                  border: 'none',
                                  borderRadius: '10px',
                                  padding: '8px 14px',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                Approve Work &amp; Unlock Payment Protection
                              </button>
                              <button
                                type="button"
                                disabled={collabActionLoading}
                                onClick={() => {
                                  const feedback = window.prompt('Revision feedback for creator:');
                                  if (feedback) {
                                    void handleAdminCollabAction('REQUEST_REVISION', activeThread.id, feedback);
                                  }
                                }}
                                style={{
                                  background: '#FEF2F2',
                                  color: '#DC2626',
                                  border: '1px solid #FECACA',
                                  borderRadius: '10px',
                                  padding: '8px 12px',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                Request Revision
                              </button>
                            </>
                          )}

                          {activeThread.workApprovedByAdmin && activeThread.paymentProtected && (
                            <span style={{ background: '#ECFDF5', color: '#059669', border: '1px solid #A7F3D0', borderRadius: '9999px', padding: '6px 12px', fontSize: '12px', fontWeight: 700 }}>
                              Work Approved · Payment Protected
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', background: '#F8FAFC', maxHeight: '420px' }}>
                        {(activeThread.messages || []).map((msg: any) => {
                          const isAdminMsg = msg.sender === 'BRAND';
                          return (
                            <div
                              key={msg.id}
                              style={{
                                alignSelf: isAdminMsg ? 'flex-end' : msg.type === 'SYSTEM' || msg.type === 'APPROVAL' || msg.type === 'ESCROW' ? 'center' : 'flex-start',
                                maxWidth: '80%',
                                background: isAdminMsg ? '#0052FF' : msg.type === 'DELIVERABLE' ? '#FFFBEB' : '#FFFFFF',
                                color: isAdminMsg ? '#FFFFFF' : '#0F172A',
                                border: isAdminMsg ? 'none' : '1px solid #E2E8F0',
                                borderRadius: '14px',
                                padding: '10px 14px',
                                fontSize: '13px',
                              }}
                            >
                              <div style={{ fontSize: '10.5px', fontWeight: 700, opacity: 0.75, marginBottom: '4px' }}>
                                {msg.senderName} • {msg.date}
                              </div>
                              <div>{msg.text}</div>
                              {msg.deliverableMeta?.url && (
                                <div style={{ marginTop: '8px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                                  <a
                                    href={msg.deliverableMeta.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{ fontSize: '12px', fontWeight: 700, color: '#0052FF' }}
                                  >
                                    Inspect Submitted Asset ↗
                                  </a>
                                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748B' }}>
                                    ({msg.deliverableMeta.status})
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!adminReplyText.trim()) return;
                          void handleAdminCollabAction('SEND_ADMIN_MESSAGE', activeThread.id, adminReplyText);
                        }}
                        style={{ padding: '12px 16px', borderTop: '1px solid #E2E8F0', display: 'flex', gap: '8px', alignItems: 'center' }}
                      >
                        <input
                          type="text"
                          value={adminReplyText}
                          onChange={(e) => setAdminReplyText(e.target.value)}
                          placeholder="Send message to creator as Admin / Brand Operations..."
                          style={{ flex: 1, padding: '10px 14px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', outline: 'none' }}
                        />
                        <button
                          type="submit"
                          disabled={collabActionLoading || !adminReplyText.trim()}
                          style={{
                            background: '#0052FF',
                            color: '#FFFFFF',
                            border: 'none',
                            borderRadius: '10px',
                            padding: '10px 16px',
                            fontSize: '13px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <Send size={14} />
                          <span>Send</span>
                        </button>
                      </form>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* =========================================================
            TAB 8: MODERATION QUEUE (ANTI-CIRCUMVENTION)
           ========================================================= */}
        {activeTab === 'MODERATION' && (
          <div>
            <div style={{ marginBottom: '20px' }}>
              <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Anti-Circumvention Moderation Queue</h1>
              <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>Prohibited direct contact sharing (phone, email, WhatsApp, UPI links) detected across messaging streams.</p>
            </div>

            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>Timestamp</th>
                    <th style={{ padding: '14px 16px' }}>Sender</th>
                    <th style={{ padding: '14px 16px' }}>Flagged Message Content</th>
                    <th style={{ padding: '14px 16px' }}>Violation Reason</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {moderation.map((m) => (
                    <tr key={m.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px', fontSize: '12px', color: '#64748B' }}>
                        {new Date(m.createdAt).toLocaleString()}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 600 }}>{m.sender?.name}</div>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>{m.sender?.role}</div>
                      </td>
                      <td style={{ padding: '14px 16px', maxWidth: '420px', wordBreak: 'break-word', color: '#DC2626', fontWeight: 500 }}>
                        &ldquo;{m.content}&rdquo;
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, background: '#FEE2E2', color: '#DC2626', padding: '3px 8px', borderRadius: '6px' }}>
                          {m.flaggedReason || 'Off-Platform Contact'}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            onClick={() => handleModerateMessage(m.id, 'REDACT')}
                            style={{ background: '#DC2626', color: '#FFFFFF', border: 'none', padding: '5px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                          >
                            Redact &amp; Strike
                          </button>
                          <button
                            onClick={() => handleModerateMessage(m.id, 'DISMISS')}
                            style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', color: '#475569', padding: '5px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                          >
                            Dismiss
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {moderation.length === 0 && !loading && (
                    <tr>
                      <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        Zero flagged anti-circumvention violations in queue.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 8B: SOCIAL BIO CODE VERIFICATION QUEUE
           ========================================================= */}
        {activeTab === 'SOCIAL_QUEUE' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Bio Code Verification Queue</h1>
                <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>
                  Manual backup queue for creators whose Instagram/Facebook Bio Code lookup was login-walled on cloud servers. Open the profile link, confirm the code matches, and approve.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => fetchSocialQueue('PENDING')}
                  style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', color: '#0052FF', padding: '7px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Pending Only
                </button>
                <button
                  onClick={() => fetchSocialQueue('ALL')}
                  style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', color: '#475569', padding: '7px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Show History
                </button>
              </div>
            </div>

            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>Creator</th>
                    <th style={{ padding: '14px 16px' }}>Channel &amp; Bio Code</th>
                    <th style={{ padding: '14px 16px' }}>Observed Stats (Optional)</th>
                    <th style={{ padding: '14px 16px' }}>Status</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {socialQueue.map((item) => {
                    const rowEdit = socialReviewEdits[item.id] || {};
                    const busy = socialActionLoadingId === item.id;
                    return (
                      <tr key={item.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '14px 16px' }}>
                          <div style={{ fontWeight: 700, color: '#0F172A' }}>{item.creatorName}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748B' }}>{item.creatorEmail || `@${item.creatorUsername}`}</div>
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '11px', fontWeight: 800, background: '#EFF6FF', color: '#0052FF', padding: '2px 8px', borderRadius: '6px' }}>
                              {item.platform}
                            </span>
                            <span style={{ fontWeight: 700 }}>{item.username}</span>
                            {item.profileUrl && (
                              <a
                                href={item.profileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ fontSize: '11.5px', fontWeight: 700, color: '#0052FF', textDecoration: 'underline' }}
                              >
                                Open Profile &rarr;
                              </a>
                            )}
                          </div>
                          {item.expectedBioCode && (
                            <div style={{ marginTop: '5px', fontSize: '12px', color: '#475569' }}>
                              Expected code:{' '}
                              <code style={{ background: '#F1F5F9', padding: '2px 7px', borderRadius: '6px', fontWeight: 800, color: '#0F172A' }}>
                                {item.expectedBioCode}
                              </code>
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          {item.connectionStatus === 'PENDING' ? (
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                              <input
                                type="number"
                                min="0"
                                placeholder="Followers"
                                value={rowEdit.followers ?? ''}
                                onChange={(e) =>
                                  setSocialReviewEdits((prev) => ({
                                    ...prev,
                                    [item.id]: { ...prev[item.id], followers: e.target.value },
                                  }))
                                }
                                style={{ width: '92px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
                              />
                              <input
                                type="number"
                                min="0"
                                step="0.1"
                                placeholder="ER %"
                                value={rowEdit.er ?? ''}
                                onChange={(e) =>
                                  setSocialReviewEdits((prev) => ({
                                    ...prev,
                                    [item.id]: { ...prev[item.id], er: e.target.value },
                                  }))
                                }
                                style={{ width: '68px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
                              />
                            </div>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>
                              {Number(item.audienceSize || 0).toLocaleString()} followers &bull; {Number(item.engagementRate || 0).toFixed(1)}% ER
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            background: item.connectionStatus === 'CONNECTED' ? '#DCFCE7' : item.connectionStatus === 'PENDING' ? '#FEF3C7' : '#F1F5F9',
                            color: item.connectionStatus === 'CONNECTED' ? '#15803D' : item.connectionStatus === 'PENDING' ? '#B45309' : '#64748B',
                          }}>
                            {item.connectionStatus}
                          </span>
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                          {item.connectionStatus === 'PENDING' ? (
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                              <button
                                disabled={busy}
                                onClick={() => handleReviewSocialBio(item.id, 'APPROVE')}
                                style={{ background: '#059669', color: '#FFFFFF', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 700, cursor: busy ? 'not-allowed' : 'pointer' }}
                              >
                                Verify &amp; Approve
                              </button>
                              <button
                                disabled={busy}
                                onClick={() => handleReviewSocialBio(item.id, 'REJECT')}
                                style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', color: '#DC2626', padding: '6px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: '11.5px', color: '#64748B' }}>Reviewed</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {socialQueue.length === 0 && !loading && (
                    <tr>
                      <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        No pending Bio Code verification requests in queue.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'BROADCASTS' && <BroadcastsTab showToast={showToast} />}

        {/* =========================================================
            TAB 9: SYSTEM AUDIT LOG
           ========================================================= */}
        {activeTab === 'AUDIT' && (
          <div>
            <div style={{ marginBottom: '20px' }}>
              <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Append-Only System Audit Stream</h1>
              <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>Cryptographic trace of all logins, registrations, administrative edits, and financial events.</p>
            </div>

            <div className="admin-table-container">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px' }}>Timestamp</th>
                    <th style={{ padding: '14px 16px' }}>Action Triggered</th>
                    <th style={{ padding: '14px 16px' }}>Entity Type</th>
                    <th style={{ padding: '14px 16px' }}>Entity ID</th>
                    <th style={{ padding: '14px 16px' }}>Operator Role</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px', fontSize: '12px', color: '#64748B' }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td style={{ padding: '14px 16px', fontWeight: 700, color: '#0F172A' }}>
                        {log.action}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 600, background: '#EFF6FF', color: '#0052FF', padding: '2px 8px', borderRadius: '6px' }}>
                          {log.entityType}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontSize: '11.5px', color: '#475569' }}>
                        {log.entityId}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, background: '#F1F5F9', color: '#334155', padding: '2px 8px', borderRadius: '6px' }}>
                          {log.userRole || 'SYSTEM'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && !loading && (
                    <tr>
                      <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                        No audit records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* =========================================================
          GLOBAL MODALS FOR CRUD ACTIONS
         ========================================================= */}

      {/* 1. USER MODAL (CREATE / EDIT) */}
      {modalType === 'USER' && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '20px',
        }}>
          <div style={{ background: '#FFFFFF', borderRadius: '16px', maxWidth: '480px', width: '100%', padding: '24px', boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                {modalData.id ? 'Edit User Credentials & Role' : 'Create New User Account'}
              </h2>
              <button onClick={() => setModalType(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveUser} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Full Name / Display Name</label>
                <input
                  type="text"
                  required
                  value={modalData.name || ''}
                  onChange={(e) => setModalData({ ...modalData, name: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Email Address</label>
                <input
                  type="email"
                  required
                  value={modalData.email || ''}
                  onChange={(e) => setModalData({ ...modalData, email: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  {modalData.id ? 'Change Password (Leave blank to keep existing)' : 'Set Password'}
                </label>
                <input
                  type="password"
                  required={!modalData.id}
                  placeholder={modalData.id ? '••••••••' : 'Minimum 6 characters'}
                  value={modalData.password || ''}
                  onChange={(e) => setModalData({ ...modalData, password: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Assigned System Role</label>
                <select
                  value={modalData.role || 'CREATOR'}
                  onChange={(e) => setModalData({ ...modalData, role: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                >
                  <option value="CREATOR">CREATOR</option>
                  <option value="BRAND_ADMIN">BRAND_ADMIN</option>
                  <option value="BRAND_USER">BRAND_USER</option>
                  <option value="TIA_SUPER_ADMIN">TIA_SUPER_ADMIN</option>
                  <option value="TIA_SUPPORT">TIA_SUPPORT</option>
                  <option value="TIA_FINANCE">TIA_FINANCE</option>
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                <input
                  type="checkbox"
                  id="user-verified-check"
                  checked={Boolean(modalData.emailVerified)}
                  onChange={(e) => setModalData({ ...modalData, emailVerified: e.target.checked })}
                  style={{ cursor: 'pointer', accentColor: '#0052FF' }}
                />
                <label htmlFor="user-verified-check" style={{ fontSize: '12px', color: '#475569', cursor: 'pointer', fontWeight: 600 }}>
                  Mark Email as Verified
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                {modalData.id ? (
                  <button
                    type="button"
                    onClick={() => handleImpersonate(modalData.id, modalData.email)}
                    disabled={impersonatingId === modalData.id}
                    style={{
                      background: '#EFF6FF',
                      border: '1px solid #BFDBFE',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      color: '#1D4ED8',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <ExternalLink size={14} />
                    {impersonatingId === modalData.id ? 'Connecting...' : 'Access Dashboard Directly'}
                  </button>
                ) : <div />}

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setModalType(null)}
                    style={{ background: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={modalLoading}
                    style={{ background: '#0052FF', border: 'none', padding: '10px 18px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, color: '#FFFFFF', cursor: 'pointer' }}
                  >
                    {modalLoading ? 'Saving...' : 'Save User'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. CREATOR MODAL (EDIT SCORES & VERIFICATION) */}
      {modalType === 'CREATOR' && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '20px',
        }}>
          <div style={{ background: '#FFFFFF', borderRadius: '16px', maxWidth: '520px', width: '100%', padding: '24px', boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                {modalData.id ? `Edit Creator: ${modalData.displayName}` : 'Link New Creator Profile'}
              </h2>
              <button onClick={() => setModalType(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveCreator} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Display Name</label>
                <input
                  type="text"
                  required
                  value={modalData.displayName || ''}
                  onChange={(e) => setModalData({ ...modalData, displayName: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Creator Handle / Username</label>
                <input
                  type="text"
                  required
                  value={modalData.username || ''}
                  onChange={(e) => setModalData({ ...modalData, username: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Verification Badge Status</label>
                <select
                  value={modalData.verificationStatus || 'VERIFIED_CREATOR'}
                  onChange={(e) => setModalData({ ...modalData, verificationStatus: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                >
                  <option value="VERIFIED_CREATOR">VERIFIED_CREATOR (Top Tier)</option>
                  <option value="IDENTITY_VERIFIED">IDENTITY_VERIFIED</option>
                  <option value="EMAIL_VERIFIED">EMAIL_VERIFIED</option>
                  <option value="UNVERIFIED">UNVERIFIED</option>
                </select>
              </div>

              {/* Sliders for Scores */}
              <div style={{ background: '#F8FAFC', padding: '14px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700 }}>
                    <span>Intelligence Score</span>
                    <span style={{ color: '#0052FF' }}>{modalData.intelligenceScore || 85}/100</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={modalData.intelligenceScore || 85}
                    onChange={(e) => setModalData({ ...modalData, intelligenceScore: parseInt(e.target.value, 10) })}
                    style={{ width: '100%', accentColor: '#0052FF' }}
                  />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700 }}>
                    <span>Reputation Score</span>
                    <span style={{ color: '#16A34A' }}>{modalData.reputationScore || 100}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={modalData.reputationScore || 100}
                    onChange={(e) => setModalData({ ...modalData, reputationScore: parseInt(e.target.value, 10) })}
                    style={{ width: '100%', accentColor: '#16A34A' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Availability Status</label>
                <select
                  value={modalData.availabilityStatus || 'AVAILABLE'}
                  onChange={(e) => setModalData({ ...modalData, availabilityStatus: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                >
                  <option value="AVAILABLE">AVAILABLE (Accepting Campaigns)</option>
                  <option value="BUSY">BUSY (High Demand)</option>
                  <option value="UNAVAILABLE">UNAVAILABLE</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  style={{ background: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  style={{ background: '#0052FF', border: 'none', padding: '10px 18px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, color: '#FFFFFF', cursor: 'pointer' }}
                >
                  {modalLoading ? 'Saving...' : 'Save Creator'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. ORGANIZATION MODAL (CREATE / EDIT) */}
      {modalType === 'ORG' && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '20px',
        }}>
          <div style={{ background: '#FFFFFF', borderRadius: '16px', maxWidth: '480px', width: '100%', padding: '24px', boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                {modalData.id ? 'Edit Organization / Brand' : 'Create New Organization'}
              </h2>
              <button onClick={() => setModalType(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveOrg} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Brand / Company Name</label>
                <input
                  type="text"
                  required
                  value={modalData.name || ''}
                  onChange={(e) => setModalData({ ...modalData, name: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Legal Registered Entity</label>
                <input
                  type="text"
                  value={modalData.legalName || ''}
                  onChange={(e) => setModalData({ ...modalData, legalName: e.target.value })}
                  placeholder="e.g. Acme Retail Technologies Private Limited"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Industry / Business Category</label>
                <input
                  type="text"
                  value={modalData.businessCategory || ''}
                  onChange={(e) => setModalData({ ...modalData, businessCategory: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Verification Status</label>
                <select
                  value={modalData.verificationStatus || 'VERIFIED'}
                  onChange={(e) => setModalData({ ...modalData, verificationStatus: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                >
                  <option value="VERIFIED">VERIFIED (Approved)</option>
                  <option value="PENDING">PENDING (Under KYC Review)</option>
                  <option value="UNVERIFIED">UNVERIFIED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  style={{ background: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  style={{ background: '#0052FF', border: 'none', padding: '10px 18px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, color: '#FFFFFF', cursor: 'pointer' }}
                >
                  {modalLoading ? 'Saving...' : 'Save Organization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. CAMPAIGN MODAL (CREATE / EDIT) */}
      {modalType === 'CAMPAIGN' && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '20px',
        }}>
          <div style={{ background: '#FFFFFF', borderRadius: '16px', maxWidth: '620px', maxHeight: '90vh', overflowY: 'auto', width: '100%', padding: '24px', boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                {modalData.id ? 'Edit Campaign Details' : 'Launch Administrative Campaign'}
              </h2>
              <button onClick={() => setModalType(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveCampaign} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Campaign Title</label>
                <input
                  type="text"
                  required
                  value={modalData.title || ''}
                  onChange={(e) => setModalData({ ...modalData, title: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Brand Display Name</label>
                  <input
                    type="text"
                    value={modalData.brandName || ''}
                    onChange={(e) => setModalData({ ...modalData, brandName: e.target.value })}
                    placeholder="e.g. Neo-Banking Fintech Platform (Verified)"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Deliverables Summary</label>
                  <input
                    type="text"
                    required
                    value={modalData.deliverablesSummary || ''}
                    onChange={(e) => setModalData({ ...modalData, deliverablesSummary: e.target.value })}
                    placeholder="e.g. 1 Assembly Reel • 2 Stories"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Brief / Description</label>
                <textarea
                  required
                  rows={3}
                  value={modalData.description || ''}
                  onChange={(e) => setModalData({ ...modalData, description: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Payout Amount</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={modalData.budget ?? ''}
                    onChange={(e) => setModalData({ ...modalData, budget: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Currency</label>
                  <select
                    value={modalData.currency || 'INR'}
                    onChange={(e) => setModalData({ ...modalData, currency: e.target.value })}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="AUD">AUD (A$)</option>
                    <option value="JPY">JPY (¥)</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Pay Type</label>
                  <select
                    value={modalData.payType || 'Fixed Pay'}
                    onChange={(e) =>
                      setModalData({
                        ...modalData,
                        payType: e.target.value,
                        commercialType: e.target.value === 'Commission' ? 'COMMISSION' : 'FLAT_FEE',
                      })
                    }
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  >
                    <option value="Fixed Pay">Fixed Pay</option>
                    <option value="Commission">Commission %</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Categories / Niches</label>
                  <input
                    type="text"
                    value={modalData.categories || ''}
                    onChange={(e) => setModalData({ ...modalData, categories: e.target.value })}
                    placeholder="Technology, Lifestyle"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Required Platforms</label>
                  <input
                    type="text"
                    value={modalData.socials || 'INSTAGRAM, YOUTUBE'}
                    onChange={(e) => setModalData({ ...modalData, socials: e.target.value })}
                    placeholder="INSTAGRAM, YOUTUBE"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Target Country</label>
                  <input
                    type="text"
                    value={modalData.country || 'India'}
                    onChange={(e) => setModalData({ ...modalData, country: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Languages</label>
                  <input
                    type="text"
                    value={modalData.language || 'Hindi / English'}
                    onChange={(e) => setModalData({ ...modalData, language: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Min Followers Required</label>
                  <input
                    type="number"
                    min="1000"
                    required
                    value={modalData.minFollowers ?? 1000}
                    onChange={(e) => setModalData({ ...modalData, minFollowers: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Min Monthly Reach Required</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={modalData.minReach ?? 5000}
                    onChange={(e) => setModalData({ ...modalData, minReach: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Project Timeline</label>
                  <input
                    type="text"
                    value={modalData.projectTimeline || ''}
                    onChange={(e) => setModalData({ ...modalData, projectTimeline: e.target.value })}
                    placeholder="Jan 2 – Jan 15, 2027"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Apply By Date</label>
                  <input
                    type="text"
                    value={modalData.applyBy || ''}
                    onChange={(e) => setModalData({ ...modalData, applyBy: e.target.value })}
                    placeholder="Dec 30, 2026"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Campaign Status</label>
                  <select
                    value={modalData.status || 'PUBLISHED'}
                    onChange={(e) => setModalData({ ...modalData, status: e.target.value })}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  >
                    <option value="DRAFT">DRAFT (Hidden)</option>
                    <option value="PUBLISHED">PUBLISHED (Active)</option>
                    <option value="ACCEPTING_APPLICATIONS">ACCEPTING_APPLICATIONS</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Cover Banner Image URL</label>
                <input
                  type="url"
                  value={modalData.bannerImage || ''}
                  onChange={(e) => setModalData({ ...modalData, bannerImage: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Scope of Work (Title: Detail per line)</label>
                  <textarea
                    rows={3}
                    value={modalData.scopeOfWorkText ?? formatScopeText(modalData.scopeOfWork)}
                    onChange={(e) => setModalData({ ...modalData, scopeOfWorkText: e.target.value })}
                    placeholder="Product Unboxing Reel: 4K 9:16 video with clear feature walkthrough"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Milestones (one stage per line)</label>
                  <textarea
                    rows={3}
                    value={modalData.milestonesText ?? formatMilestonesText(modalData.milestones)}
                    onChange={(e) => setModalData({ ...modalData, milestonesText: e.target.value })}
                    placeholder={"1. Concept & hook check\n2. Rough cut review\n3. Final live publication"}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Creative Tone &amp; Mood</label>
                  <input
                    type="text"
                    value={modalData.tone ?? modalData.contentDirections?.tone ?? ''}
                    onChange={(e) => setModalData({ ...modalData, tone: e.target.value })}
                    placeholder="Authentic, conversational, engaging"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Video &amp; Lighting Setup</label>
                  <input
                    type="text"
                    value={modalData.videoSetup ?? modalData.contentDirections?.videoSetup ?? ''}
                    onChange={(e) => setModalData({ ...modalData, videoSetup: e.target.value })}
                    placeholder="Natural daylight, macro detail framing"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Required Hashtags &amp; Mentions</label>
                  <input
                    type="text"
                    value={modalData.hashtags ?? modalData.contentDirections?.hashtags ?? ''}
                    onChange={(e) => setModalData({ ...modalData, hashtags: e.target.value })}
                    placeholder="#BrandCollab #CreatorReview #Ad"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Audio &amp; Voiceover Direction</label>
                  <input
                    type="text"
                    value={modalData.audio ?? modalData.contentDirections?.audio ?? ''}
                    onChange={(e) => setModalData({ ...modalData, audio: e.target.value })}
                    placeholder="Clear voiceover + subtle lo-fi bed"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Campaign Objective</label>
                  <select
                    value={modalData.objective || 'AWARENESS'}
                    onChange={(e) => setModalData({ ...modalData, objective: e.target.value })}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  >
                    <option value="AWARENESS">AWARENESS</option>
                    <option value="PRODUCT_LAUNCH">PRODUCT_LAUNCH</option>
                    <option value="CONVERSIONS">CONVERSIONS</option>
                    <option value="ENGAGEMENT">ENGAGEMENT</option>
                    <option value="CONTENT_GEN">CONTENT_GEN</option>
                  </select>
                </div>
                {!modalData.id && (
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Sponsoring Organization (Optional)</label>
                    <select
                      value={modalData.organizationId || ''}
                      onChange={(e) => setModalData({ ...modalData, organizationId: e.target.value })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                    >
                      <option value="">TIA Verified Brand Network (Marketplace Default)</option>
                      {orgs.map((o) => (
                        <option key={o.id} value={o.id}>{o.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  style={{ background: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  style={{ background: '#0052FF', border: 'none', padding: '10px 18px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, color: '#FFFFFF', cursor: 'pointer' }}
                >
                  {modalLoading ? 'Saving...' : 'Save Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MANUAL TRANSACTION MODAL */}
      {modalType === 'TRANSACTION' && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '20px',
        }}>
          <div style={{ background: '#FFFFFF', borderRadius: '16px', maxWidth: '480px', width: '100%', padding: '24px', boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Record Platform Settlement</h2>
              <button onClick={() => setModalType(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              setModalLoading(true);
              try {
                const res = await fetch('/api/admin/transactions', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(modalData),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Failed to record transaction');
                showToast('Transaction recorded successfully!');
                setModalType(null);
                fetchTransactions();
                fetchOverview();
              } catch (err: any) {
                showToast(err.message, 'error');
              } finally {
                setModalLoading(false);
              }
            }} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Gross Amount (INR ₹)</label>
                <input
                  type="number"
                  required
                  value={modalData.grossAmount || ''}
                  onChange={(e) => setModalData({ ...modalData, grossAmount: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Transaction Type</label>
                <select
                  value={modalData.type || 'ADMIN_ADJUSTMENT'}
                  onChange={(e) => setModalData({ ...modalData, type: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                >
                  <option value="ESCROW_FUNDING">MILESTONE_PROTECTION_FUNDING</option>
                  <option value="MILESTONE_RELEASE">MILESTONE_RELEASE</option>
                  <option value="BONUS_PAYOUT">BONUS_PAYOUT</option>
                  <option value="ADMIN_ADJUSTMENT">ADMIN_ADJUSTMENT</option>
                  <option value="REFUND">REFUND</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Status</label>
                <select
                  value={modalData.status || 'SETTLED'}
                  onChange={(e) => setModalData({ ...modalData, status: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                >
                  <option value="SETTLED">SETTLED (Completed)</option>
                  <option value="ESCROW_LOCKED">PROTECTED_HOLD (Reserved for Milestone)</option>
                  <option value="PENDING">PENDING</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Audit Note / Reason</label>
                <input
                  type="text"
                  value={modalData.description || ''}
                  onChange={(e) => setModalData({ ...modalData, description: e.target.value })}
                  placeholder="e.g. Manual creator milestone clearance"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  style={{ background: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  style={{ background: '#0052FF', border: 'none', padding: '10px 18px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, color: '#FFFFFF', cursor: 'pointer' }}
                >
                  {modalLoading ? 'Recording...' : 'Record Settlement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
