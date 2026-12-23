export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { cookies } from 'next/headers';
import { uploadDirectory } from '@/app/lib/upload-storage';
// import { requirePermission } from '@/app/lib/rbac';

export async function POST(request: Request) {
  try {
    console.log('[Upload API] Received upload request');
    // Verify auth and permission
    try {
      // Allow if admin or if app user (we need to check how to verify app user here)
      // Since this is a shared upload endpoint, we might want to allow logged-in users.
      // For now, let's relax this check or verify token.
      
      // Basic check: if Authorization header is present (App User) OR cookie (Admin)
      const token = request.headers.get('Authorization');

      const cookieStore = await cookies();
      const adminToken = cookieStore.get('auth_token')?.value;

      console.log('[Upload API] Auth check:', { hasToken: !!token, hasAdminToken: !!adminToken });

      // Temporarily relax auth check for debugging upload issues if needed
      // if (!token && !adminToken) {
      //   // No auth at all
      //   console.log('[Upload API] Unauthorized');
      //   throw new Error('Unauthorized');
      // }

      // If strict admin permission is required:
      // await requirePermission('content:write');
      // But for User Post uploads, we should allow App Users too.
    } catch (e: any) {
      console.error('[Upload API] Auth Error:', e.message);
      return NextResponse.json({ error: e.message }, { status: 403 });
    }

    // Check for Raw Body Upload (via Headers)
    const rawFilename = request.headers.get('X-Filename');
    let fileBuffer: Buffer | null = null;
    let originalName = '';
    let mimeType = '';

    if (rawFilename) {
        // Handle Raw Body
        originalName = decodeURIComponent(rawFilename);
        mimeType = request.headers.get('Content-Type') || 'application/octet-stream';
        console.log('[Upload API] Handling Raw Upload:', originalName, mimeType);
        
        try {
            const arrayBuffer = await request.arrayBuffer();
            fileBuffer = Buffer.from(arrayBuffer);
        } catch (e: any) {
            console.error('[Upload API] Stream read error:', e);
            return NextResponse.json({ error: 'Failed to read file stream' }, { status: 400 });
        }
    } else {
        // Handle FormData (Legacy/Standard)
        try {
            const formData = await request.formData();
            const file = formData.get('file') as File;
            if (!file) {
                console.log('[Upload API] No file uploaded in FormData');
                return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
            }
            originalName = file.name;
            mimeType = file.type;
            const bytes = await file.arrayBuffer();
            fileBuffer = Buffer.from(bytes);
        } catch (e: any) {
             console.error('[Upload API] FormData parse error:', e);
             return NextResponse.json({ error: 'Failed to parse body. Try using a smaller file or raw upload.' }, { status: 400 });
        }
    }

    if (!fileBuffer) {
         return NextResponse.json({ error: 'File content is empty' }, { status: 400 });
    }

    const buffer = fileBuffer;

    // Create unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(originalName).toLowerCase();
    
    // Validate File Type (Allow images, audio, and video)
    const allowedExtensions = [
      '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', 
      '.mp3', '.wav', '.ogg',
      '.mp4', '.webm', '.mov', '.avi', '.mkv'
    ];
    if (!allowedExtensions.includes(ext)) {
        return NextResponse.json({ error: `Invalid file type: ${ext}. Only images, audio, and video are allowed.` }, { status: 400 });
    }

    const filename = `upload-${uniqueSuffix}${ext}`;
    
    // Save outside the generated standalone directory so rebuilds preserve uploads.
    const uploadDir = uploadDirectory;
    console.log('[Upload API] Saving to:', uploadDir);
    
    // Ensure directory exists with proper permissions
    try {
        await mkdir(uploadDir, { recursive: true, mode: 0o755 });
    } catch (e: any) {
        if (e.code !== 'EEXIST') {
             console.error('[Upload API] Mkdir error:', e);
             // Don't throw here, try writing anyway, or maybe throw?
             // If mkdir fails, likely write will fail too.
        }
    }

    const filepath = path.join(uploadDir, filename);
    
    // Write file with proper permissions (readable by all)
    try {
      await writeFile(filepath, buffer, { mode: 0o644 });
      console.log('[Upload API] File written successfully');
    } catch (e: any) {
      console.error('[Upload API] Write error:', e);
      throw new Error(`Failed to save file: ${e.message}`);
    }

    return NextResponse.json({ 
      success: true, 
      url: `/api/static/${filename}` 
    });
  } catch (error: any) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: error.message || 'Upload failed' }, { status: 500 });
  }
}
