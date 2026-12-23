import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getSettings } from '@/app/lib/settings';

export async function POST() {
  try {
    const settings = await getSettings();
    const retentionDays = settings.csChatRetentionDays || 30;
    
    // Calculate cutoff date
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
    
    // Find conversations to delete (updatedAt < cutoffDate)
    const result = await prisma.conversation.deleteMany({
      where: {
        updatedAt: {
          lt: cutoffDate,
        },
      },
    });

    return NextResponse.json({ 
      success: true, 
      count: result.count,
      message: `Deleted ${result.count} conversations older than ${retentionDays} days.` 
    });
  } catch (error) {
    console.error('Cleanup error:', error);
    return NextResponse.json({ error: 'Failed to cleanup conversations' }, { status: 500 });
  }
}
