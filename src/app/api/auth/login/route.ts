import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: 'Legacy password login has been replaced by Clerk authentication.',
      redirectUrl: '/sign-in',
    },
    { status: 410 }
  );
}
