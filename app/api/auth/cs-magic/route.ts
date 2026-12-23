import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { signToken } from '@/app/lib/jwt';
import { verifyCsMagicToken } from '@/lib/csMagicLink';

const SITE_ORIGIN = 'https://www.weilai.wang';

function failHtml(reason: string, message: string) {
  const login = `${SITE_ORIGIN}/admin/login?error=${encodeURIComponent(reason)}`;
  return new NextResponse(
    `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"/><title>需要登录</title></head><body><p>${message}</p><a href="${login}">前往登录</a></body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  );
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('t') || '';
  const magic = await verifyCsMagicToken(token);
  if (!magic) return failHtml('cs_magic_invalid', '链接无效或已过期，请点新卡片。');

  try {
    const conversation = await prisma.conversation.findUnique({
      where: { id: magic.conversationId },
      select: { id: true },
    });
    if (!conversation) return failHtml('cs_magic_conversation', '会话不存在。');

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
    if (!admin) return failHtml('cs_magic_no_admin', '未找到客服账号。');

    const authToken = await signToken({
      id: admin.id,
      username: admin.username,
      role: admin.adminrole?.name,
      via: 'cs_feishu_magic',
    });
    const dest = new URL(`${SITE_ORIGIN}/cs/m/${conversation.id}`);
    dest.searchParams.set('h', authToken);

    // Same bridge pattern as /cs/g for legacy long links
    const codeOrToken = token.includes('.') ? '' : token;
    const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>正在进入客服会话</title></head><body>
<p>正在进入…</p><p><a href="${dest.toString()}">点击继续</a></p>
<script>
(async function(){
  try {
    var body = ${token.includes('.') ? `{token:${JSON.stringify(token)},conversationId:${JSON.stringify(conversation.id)}}` : `{code:${JSON.stringify(token)}}`};
    var res = await fetch('/api/auth/cs-session',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    var data = await res.json().catch(function(){return {};});
    if(res.ok && data && data.ok && data.dest){ location.replace(data.dest); return; }
  } catch(e) {}
  location.replace(${JSON.stringify(dest.toString())});
})();
</script></body></html>`;

    return new NextResponse(html, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('[cs-magic] failed:', error);
    return failHtml('cs_magic_error', '打开失败。');
  }
}
