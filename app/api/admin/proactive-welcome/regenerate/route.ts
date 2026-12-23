import { NextResponse } from 'next/server';
import { readProactiveRegenStatus, startProactiveRegeneration } from '@/app/lib/proactive-welcome-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ success: true, ...(await readProactiveRegenStatus()) }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST() {
  const result = await startProactiveRegeneration();
  return NextResponse.json({ success: true, started: result.started, ...result.status }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
}
