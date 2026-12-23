import { getVisitorStats } from '@/app/actions/track-visitor';
import StatisticsClient from '@/app/admin/components/StatisticsClient';

export default async function StatisticsPage() {
  const stats = await getVisitorStats();

  return (
    <div className="space-y-4">


      <StatisticsClient stats={stats} />
    </div>
  );
}
