import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { containsRichHtml, sanitizeArticleHtml } from '@/app/lib/article-content';
import styles from './ArticleContent.module.css';

type Props = {
  content: string | null | undefined;
  className?: string;
  id?: string;
};

export default function ArticleContent({ content, className = '', id }: Props) {
  if (!content) return null;

  const rootClassName = `article-content ${styles.root} ${className}`.trim();
  if (containsRichHtml(content)) {
    return <div id={id} className={rootClassName} dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(content) }} />;
  }

  return (
    <div id={id} className={rootClassName}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
