import path from "path";

export function getSiteId(): string {
  const raw = process.env.SITE_ID?.trim();
  return raw ? raw : "default";
}

export function getInstallLockPath(): string {
  const siteId = getSiteId();
  const filename = siteId === "default" ? "install.lock" : `install.${siteId}.lock`;
  return path.join(process.cwd(), filename);
}

export function getInstallStatePath(): string {
  const siteId = getSiteId();
  const filename =
    siteId === "default" ? "install.state.json" : `install.${siteId}.state.json`;
  return path.join(process.cwd(), filename);
}

export function getInstallReportPath(): string {
  const siteId = getSiteId();
  const filename =
    siteId === "default" ? "install-report.json" : `install-report.${siteId}.json`;
  return path.join(process.cwd(), filename);
}

