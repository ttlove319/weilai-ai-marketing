import { NextRequest, NextResponse } from 'next/server';
import { getDoubaoApiClient } from '@/app/services/doubaoApi';
import { getSettings } from '@/app/lib/settings';
import { prisma } from '@/app/lib/prisma';
import { callArkChat } from '@/app/lib/ark-chat';
import * as cheerio from 'cheerio';

export async function POST(req: NextRequest) {
  try {
    const { input, type } = await req.json();

    if (!input) {
      return NextResponse.json({ error: '请输入内容' }, { status: 400 });
    }

    let contentToRewrite = input;
    
    // Only check for URL if we are NOT in specific rewrite mode or if explicitly requested
    const isUrl = input.startsWith('http://') || input.startsWith('https://');
    const shouldFetchUrl = isUrl && !type;

    // Simple URL check
    if (shouldFetchUrl) {
      let fetchedContent = '';
      
      try {
        // First attempt: Direct fetch with browser-like headers
        const res = await fetch(input, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
                'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'Cache-Control': 'no-cache',
                'Pragma': 'no-cache',
                'Referer': 'https://www.google.com/'
            }
        });
        
        if (res.ok) {
            const html = await res.text();
            const $ = cheerio.load(html);
            
            // Remove scripts, styles, etc.
            $('script').remove();
            $('style').remove();
            $('nav').remove();
            $('footer').remove();
            $('header').remove();
            $('iframe').remove();
            $('noscript').remove();
            
            // Try to find the main article content
            const article = $('article').text() || $('main').text() || $('body').text();
            fetchedContent = article.replace(/\s+/g, ' ').trim();
        }
      } catch (e) {
        console.warn('Direct fetch failed, trying fallback:', e);
      }

      // Check if content is valid (not empty and not just "Please wait" or similar)
      const isContentValid = fetchedContent.length > 50 && !fetchedContent.toLowerCase().includes('please wait');

      if (!isContentValid) {
         try {
            console.log('Using Jina reader fallback for:', input);
            const jinaRes = await fetch(`https://r.jina.ai/${input}`, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
                }
            });
            
            if (jinaRes.ok) {
                fetchedContent = await jinaRes.text();
            }
         } catch (e) {
            console.error('Jina fallback failed:', e);
         }
      }

      if (fetchedContent && (fetchedContent.length <= 50 || fetchedContent.toLowerCase().includes('please wait'))) {
          fetchedContent = ''; // Reset if still invalid
      }

      if (fetchedContent) {
          contentToRewrite = fetchedContent;
          // Truncate if too long (Doubao limit)
          if (contentToRewrite.length > 12000) {
              contentToRewrite = contentToRewrite.slice(0, 12000) + '...';
          }
      } else {
          // Special handling for Juejin or other known tough sites
          if (input.includes('juejin.cn')) {
              return NextResponse.json({
                  title: "【需手动采集】掘金文章",
                  summary: "由于掘金网站的反爬虫限制，无法自动获取内容。请点击下方链接查看原文，并手动复制内容。",
                  body: `<p><strong>无法自动采集：</strong></p><p>该网站（${input}）开启了强力反爬虫保护。</p><p>建议您：</p><ul><li><a href="${input}" target="_blank">点击此处打开原文</a></li><li>手动复制文章内容</li><li>粘贴到本编辑器中</li><li>再次点击“AI一键采集”或手动编辑</li></ul>`
              });
          }

          return NextResponse.json({ error: '无法获取链接内容，请检查链接是否有效或稍后重试' }, { status: 400 });
      }
    }

    const settings = await getSettings();
    const client = getDoubaoApiClient({
      apiKey: settings.doubao?.apiKey,
      baseUrl: settings.doubao?.wsUrl, // wsUrl is used as baseUrl in this context
      appId: settings.doubao?.appId
    });
    
    // Truncate input to avoid token limits or payload issues
    const MAX_INPUT_LENGTH = 15000;
    if (contentToRewrite.length > MAX_INPUT_LENGTH) {
      console.warn(`Input too long (${contentToRewrite.length}), truncating to ${MAX_INPUT_LENGTH}`);
      contentToRewrite = contentToRewrite.slice(0, MAX_INPUT_LENGTH) + '...';
    }

    let prompt = '';

    if (type === 'title') {
      prompt = `
        你是一个专业的文章标题优化专家。
        请将以下标题改写得更加吸引人、简洁且具有点击欲。
        
        原标题: "${contentToRewrite}"
        
        要求:
        1. 保持原意，但更具吸引力。
        2. 不要使用夸张的标题党手法。
        3. 只返回一个 JSON 对象。

        请只返回合法的 JSON 格式:
        {
          "title": "新的标题"
        }
      `;
    } else if (type === 'generate_title') {
      prompt = `
        你是一个专业的文章编辑。
        请根据以下文章内容，生成一个吸引人的标题。
        
        文章内容: "${contentToRewrite}"
        
        要求:
        1. 标题要简洁有力，概括文章核心。
        2. 具有吸引力，但避免过度标题党。
        3. 长度控制在 5-30 字之间。
        4. 只返回一个 JSON 对象。

        请只返回合法的 JSON 格式:
        {
          "title": "生成的标题"
        }
      `;
    } else if (type === 'generate_summary') {
      prompt = `
        你是一个专业的文章编辑。
        请根据以下文章内容，生成一个简短的摘要。
        
        文章内容: "${contentToRewrite}"
        
        要求:
        1. 摘要要高度概括，提炼核心信息。
        2. 长度控制在 1-3 句话以内。
        3. 语气自然，吸引读者阅读全文。
        4. 只返回一个 JSON 对象。

        请只返回合法的 JSON 格式:
        {
          "summary": "生成的摘要"
        }
      `;
    } else if (type === 'optimize_content' || type === 'content') {
      prompt = `
        你是一个专业的文章编辑。
        请将以下文章内容进行润色和改写，使其更加通顺、专业且易于阅读。
        
        原内容: "${contentToRewrite}"
        
        要求:
        1. 保持原有结构和核心信息。
        2. 优化语句，使其更流畅。
        3. 使用 HTML 格式 (例如 <p>, <ul>, <li>, <strong>, <h3> 等)，不要包含 <html>, <body> 标签。
        4. 严格禁止出现孤立的星号（**）作为标记，必须成对出现且包含内容。
        5. 严格禁止出现未解析的模板变量（如 {{contact_email}}），如果存在请直接删除或替换为具体内容。
        6. 严格禁止出现不规范的星号加引号组合（如 **" 或 "**），引号应在加粗标记之外。
        7. 移除所有超链接（<a>标签），仅保留链接文本。
        8. 只返回一个 JSON 对象。

        请只返回合法的 JSON 格式:
        {
          "body": "改写后的HTML内容"
        }
      `;
    } else if (type === 'generate_article') {
      // Try to fetch prompt from database
      let templateContent = '';
      try {
        const template = await prisma.prompttemplate.findUnique({
            where: { scene: 'generate_article' }
        });
        if (template && template.isActive) {
            templateContent = template.content;
        }
      } catch (e) {
        console.error('Error fetching prompt template:', e);
      }

      if (templateContent) {
          // Replace variables
          prompt = templateContent.replace(/\{\{title\}\}/g, contentToRewrite)
                                  .replace(/\{title\}/g, contentToRewrite);
      } else {
          // Fallback to hardcoded prompt
          prompt = `
            你是一个专业的文章创作者。
            请根据以下标题，创作一篇内容丰富、结构清晰的文章。
            
            文章标题: "${contentToRewrite}"
            
            要求:
            1. 文章内容要充实，逻辑通顺，分段落撰写。
            2. 使用 HTML 格式返回文章正文 (content)，包含适当的标签如 <p>, <h2>, <h3>, <ul>, <li>, <strong> 等。不要包含 <html>, <body> 标签。
            3. 字数控制在 800字左右。
            4. 如果原标题比较简单，可以适当优化标题 (title)。
            5. 只返回一个 JSON 对象。
            
            请只返回合法的 JSON 格式:
            {
              "title": "最终使用的标题",
              "content": "HTML格式的文章正文"
            }
          `;
      }
    } else {
      // Default / Full rewrite behavior
      prompt = `
        你是一个专业的文章编辑。
        请将以下内容改写为一篇精彩的动态更新或文章。
        
        内容: "${contentToRewrite}"
        
        要求:
        1. 生成一个吸引人的标题 (title)。
        2. 生成一个简短的摘要 (summary)，1-2句话。
        3. 生成详细的正文 (body)，使用 HTML 格式 (例如 <p>, <ul>, <li>, <strong>, <h3> 等)，不要包含 <html>, <body> 标签，直接返回内容片段。
        4. 如果输入看起来只是一个标题，请根据该标题构思一篇合理的文章。
        5. 如果输入是网页内容，请提取核心信息并重新组织改写。
        
        请只返回合法的 JSON 格式，不要包含 Markdown 代码块标记:
        {
          "title": "...",
          "summary": "...",
          "body": "..."
        }
      `;
    }

    let responseText: string | null = null;
    
    try {
      responseText = await callArkChat([{ role: 'user', content: prompt }], 'rewrite');
    } catch (e) {
      console.error('Ark call failed:', e);
    }

    const cozeApiKey = process.env.COZE_API_KEY;
    const cozeBotId = process.env.COZE_BOT_ID;
    if (!responseText && cozeApiKey && cozeBotId) {
      try {
        const cozeRes = await fetch('https://api.coze.com/open_api/v2/chat', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${cozeApiKey}`,
            'Content-Type': 'application/json',
            'Accept': '*/*',
            'Host': 'api.coze.com'
          },
          body: JSON.stringify({
            conversation_id: 'rewrite_' + Date.now(),
            bot_id: cozeBotId,
            user: 'admin_user',
            query: prompt,
            stream: false
          })
        });
        const cozeData = await cozeRes.json();
        if (cozeRes.ok && Array.isArray(cozeData.messages)) {
          const answer = cozeData.messages.find((m: any) => m.type === 'answer');
          if (answer && answer.content) {
            responseText = String(answer.content);
          }
        }
      } catch (e) {
        responseText = null;
      }
    }

    try {
      if (!responseText) {
        responseText = await client.sendChatRequest([
            { role: 'user', content: prompt }
        ]);
      }
    } catch (apiErr: any) {
      console.error('Doubao API failed, using fallback:', apiErr);
      const fallbackTitle = (input.startsWith('http://') || input.startsWith('https://'))
        ? '基于采集内容的改写稿'
        : `AI自动生成：${String(input).slice(0, 40)}`;
      const fallbackSummary = contentToRewrite
        ? '基于输入信息生成的摘要草稿，建议在保存前进行校对完善。'
        : '基于输入标题生成的摘要草稿，建议在保存前进行校对完善。';
      const fallbackBody = `
        <p><strong>说明：</strong>当前外部改写服务暂不可用，已基于您的输入生成一份本地草稿。</p>
        <h3>内容综述</h3>
        <p>${contentToRewrite ? contentToRewrite.slice(0, 400) : '暂无可采集原文内容，已根据标题构思基础段落。'}</p>
        <h3>建议修改点</h3>
        <ul>
          <li>补充关键事实与数据来源</li>
          <li>根据受众调整语气与结构</li>
          <li>完善段落层次与配图说明</li>
        </ul>
      `;
      return NextResponse.json({
        title: fallbackTitle,
        summary: fallbackSummary,
        body: fallbackBody
      });
    }
    
    // Parse JSON from response (handle potential markdown code blocks and extra text)
    let jsonStr = responseText!.trim();
    
    // 1. Try to extract JSON object using regex if it's mixed with other text
    const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
        jsonStr = jsonMatch[0];
    }

    // 2. Clean up markdown code blocks if still present
    if (jsonStr.startsWith('```json')) {
        jsonStr = jsonStr.replace(/^```json\n?/, '').replace(/\n?```$/, '');
    } else if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.replace(/^```\n?/, '').replace(/\n?```$/, '');
    }

    let result;
    try {
        result = JSON.parse(jsonStr);

        // Post-processing for optimization tasks to strictly enforce rules
        if ((type === 'optimize_content' || type === 'content') && result.body) {
            let content = result.body;
            
            // 1. Remove isolated double asterisks (empty bold) or malformed ones
             // Matches ** with nothing or only whitespace between them
             content = content.replace(/\*\*\s*\*\*/g, ''); 
             // Matches isolated ** that are not part of a pair (simple heuristic: remove ** at end of line if not closed?)
             // Better: remove ** if it appears alone surrounded by spaces
             content = content.replace(/(^|\s)\*\*(?=\s|$)/g, '$1');
             
             // 1.5. Remove bold markers inside headers (e.g. ### **Title** -> ### Title)
             // Matches line starting with #, then any content, finding ** inside it
             content = content.replace(/^(#+)\s*\*\*(.*?)\*\*\s*$/gm, '$1 $2');
             // Also handle case where ** is just at start/end: ### **Title
             content = content.replace(/^(#+)\s*\*\*(.*)$/gm, '$1 $2');
             
             // 2. Remove unparsed template variables like {{variable}} or {{ variable }}
             content = content.replace(/\{\{\s*[^}]+\s*\}\}/g, '');
 
             // 3. Fix bold + quote issues: **"text"** -> "**text**"
             content = content.replace(/\*\*"([^"]+)"\*\*/g, '"**$1**"');
             // Fix: "** text "** -> "** text **" (common AI error)
             content = content.replace(/"\*\*\s*([^"]+)\s*\*\*"/g, '"**$1**"');
 
             // 4. Clean up any double spaces created by removals
             content = content.replace(/  +/g, ' ');

             // 5. Remove all <a> tags but keep content (double check)
             content = content.replace(/<a\b[^>]*>(.*?)<\/a>/gi, '$1');

            result.body = content;
        }

    } catch (e) {
        console.error('JSON Parse Error:', jsonStr);
        console.error('Original Response:', responseText);
        // Fallback if AI didn't return valid JSON
        return NextResponse.json({ error: 'AI返回格式错误，请重试' }, { status: 500 });
    }

    return NextResponse.json(result);

  } catch (error: any) {
    console.error('AI Rewrite Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
