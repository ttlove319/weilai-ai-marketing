import { NextResponse } from 'next/server';
import { getContent, updateContent } from '../../lib/content';
import { requirePermission } from '@/app/lib/rbac';

export async function GET() {
  try {
    const data = await getContent();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch content' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    // Verify auth and permission
    try {
      await requirePermission('content:write');
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 403 });
    }

    const newContent = await request.json();
    await updateContent(newContent);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update content' }, { status: 500 });
  }
}
