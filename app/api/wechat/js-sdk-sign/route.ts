import { NextRequest, NextResponse } from "next/server";
import { createJsSdkSignature } from "@/lib/wechat";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const ALLOWED_HOSTS = new Set(["www.weilai.wang", "weilai.wang"]);

function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

function pickUrl(req: NextRequest, bodyUrl?: unknown): string | null {
  const fromQuery = req.nextUrl.searchParams.get("url");
  if (fromQuery) return fromQuery;
  if (typeof bodyUrl === "string" && bodyUrl) return bodyUrl;
  return null;
}

function validatePageUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: "invalid url" };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "invalid protocol" };
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { ok: false, error: "host not allowed" };
  }
  // Sign exact URL without hash
  const url = parsed.toString().split("#")[0];
  return { ok: true, url };
}

async function handle(req: NextRequest, bodyUrl?: unknown) {
  const raw = pickUrl(req, bodyUrl);
  if (!raw) return noStoreJson({ error: "url required" }, 400);
  const checked = validatePageUrl(raw);
  if (!checked.ok) return noStoreJson({ error: checked.error }, 400);
  try {
    const sig = await createJsSdkSignature(checked.url);
    return noStoreJson({
      appId: sig.appId,
      timestamp: sig.timestamp,
      nonceStr: sig.nonceStr,
      signature: sig.signature,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "sign failed";
    // Do not leak secrets; errcode-only messages are fine
    return noStoreJson({ error: "sign failed", detail: msg }, 502);
  }
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  let bodyUrl: unknown;
  try {
    const body = await req.json();
    bodyUrl = body?.url;
  } catch {
    bodyUrl = undefined;
  }
  return handle(req, bodyUrl);
}
