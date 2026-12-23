import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getSiteId } from "@/app/lib/installer/paths";
import { isInstalled } from "@/app/lib/is-installed";

export async function GET() {
  const installed = isInstalled();

  if (!installed) {
    return NextResponse.json(
      { ok: false, installed: false, siteId: getSiteId(), time: new Date().toISOString() },
      { status: 503 },
    );
  }

  const prisma = new PrismaClient();
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      installed: true,
      siteId: getSiteId(),
      time: new Date().toISOString(),
    });
  } catch (e: any) {
    return NextResponse.json(
      {
        ok: false,
        installed: true,
        siteId: getSiteId(),
        time: new Date().toISOString(),
        error: String(e?.message || e),
      },
      { status: 503 },
    );
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

