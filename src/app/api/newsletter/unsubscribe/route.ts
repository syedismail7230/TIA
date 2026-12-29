import { NextResponse } from 'next/server';
import { unsubscribeFromEmails } from '@/lib/email/broadcast.service';
import { withApiObservability } from '@/lib/observability/telemetry';

export const dynamic = 'force-dynamic';

function renderUnsubscribeHtml(email: string): string {
  const safeEmail = email
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Unsubscribed | The Influencer's Agency (TIA)</title>
  </head>
  <body style="margin:0;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;">
    <div style="max-width:460px;width:100%;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:20px;padding:32px;text-align:center;box-shadow:0 12px 32px rgba(15,23,42,0.06);">
      <div style="display:inline-block;padding:5px 12px;border-radius:999px;background:#EFF6FF;border:1px solid #BFDBFE;color:#0052FF;font-size:11px;font-weight:700;letter-spacing:0.04em;margin-bottom:16px;">EMAIL PREFERENCES</div>
      <h1 style="margin:0 0 10px;font-size:22px;font-weight:800;color:#0F172A;">You've been unsubscribed</h1>
      <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#475569;"><strong>${safeEmail}</strong> will no longer receive broadcast announcements or newsletter updates from The Influencer's Agency.</p>
      <a href="https://www.theinfluencers.agency" style="display:inline-block;background:#0052FF;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:13px;padding:11px 20px;border-radius:10px;">Back to TIA</a>
    </div>
  </body>
</html>`;
}

export async function GET(request: Request) {
  return withApiObservability('GET /api/newsletter/unsubscribe', request, async () => {
    const { searchParams } = new URL(request.url);
    const email = (searchParams.get('email') || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Valid email parameter is required' },
        { status: 400 }
      );
    }

    await unsubscribeFromEmails(email);
    return new NextResponse(renderUnsubscribeHtml(email), {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  });
}

export async function POST(request: Request) {
  return withApiObservability('POST /api/newsletter/unsubscribe', request, async () => {
    const { searchParams } = new URL(request.url);
    let email = (searchParams.get('email') || '').trim().toLowerCase();

    if (!email) {
      const body = await request.json().catch(() => ({}));
      email = String(body?.email || '').trim().toLowerCase();
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Valid email address is required' },
        { status: 400 }
      );
    }

    const result = await unsubscribeFromEmails(email);
    return NextResponse.json({
      success: true,
      email: result.email,
      message: 'Unsubscribed from TIA broadcast emails.',
    });
  });
}
