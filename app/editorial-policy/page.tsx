import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: '编辑与引用政策',
  description:
    '了解未来已来 AI 门户的内容来源、事实核验流程、AI 辅助说明、更正机制与引用规范。本页说明我们如何标注信息出处、如何处理随时间变化的数据，以及读者在其他平台引用本站内容时应保留的标题、日期与规范链接。',
  keywords: '编辑政策, 引用规范, 内容来源, 事实核验, AI 辅助说明, 更正机制, 未来已来',
  alternates: { canonical: 'https://www.weilai.wang/editorial-policy' },
  openGraph: {
    title: '编辑与引用政策 | 未来已来',
    description: '内容来源、事实核验、AI 辅助、更新与引用原则。',
    type: 'website',
    url: 'https://www.weilai.wang/editorial-policy',
    siteName: '未来已来',
    locale: 'zh_CN',
    images: [{ url: 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png', alt: '编辑与引用政策 | 未来已来' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '编辑与引用政策 | 未来已来',
    description: '内容来源、事实核验、AI 辅助、更新与引用原则。',
    images: ['https://www.weilai.wang/uploads/upload-1769093322120-723992915.png'],
  },
};

export default function EditorialPolicyPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: '编辑与引用政策',
    url: 'https://www.weilai.wang/editorial-policy',
    inLanguage: 'zh-CN',
    isPartOf: { '@id': 'https://www.weilai.wang/#website' },
    publisher: { '@id': 'https://www.weilai.wang/#organization' },
    dateModified: '2026-09-12',
  };

  return (
    <main className="min-h-screen bg-[#02103d] px-5 py-20 text-slate-200 md:px-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <article className="mx-auto max-w-3xl rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl md:p-10">
        <header className="mb-10 border-b border-white/10 pb-8">
          <p className="public-cyan-readable mb-3 text-sm text-cyan-300">未来已来 AI 门户</p>
          <h1 className="text-3xl font-bold text-white md:text-4xl">编辑与引用政策</h1>
          <p className="mt-4 text-sm text-slate-400">最近更新：2026 年 9 月 12 日</p>
        </header>

        <div className="space-y-8 leading-8">
          <section>
            <h2 className="mb-3 text-xl font-semibold text-white">内容来源</h2>
            <p>资讯类内容会尽可能标明信息来源并链接至原始页面。转载、汇编或二次解读内容不替代原始资料；对于会随时间变化的信息，请读者结合发布日期并核对原始来源。</p>
          </section>
          <section>
            <h2 className="mb-3 text-xl font-semibold text-white">核验与更正</h2>
            <p>发布前优先核对名称、日期、版本、数据和直接引语。发现事实性错误后，我们会修正文稿；对结论有实质影响的变更应在正文中说明。欢迎通过联系页面提交更正线索。</p>
          </section>
          <section>
            <h2 className="mb-3 text-xl font-semibold text-white">AI 辅助说明</h2>
            <p>AI 工具可用于资料整理、摘要、翻译或表达优化，但不被视为事实来源。涉及关键事实、判断和引用时，仍应回到可核验的人类作者、机构公告、产品文档或研究资料。</p>
          </section>
          <section>
            <h2 className="mb-3 text-xl font-semibold text-white">引用本站</h2>
            <p>引用时请保留文章标题、发布日期和对应规范链接。若文章标有原始来源，建议同时引用原始资料。站内内容仅用于一般信息分享，不构成投资、法律或医疗建议。</p>
          </section>
        </div>

        <nav className="mt-10 flex flex-wrap gap-4 border-t border-white/10 pt-8 text-sm">
          <Link href="/about" className="public-cyan-readable text-cyan-300 hover:text-cyan-200">关于我们</Link>
          <Link href="/about/author" className="public-cyan-readable text-cyan-300 hover:text-cyan-200">作者介绍</Link>
          <Link href="/contact" className="public-cyan-readable text-cyan-300 hover:text-cyan-200">联系与更正</Link>
        </nav>
      </article>
    </main>
  );
}
