import { prisma } from './prisma';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { isInstalled } from './is-installed';
import { NavigationItem } from '../types';

const getCachedNavigation = unstable_cache(async function getNavigation(): Promise<NavigationItem[]> {
  // Consistent with prisma.ts: if installed, trust the DB connection
  if (!isInstalled()) {
      const dbUrl = process.env.DATABASE_URL || '';
      if (!dbUrl || dbUrl.includes('your_db_user') || dbUrl.includes('placeholder')) {
        return [];
      }
  }

  try {
    return await prisma.navigation.findMany({
      orderBy: { order: 'asc' },
      select: {
        id: true,
        label: true,
        href: true,
        order: true,
        position: true,
        banner: true,
        parentId: true,
        isSystem: true,
      }
    });
  } catch (error) {
    // console.error('Error fetching navigation:', error);
    return [];
  }
}, ['site-navigation'], { revalidate: 60, tags: ['site-navigation'] });

export const getNavigation = cache(getCachedNavigation);
