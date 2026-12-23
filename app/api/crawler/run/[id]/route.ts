import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { runTask } from '../../../../lib/crawler'

export async function POST(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const { id: idStr } = await ctx.params
    const id = Number(idStr)
    const result = await runTask(id)
    if ((result as any).error) {
      return NextResponse.json({ error: 'Failed to run task', detail: (result as any).error }, { status: 500 })
    }
    return NextResponse.json(result)
  } catch (e: any) {
    return NextResponse.json({ error: 'Failed to run task', detail: e?.message || String(e) }, { status: 500 })
  }
}
