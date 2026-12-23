'use client';

import { useEffect, useState } from 'react';
import AdminHeader from './AdminHeader';
import AdminSidebar from './AdminSidebar';
import MainContentWrapper from './MainContentWrapper';
import MobileAdminShell from './MobileAdminShell';
import { readAdminUiMode, setAdminUiMode, type AdminUiMode } from './admin-ui-mode';

export default function AdminShellSwitch({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AdminUiMode | null>(null);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setMode(readAdminUiMode() || (media.matches ? 'mobile' : 'desktop'));
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  if (!mode) return <div className="min-h-dvh bg-gray-950" />;
  if (mode === 'mobile') return <MobileAdminShell>{children}</MobileAdminShell>;

  return (
    <div className="h-screen bg-gray-950/90 text-gray-100 overflow-hidden">
      <AdminSidebar />
      <MainContentWrapper>
        <AdminHeader />
        <main className="flex-1 px-8 pb-8 pt-24 overflow-y-auto flex flex-col">{children}</main>
      </MainContentWrapper>
      <button
        type="button"
        onClick={() => setAdminUiMode('mobile')}
        className="fixed bottom-4 right-4 z-[120] rounded-full bg-purple-600 px-4 py-3 text-sm font-semibold text-white shadow-xl md:hidden"
      >
        移动版
      </button>
    </div>
  );
}
