import { prisma } from '@/app/lib/prisma';
import NavigationManager from '../../components/NavigationManager';

export default async function NavigationPage() {
  const navigationItems = await prisma.navigation.findMany({
    orderBy: { order: 'asc' },
  });

  return <NavigationManager initialData={navigationItems} />;
}
