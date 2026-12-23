"use client";

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import ArticleEditor, { ArticleData } from '../../../components/ArticleEditor';

type HotArticle = {
  id: number
  title: string
  source: string | null
  sourceUrl: string | null
  summary: string | null
  content: string | null
  coverImage: string | null
  publishedAt: string | null
  status: string
  tags: string | null
  isSticky: boolean
}

export default function EditHotArticle() {
  const params = useParams();
  const router = useRouter();
  const [article, setArticle] = useState<HotArticle | null>(null);

  useEffect(() => {
    (async () => {
      if (!params?.id) return;
      const res = await fetch(`/api/hot-articles/${params.id}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setArticle(data);
      }
    })();
  }, [params?.id]);

  const handleSave = async (editorData: ArticleData) => {
    if (!article) return;
    
    const tagsArray = (editorData.tags || '').split(/[,，]/).map(t => t.trim()).filter(Boolean);
    const res = await fetch(`/api/hot-articles/${article.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: editorData.title,
        summary: editorData.summary,
        content: editorData.content,
        status: editorData.status,
        tags: JSON.stringify(tagsArray),
        coverImage: editorData.coverImage,
        isSticky: editorData.isSticky,
      })
    });
    
    if (res.ok) {
      alert('保存成功');
      router.push('/admin/hot-articles');
    } else {
      alert('保存失败');
    }
  };

  if (!article) return <div className="p-8 text-gray-400">加载中...</div>;

  let tagsStr = '';
  if (article.tags) {
      try {
          const parsed = JSON.parse(article.tags);
          if (Array.isArray(parsed)) tagsStr = parsed.join(', ');
          else tagsStr = String(article.tags);
      } catch (e) {
          tagsStr = String(article.tags);
      }
  }

  const articleData: ArticleData = {
      id: article.id,
      title: article.title,
      content: article.content || '',
      summary: article.summary || '',
      tags: tagsStr,
      status: article.status,
      source: article.source || undefined,
      sourceUrl: article.sourceUrl || undefined,
      coverImage: article.coverImage || undefined,
      isSticky: article.isSticky,
  };

  return (
    <div className="min-h-screen">
         <ArticleEditor
            initialData={articleData}
            onSave={handleSave}
            onCancel={() => router.push('/admin/hot-articles')}
            showDate={false}
            showSummary={true}
            showTags={true}
            showStatus={true}
            showSource={true}
            showCoverImage={true}
            titleLabel="文章标题"
         />
    </div>
  );
}
