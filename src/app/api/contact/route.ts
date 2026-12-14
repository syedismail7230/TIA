import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import prisma from '@/lib/db/prisma';
import { requireAdminSession } from '@/lib/auth/admin-guard';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';

export const dynamic = 'force-dynamic';

const CONTACT_ACTION = 'CONTACT_INQUIRY';
const CONTACT_ENTITY_TYPE = 'CONTACT_TICKET';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await enforceRateLimit(getClientIp(request), RATE_LIMIT_TIERS.STANDARD);

    const body = await request.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const phone = String(body?.phone || '').trim();
    const topic = String(body?.topic || 'Creator Support').trim();
    const subject = String(body?.subject || '').trim();
    const message = String(body?.message || '').trim();

    if (!name || !email || !subject || !message) {
      return NextResponse.json(
        {
          success: false,
          error: 'Name, email, subject, and message are required.',
        },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    const ticketUuid = randomUUID();
    const referenceCode = `TIA-CNT-${ticketUuid.slice(0, 6).toUpperCase()}`;

    await prisma.auditLog.create({
      data: {
        action: CONTACT_ACTION,
        entityType: CONTACT_ENTITY_TYPE,
        entityId: ticketUuid,
        ipAddress: getClientIp(request),
        metadata: JSON.stringify({
          referenceCode,
          name,
          email,
          phone,
          topic,
          subject,
          message,
          status: 'NEW',
        }),
      },
    });

    return NextResponse.json(
      {
        success: true,
        referenceCode,
        message: 'Message received! Our support desk will reply within 24 hours.',
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('POST /api/contact error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Unable to send message right now.' },
      { status: error?.statusCode || 500 }
    );
  }
}

export async function GET(): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (!auth.authorized) return auth.response;

  try {
    const logs = await prisma.auditLog.findMany({
      where: {
        action: CONTACT_ACTION,
        entityType: CONTACT_ENTITY_TYPE,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const messages = logs.map((log) => {
      let meta: Record<string, any> = {};
      try {
        meta = log.metadata ? JSON.parse(log.metadata) : {};
      } catch {
        meta = {};
      }
      return {
        id: log.id,
        referenceCode: meta.referenceCode || `TIA-CNT-${log.entityId.slice(0, 6).toUpperCase()}`,
        name: meta.name || '',
        email: meta.email || '',
        phone: meta.phone || '',
        topic: meta.topic || 'General',
        subject: meta.subject || '',
        message: meta.message || '',
        status: meta.status || 'NEW',
        createdAt: log.createdAt,
      };
    });

    return NextResponse.json({ success: true, messages });
  } catch (error: any) {
    console.error('GET /api/contact error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load contact messages' },
      { status: 500 }
    );
  }
}
