
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;

  // Security check: prevent directory traversal
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
  }

  const audioDir = path.join(process.cwd(), 'public', 'audio', 'tts');
  const filePath = path.join(audioDir, filename);

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const fileStream = fs.createReadStream(filePath);
  
  // @ts-ignore - ReadableStream/Node stream compatibility
  const stream = new ReadableStream({
    start(controller) {
      fileStream.on('data', (chunk) => controller.enqueue(chunk));
      fileStream.on('end', () => controller.close());
      fileStream.on('error', (err) => controller.error(err));
    }
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': fileSize.toString(),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
