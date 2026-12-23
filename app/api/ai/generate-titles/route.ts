import { NextRequest, NextResponse } from 'next/server';
import { callArkChat } from '@/app/lib/ark-chat';

export async function POST(req: NextRequest) {
  try {
    const { topic, count } = await req.json();

    if (!topic) {
      return NextResponse.json({ error: '请输入核心主题' }, { status: 400 });
    }

    const generateCount = count || 5;
    
    const prompt = `
      作为一个专业的自媒体策划，请根据核心主题 "${topic}"，
      构思 ${generateCount} 个吸引眼球的文章标题。
      
      要求：
      1. 标题要具有吸引力，可以是痛点型、干货型、悬念型或热点型。
      2. 覆盖该主题的不同切入点。
      3. 只返回标题列表，每行一个标题。
      4. 不要包含序号（如 1. 2.）或引号。
      5. 不要包含任何其他解释性文字。
    `;

    let responseText: string | null = null;
    
    try {
      responseText = await callArkChat([{ role: 'user', content: prompt }], 'generate-titles');
    } catch (e) {
      console.error('Ark call failed:', e);
      return NextResponse.json({ error: 'AI调用失败' }, { status: 500 });
    }

    if (!responseText) {
      return NextResponse.json({ error: '生成失败，请检查配置' }, { status: 500 });
    }

    // Clean up response
    const titles = responseText
        .split('\n')
        .map(line => line.replace(/^\d+[\.\、\s]+/, '').replace(/^["']|["']$/g, '').trim())
        .filter(line => line.length > 0);

    return NextResponse.json({ titles });

  } catch (error: any) {
    console.error('Generate Titles Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
