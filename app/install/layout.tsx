import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// 安装向导页，安装完成后不应被收录
export const metadata: Metadata = {
  title: '安装向导',
  robots: { index: false, follow: false, nocache: true },
};

export default function InstallLayout({ children }: { children: ReactNode }) {
  return children;
}
