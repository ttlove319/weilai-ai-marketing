export const dynamic = 'force-dynamic';

import { getContent } from '../../../lib/content';
import UpdatesManager from '../../components/UpdatesManager';

export default async function UpdatesPage() {
  const content = await getContent();

  return <UpdatesManager initialData={content} />;
}
