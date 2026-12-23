import CrawlerManager from '../../components/CrawlerManager';
import { initScheduler } from '../../../lib/scheduler';

export default async function CrawlerPage() {
  await initScheduler();
  return <CrawlerManager />;
}
