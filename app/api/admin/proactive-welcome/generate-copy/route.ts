import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { callArkChat } from '@/app/lib/ark-chat';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({})) as { kind?: 'welcome' | 'closing'; templateId?: string; currentText?: string };
  if (!['welcome', 'closing'].includes(body.kind || '') || !body.templateId) return NextResponse.json({ error: '请选择生成类型和提示词模板' }, { status: 400 });
  const template = await prisma.prompttemplate.findUnique({ where: { id: body.templateId } });
  if (!template || !template.isActive) return NextResponse.json({ error: '提示词模板不存在或已停用' }, { status: 404 });
  const target = body.kind === 'welcome' ? '进站欢迎词' : '官网介绍与收尾词';
  const limit = body.kind === 'welcome' ? 70 : 150;
  const content = await callArkChat([
    { role: 'system', content: `你只为“未来已来”官网主动欢迎语音生成${target}。严格返回 JSON：{"text":"最终可直接朗读的中文"}。不要输出 Markdown、标题、说明、引号或表情；语气温柔可爱、自然口语化；使用“喔”而不是“嗯”；最多 ${limit} 个汉字；不得生成名言。结果只进入脚本配置，不进入客服会话。` },
    { role: 'user', content: `请严格参考下面提示词库模板生成${target}：\n\n${template.content}\n\n当前文案仅供避免偏离品牌：\n${String(body.currentText || '').trim()}` },
  ], `proactive-welcome-${body.kind}`, { temperature: 0.7, json: true, maxTokens: 300 });
  let text = '';
  try { text = String((JSON.parse(content.replace(/^```json\s*|\s*```$/g, '')) as { text?: string }).text || ''); }
  catch { text = content; }
  text = text.replace(/^['“”"]+|['“”"]+$/g, '').replace(/嗯/g, '喔').trim();
  if (!text) return NextResponse.json({ error: '模型未生成有效文案' }, { status: 502 });
  return NextResponse.json({ success: true, kind: body.kind, text, template: { id: template.id, name: template.name, scene: template.scene } });
}
