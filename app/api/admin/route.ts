import { NextResponse } from 'next/server';
import { updateContent } from '../../lib/content';
import { updateSettings } from '../../lib/settings';
import { cookies } from 'next/headers';
import { verifyToken } from '@/app/lib/jwt';
import { updateContentSchema } from '@/app/lib/validations';
import { sanitizeHtml } from '@/app/lib/sanitize';

export async function POST(request: Request) {
  try {
    // 1. Verify Auth (Double check, though middleware handles it)
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    
    if (!token || !(await verifyToken(token))) {
       return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    
    // 2. Validate Input
    const result = updateContentSchema.safeParse(body);
    if (!result.success) {
        return NextResponse.json({ error: 'Invalid input', details: result.error }, { status: 400 });
    }

    const { type, data } = result.data;

    // 3. Sanitize Data if needed
    // Assuming 'content' update might contain HTML
    if (type === 'content' && data.content && typeof data.content === 'string') {
        data.content = sanitizeHtml(data.content);
    }
    
    // Also sanitize settings if they contain HTML (unlikely but safe)
    if (type === 'settings') {
         // Loop through keys and sanitize strings if they look like HTML? 
         // For now, let's assume settings are mostly safe plain text, but 'siteDescription' might be used in meta tags so simple text is better.
         // If there are rich text fields in settings, sanitize them.
         if (data.footerText && typeof data.footerText === 'string') {
             data.footerText = sanitizeHtml(data.footerText);
         }
         if (data.siteDescription && typeof data.siteDescription === 'string') {
             data.siteDescription = sanitizeHtml(data.siteDescription);
         }
    }

    if (type === 'content') {
      await updateContent(data as any);
      return NextResponse.json({ success: true, message: 'Content updated successfully' });
    } else if (type === 'settings') {
      await updateSettings(data as any);
      return NextResponse.json({ success: true, message: 'Settings updated successfully' });
    } else {
      return NextResponse.json({ error: 'Invalid update type' }, { status: 400 });
    }
  } catch (error) {
    console.error('Admin update error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
