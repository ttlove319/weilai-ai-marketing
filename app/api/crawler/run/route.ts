import { NextResponse } from 'next/server'
import { runAllEnabledTasks } from '../../../lib/crawler'
import { requirePermission } from '@/app/lib/rbac'

export async function POST() {
  try {
    try {
      await requirePermission('system:manage');
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 403 });
    }

    const results = await runAllEnabledTasks()
    return NextResponse.json({ results })
  } catch (e) {
    return NextResponse.json({ error: 'Failed to run tasks' }, { status: 500 })
  }
}

