import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { requirePermission } from '@/app/lib/rbac';

export const runtime = 'nodejs';

const historyFile = path.join(process.cwd(), 'app', 'data', 'upgrade_history.json');

const ensureDir = () => {
  const dir = path.dirname(historyFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

export async function GET() {
  try {
    await requirePermission('admin.system.upgrade');
    if (fs.existsSync(historyFile)) {
      const content = fs.readFileSync(historyFile, 'utf-8');
      return NextResponse.json(JSON.parse(content));
    }
    return NextResponse.json([]);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requirePermission('admin.system.upgrade');
    const body = await req.json();
    const { version, content } = body;

    ensureDir();
    
    let history = [];
    if (fs.existsSync(historyFile)) {
      history = JSON.parse(fs.readFileSync(historyFile, 'utf-8'));
    }

    // Check if version already exists to avoid duplicates on refresh
    const exists = history.find((h: any) => h.version === version);
    if (exists) {
      return NextResponse.json({ success: true, record: exists, message: 'Already recorded' });
    }

    const newRecord = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      version,
      content, 
    };

    history.unshift(newRecord);
    
    fs.writeFileSync(historyFile, JSON.stringify(history, null, 2));

    return NextResponse.json({ success: true, record: newRecord });
  } catch (error) {
    console.error('Save history error:', error);
    return NextResponse.json({ error: 'Failed to save history' }, { status: 500 });
  }
}
