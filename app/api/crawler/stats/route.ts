import { NextResponse } from 'next/server'
import { prisma } from '@/app/lib/prisma'

export async function GET() {
  try {
    const totalResult = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*) as count FROM HotArticle`
    const totalCollected = Number(totalResult[0]?.count || 0)

    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)
    const todayStr = startOfDay.toISOString().slice(0, 19).replace('T', ' ')

    const todayResult = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*) as count FROM HotArticle WHERE createdAt >= ${todayStr}`
    const todayCollected = Number(todayResult[0]?.count || 0)

    return NextResponse.json({ totalCollected, todayCollected })
  } catch (e) {
    console.error('Failed to fetch crawler stats:', e)
    // Fallback to 0 if table doesn't exist or other error
    return NextResponse.json({ totalCollected: 0, todayCollected: 0 })
  }
}
