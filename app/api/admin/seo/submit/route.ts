
import { NextResponse } from 'next/server';
import { getSettings } from '@/app/lib/settings';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const { urls, engine } = await request.json();

    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return NextResponse.json({ error: 'URLs are required' }, { status: 400 });
    }

    const settings = await getSettings(false); // Get raw tokens (decrypted)

    let apiUrl = '';
    let body = urls.join('\n');
    
    if (engine === 'baidu') {
      const token = settings.seo?.baiduToken;
      if (!token) {
        return NextResponse.json({ error: 'Baidu Token not configured' }, { status: 400 });
      }
      const siteUrl = settings.siteUrl || 'https://www.weilai.wang';
      apiUrl = `http://data.zz.baidu.com/urls?site=${siteUrl}&token=${token}`;
    } else if (engine === 'toutiao') {
        // Toutiao API logic (placeholder for now, need token in settings)
        return NextResponse.json({ error: 'Toutiao submission not fully implemented yet (missing token storage)' }, { status: 501 });
    } else {
      return NextResponse.json({ error: 'Unsupported search engine' }, { status: 400 });
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
      },
      body: body,
    });

    const result = await response.json();

    return NextResponse.json({
      success: true,
      data: result,
    });

  } catch (error: any) {
    console.error('SEO Submission Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
