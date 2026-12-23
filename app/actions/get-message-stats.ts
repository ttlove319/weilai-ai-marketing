'use server';

import { prisma } from '@/app/lib/prisma';
import { unstable_noStore as noStore } from 'next/cache';

export async function getMessageStats() {
  noStore();
  try {
    const totalMessages = await prisma.message.count();
    return { totalMessages };
  } catch (error) {
    console.error('Error fetching message stats:', error);
    return { totalMessages: 0 };
  }
}