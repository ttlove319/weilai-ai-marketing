import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { callArkChat } from '@/app/lib/ark-chat';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const title = body?.title;
  const mode = body?.mode;
  const templateId = body?.templateId;

  if (!title) {
    return NextResponse.json({ error: '请输入文章标题' }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode('\n'));
      const keepAlive = setInterval(() => {
        controller.enqueue(encoder.encode('\n'));
      }, 15_000);

      (async () => {
        try {

          let prompt = '';
          if (templateId) {
            try {
              const template = await prisma.prompttemplate.findUnique({
                where: { id: templateId }
              });

              if (template && template.isActive) {
                prompt = template.content
                  .replace(/\{\{title\}\}/g, title)
                  .replace(/\{title\}/g, title)
                  .replace(/\{\{mode\}\}/g, mode || '深度长文')
                  .replace(/\{mode\}/g, mode || '深度长文');

                if (!prompt.includes('JSON')) {
                  prompt += `
                     
                     请只返回合法的 JSON 格式:
                      {
                        "title": "最终使用的标题",
                        "summary": "文章摘要",
                        "content": "HTML格式的文章正文"
                      }
                     `;
                }
              }
            } catch (e) {
              console.error('Error fetching template:', e);
            }
          }

          if (!prompt) {
            prompt = `
          你是一个专业的文章创作者。
          请根据以下标题，创作一篇内容丰富、结构清晰的文章。
          
          文章标题: "${title}"
          创作模式: ${mode || '深度长文'}
          
          要求:
          1. 文章内容要充实，逻辑通顺，分段落撰写。
          2. 使用 HTML 格式返回文章正文 (content)，包含适当的标签如 <p>, <h2>, <h3>, <ul>, <li>, <strong> 等。不要包含 <html>, <body> 标签。
          3. 生成一个吸引人的标题 (title)，可以对原标题进行优化。
          4. 生成一个简短的摘要 (summary)，1-3句话。
          5. 字数控制在 ${mode === '短文' ? '300-500' : '800-1500'} 字左右。
          ${mode === '深度思考' ? '6. 在生成正文前，请先进行深度思考，分析文章的核心论点、结构和受众。' : ''}
          7. 只返回一个 JSON 对象。
          
          请只返回合法的 JSON 格式:
          {
            "title": "最终使用的标题",
            "summary": "文章摘要",
            "content": "HTML格式的文章正文"
          }
        `;
          }

          const responseText = await callArkChat([{ role: 'user', content: prompt }], 'batch-generate');

          let jsonStr = responseText.trim();
          const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            jsonStr = jsonMatch[0];
          }

          if (jsonStr.startsWith('```json')) {
            jsonStr = jsonStr.replace(/^```json\n?/, '').replace(/\n?```$/, '');
          } else if (jsonStr.startsWith('```')) {
            jsonStr = jsonStr.replace(/^```\n?/, '').replace(/\n?```$/, '');
          }

          let result: any;
          try {
            result = JSON.parse(jsonStr);
          } catch (e) {
            console.error('JSON Parse Error:', jsonStr);
            throw new Error('AI返回格式错误，请重试');
          }

          controller.enqueue(encoder.encode(JSON.stringify(result)));
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          controller.enqueue(encoder.encode(JSON.stringify({ error: msg })));
        } finally {
          clearInterval(keepAlive);
          controller.close();
        }
      })();
    }
  });

  return new NextResponse(stream, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no'
    }
  });
}
