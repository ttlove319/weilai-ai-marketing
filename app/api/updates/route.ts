import { NextResponse } from 'next/server';
import { getUpdatesPage } from '@/app/lib/get-updates-page';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '10');
  const tag = searchParams.get('tag');
  const search = searchParams.get('search');

  try {
    const { items } = await getUpdatesPage({
      page,
      perPage: limit,
      tag,
      search
    });

    return NextResponse.json(items);
  } catch (error) {
    console.error('Failed to fetch updates:', error);
    return NextResponse.json({ error: 'Failed to fetch updates' }, { status: 500 });
  }
}
