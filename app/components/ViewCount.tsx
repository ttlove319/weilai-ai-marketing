import { getPathViewCount } from '@/app/actions/track-visitor';
import { Eye } from 'lucide-react';

export default async function ViewCount({ slug, type = 'article' }: { slug: string, type?: 'thought' | 'article' | 'update' }) {
  try {
    let path = '';
    
    if (type === 'thought') {
      path = `/thoughts/${slug}`;
    } else if (type === 'article') {
      path = `/hot/${slug}`;
    } else if (type === 'update') {
      path = `/updates/${slug}`;
    }
    
    const count = await getPathViewCount(path);

    return (
      <div className="flex items-center gap-1.5 text-gray-400 text-sm" title="阅读量">
        <Eye size={16} />
        <span>{count}</span>
      </div>
    );
  } catch (error) {
    // 如果统计失败，返回默认值 0，不影响页面渲染
    console.error('ViewCount error:', error);
    return (
      <div className="flex items-center gap-1.5 text-gray-400 text-sm" title="阅读量">
        <Eye size={16} />
        <span>0</span>
      </div>
    );
  }
}
