import { NextResponse } from 'next/server';
import {
  requireAuthenticatedClerkUserId,
  SocialTokenError,
} from '@/lib/social/clerk-tokens';
import { clearDirectMetaConnection } from '@/lib/social/meta-oauth';
import { clearStoredMetaSnapshots } from '@/lib/social/repository';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const userId = await requireAuthenticatedClerkUserId();
    await Promise.all([
      clearDirectMetaConnection(userId),
      clearStoredMetaSnapshots(userId),
    ]);

    return NextResponse.json({ disconnected: true }, { status: 200 });
  } catch (error) {
    if (error instanceof SocialTokenError) {
      return NextResponse.json(
        { errorCode: error.code, errorMessage: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { errorCode: 'INTERNAL_ERROR', errorMessage: 'Failed to disconnect Meta account.' },
      { status: 500 }
    );
  }
}
