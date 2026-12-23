
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json({ error: 'URL parameter is required' }, { status: 400 });
  }

  try {
    // Only proxy for specific domains or protocols if needed
    if (!url.startsWith('http')) {
       return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
    }

    // Special handling for Douyin video URLs that redirect
    if (url.includes('douyin.com')) {
      const response = await fetch(url, {
        method: 'HEAD',
        redirect: 'manual', // Don't follow redirects automatically
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
      });

      const location = response.headers.get('location');
      if (location) {
        // Return a redirect to the actual video location with CORS headers
        return NextResponse.redirect(location, {
          status: 302,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, OPTIONS',
            'Referrer-Policy': 'no-referrer',
          }
        });
      }
    }

    // Handle Qiniu HTTP URLs by proxying the content (streaming) to avoid mixed content issues
    if (url.includes('clouddn.com') || url.includes('http://')) {
        try {
            const response = await fetch(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
                }
            });

            if (!response.ok) {
                return NextResponse.json({ error: `Failed to fetch video: ${response.statusText}` }, { status: response.status });
            }

            const contentType = response.headers.get('content-type') || 'video/mp4';
            const contentLength = response.headers.get('content-length');

            // Create a new response with the video stream
            const headers = new Headers();
            headers.set('Content-Type', contentType);
            if (contentLength) headers.set('Content-Length', contentLength);
            headers.set('Access-Control-Allow-Origin', '*');
            headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
            headers.set('Cache-Control', 'public, max-age=3600');

            return new NextResponse(response.body, {
                status: 200,
                headers,
            });
        } catch (error) {
            console.error('Stream proxy error:', error);
            return NextResponse.json({ error: 'Failed to stream video' }, { status: 500 });
        }
    }

    // Default: Redirect to the original URL but add CORS headers (browser handles redirect)
    // Note: If the original URL is not a redirect, this just redirects to it.
    // If we want to proxy the stream, we would need to pipe the body.
    // Here we assume most issues are due to Referer/CORS on redirects.
    
    // For direct video files, redirecting is fine.
    return NextResponse.redirect(url, {
      status: 302,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Referrer-Policy': 'no-referrer',
      }
    });

  } catch (error) {
    console.error('Proxy error:', error);
    return NextResponse.json({ error: 'Proxy failed' }, { status: 500 });
  }
}
