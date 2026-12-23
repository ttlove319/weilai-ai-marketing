import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';

export const dynamic = 'force-dynamic';

function resolvePodcastPath(filename: string) {
  if (!/^[a-f0-9]{16}_[a-f0-9]{64}\.mp3$/i.test(filename)) return null;
  const runtimeRoot = process.cwd();
  const siteRoot = runtimeRoot.endsWith(path.join('.next', 'standalone'))
    ? path.resolve(runtimeRoot, '..', '..')
    : runtimeRoot;
  return path.join(siteRoot, 'public', 'podcasts', filename);
}

async function serve(request: NextRequest, filename: string, includeBody: boolean) {
  const filePath = resolvePodcastPath(filename);
  if (!filePath) return new NextResponse('Invalid filename', { status: 400 });

  try {
    const stat = await fs.stat(filePath);
    const range = request.headers.get('range');
    const commonHeaders = {
      'Content-Type': 'audio/mpeg',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Access-Control-Allow-Origin': '*'
    };

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match) return new NextResponse(null, { status: 416 });
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= stat.size) {
        return new NextResponse(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${stat.size}` }
        });
      }
      const buffer = includeBody ? (await fs.readFile(filePath)).subarray(start, end + 1) : null;
      return new NextResponse(buffer, {
        status: 206,
        headers: {
          ...commonHeaders,
          'Content-Length': String(end - start + 1),
          'Content-Range': `bytes ${start}-${end}/${stat.size}`
        }
      });
    }

    const buffer = includeBody ? await fs.readFile(filePath) : null;
    return new NextResponse(buffer, {
      status: 200,
      headers: { ...commonHeaders, 'Content-Length': String(stat.size) }
    });
  } catch (error: any) {
    if (error?.code === 'ENOENT') return new NextResponse('File not found', { status: 404 });
    console.error('[Podcast Audio] Read error:', error);
    return new NextResponse('Internal server error', { status: 500 });
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  return serve(request, filename, true);
}

export async function HEAD(request: NextRequest, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  return serve(request, filename, false);
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Range, Content-Type',
      'Access-Control-Max-Age': '86400'
    }
  });
}
