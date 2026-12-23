import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// 内部 iframe 桥接页（HandFlow 手势交互），不对外提供内容
export const metadata: Metadata = {
  title: '手势交互桥接（内部）',
  robots: { index: false, follow: false, nocache: true },
};

export default function HandFlowLayout({ children }: { children: ReactNode }) {
  return children;
}
