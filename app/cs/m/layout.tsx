import type { ReactNode } from 'react';
import type { Viewport } from 'next';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

export const metadata = {
  title: '客服回复',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  // Chrome/Android: shrink layout when IME opens so bottom composer stays visible
  interactiveWidget: 'resizes-content',
};

export default function CsMobileLayout({ children }: { children: ReactNode }) {
  return children;
}
