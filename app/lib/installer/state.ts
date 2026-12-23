import fs from "fs/promises";
import { getInstallStatePath, getSiteId } from "./paths";
import type { InstallDraft } from "./schema";

export type InstallStateStatus = "idle" | "running" | "failed" | "completed";

export type InstallState = {
  version: 1;
  siteId: string;
  status: InstallStateStatus;
  step: number;
  draft?: Partial<Omit<InstallDraft, "step">>;
  startedAt?: string;
  updatedAt: string;
  lastError?: string;
  logsTail?: string[];
};

export async function readInstallState(): Promise<InstallState | null> {
  const statePath = getInstallStatePath();
  try {
    const raw = await fs.readFile(statePath, "utf8");
    return JSON.parse(raw) as InstallState;
  } catch {
    return null;
  }
}

export async function writeInstallState(next: Partial<InstallState>): Promise<InstallState> {
  const existing = await readInstallState();
  const merged: InstallState = {
    version: 1,
    siteId: getSiteId(),
    status: existing?.status ?? "idle",
    step: existing?.step ?? 1,
    updatedAt: new Date().toISOString(),
    ...existing,
    ...next,
  };

  const statePath = getInstallStatePath();
  await fs.writeFile(statePath, JSON.stringify(merged, null, 2));
  return merged;
}

export async function appendInstallLog(line: string): Promise<void> {
  const state = (await readInstallState()) ?? {
    version: 1,
    siteId: getSiteId(),
    status: "idle" as const,
    step: 1,
    updatedAt: new Date().toISOString(),
    logsTail: [],
  };

  const nextTail = [...(state.logsTail ?? []), line].slice(-200);
  await writeInstallState({
    logsTail: nextTail,
  });
}

export async function clearInstallState(): Promise<void> {
  const statePath = getInstallStatePath();
  try {
    await fs.unlink(statePath);
  } catch {}
}
