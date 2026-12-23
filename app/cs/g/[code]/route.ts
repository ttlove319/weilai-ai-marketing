import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { signToken } from '@/app/lib/jwt';
import { verifyCsMagicToken } from '@/lib/csMagicLink';

const SITE_ORIGIN = 'https://www.weilai.wang';

function failHtml(reason: string, message: string) {
  const login = `${SITE_ORIGIN}/admin/login?error=${encodeURIComponent(reason)}`;
  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>需要登录</title></head><body style="font-family:system-ui;padding:24px"><p>${message}</p><p><a href="${login}">前往登录</a></p></body></html>`;
  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function bridgeHtml(code: string, destWithH: string) {
  // Always land with ?h= after attempting same-origin fetch Set-Cookie.
  // Feishu WebView often reports fetch OK but drops Set-Cookie; without h= that
  // still dumps the user on /admin/login. Middleware accepts via=cs_feishu_magic.
  const codeJson = JSON.stringify(code);
  const destJson = JSON.stringify(destWithH);
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>正在进入客服会话</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;background:#0b1220;color:#e8eefc}
.card{max-width:420px;padding:24px 28px;border-radius:16px;background:#121a2b;box-shadow:0 10px 40px rgba(0,0,0,.35)}
a{color:#7db7ff}
</style>
</head>
<body>
<div class="card">
<p>正在进入客服会话…</p>
<p id="tip">请稍候</p>
<p><a id="go" href=${destJson}>点击继续</a></p>
</div>
<script>
(async function () {
  var code = ${codeJson};
  var handoff = ${destJson};
  var tip = document.getElementById('tip');
  try {
    var res = await fetch('/api/auth/cs-session', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code })
    });
    var data = await res.json().catch(function () { return {}; });
    if (res.ok && data && data.ok) {
      tip.textContent = '登录成功，正在跳转…';
      // Prefer server dest+token if present; always keep h= for this navigation.
      if (data.dest && data.token) {
        var u = data.dest.split('?')[0] + '?h=' + encodeURIComponent(data.token);
        location.replace(u);
        return;
      }
      location.replace(handoff);
      return;
    }
  } catch (e) {}
  tip.textContent = '改用备用通道…';
  location.replace(handoff);
})();
</script>
</body>
</html>`;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> | { code: string } }
) {
  const params = await Promise.resolve(context.params);
  const code = String(params?.code || '').trim();

  const magic = await verifyCsMagicToken(code);
  if (!magic) {
    return failHtml('cs_magic_invalid', '链接无效或已过期，请从飞书通知重新打开（必须点新卡片）。');
  }

  try {
    const conversation = await prisma.conversation.findUnique({
      where: { id: magic.conversationId },
      select: { id: true },
    });
    if (!conversation) {
      return failHtml('cs_magic_conversation', '会话不存在或已删除。');
    }

    let admin = await prisma.adminuser.findUnique({
      where: { username: magic.adminUsername },
      include: { adminrole: true },
    });
    if (!admin || admin.status !== 'active') {
      admin = await prisma.adminuser.findFirst({
        where: { status: 'active' },
        include: { adminrole: true },
        orderBy: { createdAt: 'asc' },
      });
    }
    if (!admin) {
      return failHtml('cs_magic_no_admin', '未找到可用客服账号。');
    }

    // Pre-mint handoff JWT for middleware fallback (?h=) if fetch Set-Cookie fails.
    const authToken = await signToken({
      id: admin.id,
      username: admin.username,
      role: admin.adminrole?.name,
      via: 'cs_feishu_magic',
    });
    const dest = new URL(`${SITE_ORIGIN}/cs/m/${conversation.id}`);
    dest.searchParams.set('h', authToken);

    return new NextResponse(bridgeHtml(code, dest.toString()), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[cs/g] failed:', error);
    return failHtml('cs_magic_error', '打开失败，请稍后重试。');
  }
}
