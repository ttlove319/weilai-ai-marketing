import Link from 'next/link';
import { MessageCircle, ArrowRight } from 'lucide-react';

/** 图文文末咨询转化卡片：链到 /contact?from=gallery-{id}，续读插入的每篇也复用 */
export default function GalleryConsultCta({ storyId, title }: { storyId: number; title?: string }) {
  const href = `/contact?from=gallery-${storyId}`;
  return (
    <aside
      className="gallery-consult-cta mt-10 rounded-2xl border border-purple-400/30 bg-gradient-to-r from-purple-500/15 via-blue-500/10 to-cyan-500/10 p-5 md:p-6"
      aria-label="咨询这项服务"
      data-cta-from={`gallery-${storyId}`}
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-lg md:text-xl font-bold text-white">
            <MessageCircle size={20} className="text-purple-300 shrink-0" />对这项服务感兴趣？
          </p>
          <p className="mt-1 text-sm md:text-base text-gray-300 leading-relaxed">
            留下需求，我们会根据{title ? `「${title.length > 24 ? `${title.slice(0, 24)}…` : title}」` : '本文'}相关服务尽快回复；联系页也可扫码加微信。
          </p>
        </div>
        <Link
          href={href}
          prefetch={false}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-purple-600 px-6 py-3 font-bold text-white shadow-lg shadow-purple-500/25 transition-all hover:-translate-y-0.5 hover:from-blue-600 hover:to-purple-700"
        >
          咨询这项服务<ArrowRight size={18} />
        </Link>
      </div>
    </aside>
  );
}
