import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const url = searchParams.get('url');
  // Handle filename encoding properly
  let filename = searchParams.get('filename') || 'video.mp4';
  
  // Basic sanitization
  filename = filename.replace(/[<>:"/\\|?*]/g, '_');

  if (!url) {
    return new NextResponse('Missing URL parameter', { status: 400 });
  }

  try {
    // Dynamic headers based on URL
    const headers: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    };

    if (url.includes('douyin') || url.includes('aweme.snssdk.com')) {
        headers['Referer'] = 'https://www.douyin.com/';
        headers['User-Agent'] = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1';
    } else if (url.includes('bilibili') || url.includes('bilivideo.com')) {
        headers['Referer'] = 'https://www.bilibili.com/';
    }

    const response = await fetch(url, { headers });

    if (!response.ok) {
      console.error(`Proxy fetch failed: ${response.status} ${response.statusText} for ${url}`);
      return new NextResponse(`Failed to fetch video: ${response.statusText}`, { status: response.status });
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const contentLength = response.headers.get('content-length');

    const responseHeaders = new Headers();
    // Use encodeURIComponent for filename to support Chinese characters safely in modern browsers
    responseHeaders.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    responseHeaders.set('Content-Type', contentType);
    if (contentLength) {
      responseHeaders.set('Content-Length', contentLength);
    }

    // @ts-ignore - ReadableStream is compatible with NextResponse body
    return new NextResponse(response.body, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('Proxy download error:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
