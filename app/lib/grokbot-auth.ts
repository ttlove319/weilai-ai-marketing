import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export type GrokbotAuthResult = {
  ok: boolean;
  configured: boolean;
};

export function authenticateGrokbot(request: NextRequest): GrokbotAuthResult {
  const configured = process.env.GROKBOT_API_KEY?.trim();
  if (!configured) return { ok: false, configured: false };

  const authorization = request.headers.get('authorization') || '';
  const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  const supplied = bearer || request.headers.get('x-grokbot-key')?.trim() || '';
  if (!supplied) return { ok: false, configured: true };

  const expectedBuffer = Buffer.from(configured);
  const suppliedBuffer = Buffer.from(supplied);
  return {
    configured: true,
    ok: expectedBuffer.length === suppliedBuffer.length
      && timingSafeEqual(expectedBuffer, suppliedBuffer),
  };
}

export function grokbotUnauthorized() {
  return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
}

export function grokbotNotConfigured() {
  return NextResponse.json(
    { success: false, error: 'GROKBOT_API_KEY is not configured' },
    { status: 503 },
  );
}
