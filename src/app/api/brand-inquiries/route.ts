import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import prisma from '@/lib/db/prisma';
import { requireAdminSession } from '@/lib/auth/admin-guard';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';

export const dynamic = 'force-dynamic';

const INQUIRY_ACTION = 'BRAND_LISTING_INQUIRY';
const INQUIRY_ENTITY_TYPE = 'BRAND_INQUIRY';

export interface BrandInquiryPayload {
  id: string;
  referenceCode: string;
  companyName: string;
  contactName: string;
  contactRole?: string;
  workEmail: string;
  phone: string;
  website?: string;
  category: string;
  estimatedBudget: string;
  platforms: string[];
  deliverables: string;
  campaignGoal: string;
  timeline?: string;
  status: 'NEW' | 'CONTACTED' | 'LISTED' | 'ARCHIVED';
  adminNotes?: string;
  createdAt: string;
}

function serializeInquiryLog(log: any): BrandInquiryPayload {
  let meta: Record<string, any> = {};
  try {
    meta = log.metadata ? JSON.parse(log.metadata) : {};
  } catch {
    meta = {};
  }
  return {
    id: log.id,
    referenceCode: meta.referenceCode || `TIA-${String(log.entityId || log.id).slice(0, 6).toUpperCase()}`,
    companyName: String(meta.companyName || ''),
    contactName: String(meta.contactName || ''),
    contactRole: meta.contactRole ? String(meta.contactRole) : '',
    workEmail: String(meta.workEmail || ''),
    phone: String(meta.phone || ''),
    website: meta.website ? String(meta.website) : '',
    category: String(meta.category || 'Technology'),
    estimatedBudget: String(meta.estimatedBudget || ''),
    platforms: Array.isArray(meta.platforms) ? meta.platforms : ['INSTAGRAM', 'YOUTUBE'],
    deliverables: String(meta.deliverables || ''),
    campaignGoal: String(meta.campaignGoal || ''),
    timeline: meta.timeline ? String(meta.timeline) : '',
    status: (meta.status || 'NEW') as BrandInquiryPayload['status'],
    adminNotes: meta.adminNotes ? String(meta.adminNotes) : '',
    createdAt: log.createdAt ? new Date(log.createdAt).toISOString() : new Date().toISOString(),
  };
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await enforceRateLimit(getClientIp(request), RATE_LIMIT_TIERS.STANDARD);

    const body = await request.json();
    const companyName = String(body?.companyName || '').trim();
    const contactName = String(body?.contactName || '').trim();
    const contactRole = String(body?.contactRole || '').trim();
    const workEmail = String(body?.workEmail || '').trim().toLowerCase();
    const phone = String(body?.phone || '').trim();
    const website = String(body?.website || '').trim();
    const category = String(body?.category || 'Technology').trim();
    const estimatedBudget = String(body?.estimatedBudget || '').trim();
    const deliverables = String(body?.deliverables || '').trim();
    const campaignGoal = String(body?.campaignGoal || '').trim();
    const timeline = String(body?.timeline || '').trim();
    const platforms = Array.isArray(body?.platforms)
      ? body.platforms.map((p: unknown) => String(p).trim().toUpperCase()).filter(Boolean)
      : ['INSTAGRAM', 'YOUTUBE'];

    if (!companyName || !contactName || !workEmail || !phone || !campaignGoal) {
      return NextResponse.json(
        {
          success: false,
          error: 'Brand name, contact name, work email, phone number, and campaign brief are required.',
        },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(workEmail)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid work email address.' },
        { status: 400 }
      );
    }

    const inquiryUuid = randomUUID();
    const referenceCode = `TIA-BR-${inquiryUuid.slice(0, 6).toUpperCase()}`;

    const metadata = {
      referenceCode,
      companyName,
      contactName,
      contactRole,
      workEmail,
      phone,
      website,
      category,
      estimatedBudget: estimatedBudget || '₹25,000 – ₹75,000',
      platforms: platforms.length > 0 ? platforms : ['INSTAGRAM', 'YOUTUBE'],
      deliverables: deliverables || 'Flexible creator deliverables',
      campaignGoal,
      timeline: timeline || 'Flexible / Upcoming Month',
      status: 'NEW',
      adminNotes: '',
    };

    const created = await prisma.auditLog.create({
      data: {
        action: INQUIRY_ACTION,
        entityType: INQUIRY_ENTITY_TYPE,
        entityId: inquiryUuid,
        ipAddress: getClientIp(request),
        metadata: JSON.stringify(metadata),
      },
    });

    return NextResponse.json(
      {
        success: true,
        inquiry: serializeInquiryLog(created),
        message: 'Listing request submitted! Our campaign onboarding team will contact you within 24 hours.',
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('POST /api/brand-inquiries error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Unable to submit inquiry right now.' },
      { status: error?.statusCode || 500 }
    );
  }
}

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim().toLowerCase();
    const status = (searchParams.get('status') || 'ALL').trim().toUpperCase();

    const logs = await prisma.auditLog.findMany({
      where: {
        action: INQUIRY_ACTION,
        entityType: INQUIRY_ENTITY_TYPE,
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    let inquiries = logs.map(serializeInquiryLog);
    if (status !== 'ALL') {
      inquiries = inquiries.filter((i) => i.status === status);
    }
    if (search) {
      inquiries = inquiries.filter(
        (i) =>
          i.companyName.toLowerCase().includes(search) ||
          i.contactName.toLowerCase().includes(search) ||
          i.workEmail.toLowerCase().includes(search) ||
          i.category.toLowerCase().includes(search) ||
          i.referenceCode.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({ success: true, inquiries });
  } catch (error: any) {
    console.error('GET /api/brand-inquiries error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load brand inquiries' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    const body = await request.json();
    const { id, status, adminNotes } = body;
    if (!id) {
      return NextResponse.json({ error: 'Inquiry ID is required' }, { status: 400 });
    }

    const existing = await prisma.auditLog.findUnique({ where: { id } });
    if (!existing || existing.action !== INQUIRY_ACTION) {
      return NextResponse.json({ error: 'Brand inquiry not found' }, { status: 404 });
    }

    let meta: Record<string, any> = {};
    try {
      meta = existing.metadata ? JSON.parse(existing.metadata) : {};
    } catch {
      meta = {};
    }

    const updatedMeta = {
      ...meta,
      ...(status ? { status: String(status).toUpperCase() } : {}),
      ...(adminNotes !== undefined ? { adminNotes: String(adminNotes) } : {}),
      updatedBy: auth.user?.email || auth.user?.id,
      updatedAt: new Date().toISOString(),
    };

    const updated = await prisma.auditLog.update({
      where: { id },
      data: { metadata: JSON.stringify(updatedMeta) },
    });

    return NextResponse.json({ success: true, inquiry: serializeInquiryLog(updated) });
  } catch (error: any) {
    console.error('PATCH /api/brand-inquiries error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update inquiry' },
      { status: 500 }
    );
  }
}
