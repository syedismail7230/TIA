// ===================================================
// TIA BACKEND - NOTIFICATIONS API ROUTE
// ===================================================

import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import prisma from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getCurrentUser({ minimal: true });
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Authentication required' },
        { status: 401 }
      );
    }

    let notifications: Array<{
      id: string;
      title: string;
      message: string;
      type: string;
      tab: string | null;
      isRead: boolean;
      createdAt: Date;
      actionUrl: string | null;
    }> = [];

    try {
      notifications = await prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    } catch (dbError) {
      console.warn('Fetch Notifications DB fallback:', dbError);
    }

    const formatted = notifications.map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      type: n.type,
      tab: n.tab,
      read: n.isRead,
      timestamp: n.createdAt.toISOString(),
      actionUrl: n.actionUrl || '/creator',
    }));

    return NextResponse.json({ success: true, notifications: formatted });
  } catch (error: unknown) {
    console.error('Fetch Notifications Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve notifications' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser({ minimal: true });
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Authentication required' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { action, notificationId, title, message, type, tab, actionUrl } = body ?? {};

    if (action === 'MARK_ALL_READ') {
      await prisma.notification.updateMany({
        where: { userId: user.id },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true, message: 'All notifications marked as read' });
    }

    if (action === 'MARK_READ' && notificationId) {
      await prisma.notification.updateMany({
        where: { id: String(notificationId), userId: user.id },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true, message: 'Notification marked as read' });
    }

    if (action === 'DELETE' && notificationId) {
      await prisma.notification.deleteMany({
        where: { id: String(notificationId), userId: user.id },
      });
      return NextResponse.json({ success: true, message: 'Notification removed' });
    }

    if (action === 'CLEAR_ALL') {
      await prisma.notification.deleteMany({
        where: { userId: user.id },
      });
      return NextResponse.json({ success: true, message: 'All notifications cleared' });
    }

    if (action === 'CREATE') {
      if (!title || !message) {
        return NextResponse.json(
          { success: false, error: 'Notification title and message are required' },
          { status: 400 }
        );
      }

      const created = await prisma.notification.create({
        data: {
          userId: user.id,
          title: String(title).slice(0, 200),
          message: String(message).slice(0, 1000),
          type: type ? String(type).slice(0, 50) : 'INFO',
          tab: tab ? String(tab).slice(0, 50) : null,
          actionUrl: actionUrl ? String(actionUrl).slice(0, 255) : null,
          isRead: false,
        },
      });

      return NextResponse.json({
        success: true,
        notification: {
          id: created.id,
          title: created.title,
          message: created.message,
          type: created.type,
          tab: created.tab,
          read: created.isRead,
          timestamp: created.createdAt.toISOString(),
          actionUrl: created.actionUrl || '/creator',
        },
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid notification action' }, { status: 400 });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : 'Failed to update notifications';
    console.error('Notification Update Error:', error);
    return NextResponse.json({ success: false, error: errMsg }, { status: 500 });
  }
}
