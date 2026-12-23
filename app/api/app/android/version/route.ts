import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const file = path.join(process.cwd(), "public", "downloads", "android", "version.json");
    const metadata = JSON.parse(await readFile(file, "utf8"));
    const publicOrigin = "https://www.weilai.wang";
    const apkUrl = new URL(metadata.apkPath, publicOrigin).toString();
    return NextResponse.json(
      { ...metadata, apkUrl },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } },
    );
  } catch {
    return NextResponse.json({ error: "Android version metadata is unavailable" }, { status: 503 });
  }
}
