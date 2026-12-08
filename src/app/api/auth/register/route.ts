import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: 'Legacy registration has been replaced by Clerk authentication.',
      redirectUrl: '/sign-up',
    },
    { status: 410 }
  );
}
