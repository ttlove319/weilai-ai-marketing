import { NextResponse } from "next/server";
import { installDraftLooseSchema } from "@/app/lib/installer/schema";
import { clearInstallState, readInstallState, writeInstallState } from "@/app/lib/installer/state";
import { isInstalled } from "@/app/lib/is-installed";

export async function GET() {
  const state = await readInstallState();
  return NextResponse.json({ state });
}

export async function PUT(request: Request) {
  if (isInstalled()) {
    return NextResponse.json({ error: "系统已安装，无法更新安装草稿" }, { status: 409 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "无效的请求数据" }, { status: 400 });
  }

  const parsed = installDraftLooseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "参数校验失败", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const { step, ...draft } = parsed.data;
  const state = await writeInstallState({
    status: "idle",
    step,
    draft,
    lastError: undefined,
  });

  return NextResponse.json({ state });
}

export async function DELETE() {
  if (isInstalled()) {
    return NextResponse.json({ error: "系统已安装，无法清除安装草稿" }, { status: 409 });
  }

  await clearInstallState();
  return NextResponse.json({ ok: true });
}
