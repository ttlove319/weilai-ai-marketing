export type AdminUiMode = 'mobile' | 'desktop';

export function readAdminUiMode(): AdminUiMode | null {
  const match = document.cookie.match(/(?:^|;\s*)admin_ui=(mobile|desktop)(?:;|$)/);
  return (match?.[1] as AdminUiMode | undefined) || null;
}

export function setAdminUiMode(mode: AdminUiMode) {
  document.cookie = `admin_ui=${mode}; Max-Age=31536000; Path=/; SameSite=Lax`;
  window.location.reload();
}
