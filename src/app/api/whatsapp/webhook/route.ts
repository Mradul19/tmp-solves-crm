import { NextResponse } from 'next/server';
import { appendAutomationLog, mutateDb } from '@/lib/store/repository';

/**
 * Official Meta WhatsApp Business Platform Webhook Endpoint.
 * GET handles Meta hub.challenge verification.
 * POST handles delivery status updates & opt-in/reply callbacks.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge || '', { status: 200 });
  }
  return NextResponse.json({ error: 'Webhook verification failed' }, { status: 403 });
}

export async function POST(req: Request) {
  try {
    const payload = await req.json();
    await mutateDb((db) => {
      appendAutomationLog(db, {
        rule: 'WhatsApp Webhook Callback',
        triggerEntity: 'meta_webhook',
        detail: `Received Meta webhook payload (${JSON.stringify(payload).slice(0, 140)}...)`,
        actorName: 'Meta Cloud API',
      });
    });
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
  }
}
