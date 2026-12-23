import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/app/lib/prisma'
import { cookies } from 'next/headers'

export async function GET(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idStr } = await ctx.params
    const id = Number(idStr)
    const rows = await prisma.$queryRaw<Array<any>>`SELECT * FROM CrawlTask WHERE id = ${id} LIMIT 1`
    const task = rows[0]
    if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(task)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch task' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const { id: idStr } = await ctx.params
    const id = Number(idStr)
    const body = await request.json()
    const selectorsStr = body.selectors ? (typeof body.selectors === 'string' ? body.selectors : JSON.stringify(body.selectors)) : undefined
    const fields: string[] = []
    const values: any[] = []
    if (body.name !== undefined) { fields.push('name = ?'); values.push(body.name) }
    if (body.sourceUrl !== undefined) { fields.push('sourceUrl = ?'); values.push(body.sourceUrl) }
    if (body.sourceDomain !== undefined) { fields.push('sourceDomain = ?'); values.push(body.sourceDomain) }
    if (selectorsStr !== undefined) { fields.push('selectors = ?'); values.push(selectorsStr) }
    if (body.cron !== undefined) { fields.push('cron = ?'); values.push(body.cron) }
    if (body.limit !== undefined) { fields.push('`limit` = ?'); values.push(Number(body.limit)) }
    if (body.excludeSelectors !== undefined) { fields.push('excludeSelectors = ?'); values.push(body.excludeSelectors) }
    if (body.listExcludeSelectors !== undefined) { fields.push('listExcludeSelectors = ?'); values.push(body.listExcludeSelectors) }
    if (body.enabled !== undefined) { fields.push('enabled = ?'); values.push(Number(!!body.enabled)) }
    fields.push('updatedAt = CURRENT_TIMESTAMP')
    await prisma.$executeRawUnsafe(`UPDATE CrawlTask SET ${fields.join(', ')} WHERE id = ?`, ...values, id)
    const row = await prisma.$queryRaw<Array<any>>`SELECT * FROM CrawlTask WHERE id = ${id} LIMIT 1`
    return NextResponse.json(row[0])
  } catch (e: any) {
    return NextResponse.json({ error: 'Failed to update task', detail: e?.message || String(e) }, { status: 500 })
  }
}

export async function DELETE(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const { id: idStr } = await ctx.params
    const id = Number(idStr)
    // Force delete associated articles first to avoid FK constraints
    try {
      await prisma.$executeRawUnsafe('DELETE FROM HotArticle WHERE taskId = ?', id)
    } catch (e: any) {
      console.error('Delete HotArticle failed:', e)
    }
    
    // Then delete the task
    await prisma.$executeRawUnsafe('DELETE FROM CrawlTask WHERE id = ?', id)

    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: 'Failed to delete task', detail: e?.message || String(e) }, { status: 500 })
  }
}
