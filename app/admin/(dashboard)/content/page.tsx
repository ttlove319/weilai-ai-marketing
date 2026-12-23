import Link from 'next/link';
import { getContent } from '../../../lib/content';
import ContentEditor from '../../components/ContentEditor';

export default async function ContentPage() {
  const content = await getContent();

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div className="flex items-center justify-between gap-3 bg-gray-900/90 border-x-0 md:border border-gray-800 rounded-none md:rounded-xl p-4">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-purple-500"></div>
          <span className="text-sm text-gray-300">隐私政策</span>
        </div>
        <Link
          href="/admin/settings?tab=privacy"
          className="shrink-0 px-3 py-2 rounded-lg bg-purple-600 text-white text-sm hover:bg-purple-500 transition-colors"
        >
          编辑隐私设置
        </Link>
      </div>
      <ContentEditor initialData={content} />
    </div>
  );
}
