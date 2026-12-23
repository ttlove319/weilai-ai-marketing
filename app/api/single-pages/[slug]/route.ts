import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { submitIndexNow } from '@/app/lib/index-now';
// import { requirePermission } from '@/app/lib/rbac'; // Comment out to test if this causes issues

const PUBLIC_PAGE_PATHS: Record<string, string> = {
  'about-platform': '/about',
  'about-author': '/about/author',
  'contact-me': '/contact',
  'editorial-policy': '/editorial-policy',
  'ai-image-editor': '/tools/ai-image-editor',
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  console.log('API GET /api/single-pages/[slug] hit');
  try {
    const { slug } = await params;
    console.log('Fetching slug:', slug);
    
    const page = await prisma.singlepage.findUnique({
      where: { slug },
    });
    
    if (!page) {
       console.log('Page not found:', slug);
       return NextResponse.json({ message: 'Page not found' }, { status: 404 });
    }

    console.log('Page found:', page.id);
    return NextResponse.json(page);
  } catch (error) {
    console.error('Error fetching single page:', error);
    return NextResponse.json({ error: 'Internal Server Error', details: String(error) }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    // try {
    //   await requirePermission('content:write');
    // } catch (e: any) {
    //   return NextResponse.json({ error: e.message }, { status: 403 });
    // }

    const { slug } = await params;
    const body = await request.json();
    const { title, content, features } = body;

    const page = await prisma.singlepage.upsert({
      where: { slug },
      update: {
        title,
        content,
        features: typeof features === 'string' ? features : JSON.stringify(features),
      },
      create: {
        slug,
        title,
        content,
        features: typeof features === 'string' ? features : JSON.stringify(features),
      },
    });

    const publicPath = PUBLIC_PAGE_PATHS[slug];
    if (publicPath) {
      await submitIndexNow(`https://www.weilai.wang${publicPath}`);
    }

    return NextResponse.json(page);
  } catch (error) {
    console.error('Error updating single page:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
