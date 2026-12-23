import { NextResponse, NextRequest } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { headers } from 'next/headers';
import crypto from 'crypto';
import { getAppUser } from '@/app/lib/app-auth';
import { VectorStore } from '@/lib/services/vectorStore';
import { TaskPlanner } from '@/lib/services/taskPlanner';
import { ContextEnhancer } from '@/lib/services/contextEnhancer';
import { getSettings } from '@/app/lib/settings';
import { callAiApi, openAiStream, renderTemplate, determineAction, type ChatAnswerSource } from '@/lib/services/aiService';
import { sendCardMessage, FEISHU_CONFIG } from '@/lib/feishu';
import {
  buildGroundedFallbackAnswer,
  CUSTOMER_SERVICE_PROMPT,
  CUSTOMER_SERVICE_RUNTIME_RULES,
  formatFriendLinksContext,
  getLeadContext,
  isFriendLinksIntent,
  retrieveCustomerServiceContext,
  SITE_PAGES_CONTEXT,
  type CustomerServiceContext,
} from '@/lib/services/customerServiceKnowledge';
import { formatPageContextForPrompt, resolvePageContext } from '@/lib/services/pageContextResolver';
import { notifyCustomerServiceAppUsers } from '@/lib/services/csAppNotify';
import { guardPaidApi } from '@/app/lib/paid-api-guard';
import type { conversation as Conversation } from '@prisma/client';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get('conversationId');
  const after = searchParams.get('after'); // optional timestamp

  if (!conversationId) {
    return NextResponse.json({ error: 'Conversation ID required' }, { status: 400 });
  }

  try {
    const whereClause: { conversationId: string; createdAt?: { gt: Date } } = { conversationId };

    // If 'after' is provided, fetch messages created after that time
    if (after) {
        whereClause.createdAt = { gt: new Date(after) };
    }

    const messages = await prisma.message.findMany({
      where: whereClause,
      orderBy: { createdAt: 'asc' }
    });

    return NextResponse.json({ messages });
  } catch (error) {
    console.error('Fetch Messages Error:', error);
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const started = Date.now();
    const guarded = await guardPaidApi(request, {
      scope: 'chat-ai',
      allowPublicWeb: true,
      publicLimits: [
        { name: 'minute', limit: 6, windowMs: 60_000 },
        { name: 'day', limit: 60, windowMs: 86_400_000 },
      ],
      authenticatedLimits: [
        { name: 'minute', limit: 20, windowMs: 60_000 },
        { name: 'day', limit: 300, windowMs: 86_400_000 },
      ],
    });
    if (guarded.response) return guarded.response;

    console.log('[Chat API] Request received', { access: guarded.access.kind });
    const body = await request.json();
    const { text, conversationId, context, scene: reqScene } = body;
    let scene = reqScene;
    const headersList = await headers();
    const ip = headersList.get('x-forwarded-for')?.split(',')[0] || 'unknown';

    let user: Awaited<ReturnType<typeof getAppUser>> = null;
    try {
        console.log('[Chat API] Getting app user...');
        user = await getAppUser(request);
        console.log('[Chat API] App user found:', user?.id);
    } catch (e) {
        console.error('Failed to get app user:', e);
        // Continue without user (treat as guest)
    }

    if (typeof text !== 'string' || !text.trim()) {
      return NextResponse.json({ error: 'Text is required' }, { status: 400 });
    }
    if (text.length > 6_000) {
      return NextResponse.json({ error: 'Text is too long' }, { status: 413 });
    }

    // 0. Load Settings
    console.log('[Chat API] Loading settings...');
    const loadSettings = () => getSettings(false);

    // 1. Find or Create Visitor
    console.log('[Chat API] Finding visitor...');
    let visitor = await prisma.visitor.findFirst({
      where: { ip },
      orderBy: { visitTime: 'desc' }
    });

    if (!visitor) {
      console.log('[Chat API] Creating visitor...');
      visitor = await prisma.visitor.create({
        data: {
          ip,
          path: '/voice-chat',
          userAgent: headersList.get('user-agent'),
        }
      });
    }
    console.log('[Chat API] Visitor:', visitor.id);

    // 2. Manage Conversation
    console.log('[Chat API] Managing conversation...');
    const existingConversation: Conversation | null = conversationId
      ? await prisma.conversation.findUnique({
        where: { id: conversationId }
      })
      : null;

    const conversation: Conversation = existingConversation || await (async () => {
      console.log('[Chat API] Creating conversation...');
      return prisma.conversation.create({
        data: {
          id: crypto.randomUUID(),
          visitorId: visitor.id,
          status: 'active',
          mode: 'ai', // Default to AI
          summary: text.substring(0, 50) + '...',
          updatedAt: new Date(),
        }
      });
    })();
    console.log('[Chat API] Conversation:', conversation.id);

    // 2.1 Send Notification to Feishu (Async)
    // We send a card message to admin
    const sendFeishuNotification = async () => {
        try {
            // Truncate text for display
            const displayText = text.length > 200 ? text.substring(0, 200) + '...' : text;

            const card = {
                "config": {
                    "wide_screen_mode": true
                },
                "header": {
                    "title": {
                        "tag": "plain_text",
                        "content": `🆕 新消息: ${conversation?.mode === 'human' ? '人工咨询' : 'AI对话'}`
                    },
                    "template": conversation?.mode === 'human' ? "orange" : "blue"
                },
                "elements": [
                    {
                        "tag": "div",
                        "fields": [
                            {
                                "is_short": true,
                                "text": {
                                    "tag": "lark_md",
                                    "content": `**访客:** ${ip}\n**页面:** ${context?.page || 'Unknown'}`
                                }
                            },
                            {
                                "is_short": true,
                                "text": {
                                    "tag": "lark_md",
                                    "content": `**时间:** ${new Date().toLocaleTimeString()}`
                                }
                            }
                        ]
                    },
                    {
                        "tag": "div",
                        "text": {
                            "tag": "lark_md",
                            "content": `**用户说:**\n${displayText}`
                        }
                    },
                    {
                        "tag": "action",
                        "actions": [
                            {
                                "tag": "button",
                                "text": {
                                    "tag": "plain_text",
                                    "content": "查看详情"
                                },
                                "type": "primary",
                                "url": `https://www.weilai.wang/admin/customer-service/${conversation?.id}`
                            }
                        ]
                    }
                ]
            };

            // Only send if adminOpenId is configured (or we can broadcast if we had a group)
            if (FEISHU_CONFIG.adminOpenId) {
                await sendCardMessage(FEISHU_CONFIG.adminOpenId, card);
            }
        } catch (e) {
            console.error('Failed to send Feishu notification:', e);
        }
    };
    sendFeishuNotification();

    // 3. Check Human Mode
    if (conversation.mode === 'human') {
      // If in human mode, we just save the user message and return "Waiting for agent..."
      await prisma.message.create({
        data: {
          id: crypto.randomUUID(),
          conversationId: conversation.id,
          role: 'user',
          content: text,
          contentType: 'text',
        }
      });

      if (context?.platform !== 'mobile') {
        void notifyCustomerServiceAppUsers({ conversationId: conversation.id, text })
          .catch(error => console.error('[Chat API] App notification failed:', error));
      }

      return NextResponse.json({
        text: "", // No AI reply
        conversationId: conversation.id,
        status: 'human_mode'
      });
    }

    // 4. Save User Message
    await prisma.$transaction([
      prisma.message.create({
        data: {
          id: crypto.randomUUID(),
          conversationId: conversation.id,
          role: 'user',
          content: text,
          contentType: 'text',
        }
      }),
      prisma.conversation.update({
        where: { id: conversation.id },
        data: { updatedAt: new Date() }
      })
    ]);

    if (context?.platform !== 'mobile') {
      void notifyCustomerServiceAppUsers({ conversationId: conversation.id, text })
        .catch(error => console.error('[Chat API] App notification failed:', error));
    }

    // 5. Fallback to Special "Human Handoff" Intent
    if (text.includes('人工客服') || text.includes('转接人工') || text.includes('联系人工') || text.includes('真人客服')) {
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { mode: 'human', status: 'pending_human' }
      });

      const handoffMsg = "已记录您的人工咨询请求。机器人可 7×24 小时接收留言；人工客服会在工作时段查看并回复，请留下您的需求和方便联系的时间。";
      await prisma.message.create({
        data: {
          id: crypto.randomUUID(),
          conversationId: conversation.id,
          role: 'system',
          content: handoffMsg,
          contentType: 'text',
        }
      });

      // Notify Feishu Immediately about Handoff
      if (FEISHU_CONFIG.adminOpenId) {
          const handoffCard = {
              "header": { "title": { "tag": "plain_text", "content": "🚨 人工介入请求" }, "template": "red" },
              "elements": [
                  { "tag": "div", "text": { "tag": "lark_md", "content": `访客 ${ip} 请求人工客服。\n**用户说:** ${text}` } },
                  { "tag": "action", "actions": [{ "tag": "button", "text": { "tag": "plain_text", "content": "立即接入" }, "type": "danger", "url": `https://www.weilai.wang/admin/customer-service/${conversation.id}` }] }
              ]
          };
          sendCardMessage(FEISHU_CONFIG.adminOpenId, handoffCard).catch(console.error);
      }

      return NextResponse.json({
        text: handoffMsg,
        conversationId: conversation.id,
        action: 'notify_human'
      });
    }

    const wantsStream = request.headers.get('accept')?.includes('text/event-stream') === true;
    const streamEncoder = new TextEncoder();
    const streamEvent = (payload: unknown) => streamEncoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
    const upstreamAbort = wantsStream ? new AbortController() : null;
    if (upstreamAbort) request.signal.addEventListener('abort', () => upstreamAbort.abort(), { once: true });

    const continueChat = async (streamController?: ReadableStreamDefaultController<Uint8Array>) => {
    const settings = await loadSettings();
    console.log('[Chat API] Settings loaded');
    // 5.1 Handle Article Generation Intent
    let specialAction = null;
    if (text.includes('生成一篇文章') || text.includes('生成文章')) {
       // Check if user is admin or editor
       const canPublish = user && (user.role === 'admin' || user.role === 'editor');

       if (canPublish) {
           specialAction = 'SHOW_PUBLISH_BUTTON';
       }
       // Even if they can't publish, we still allow generation (just no button)
       scene = 'article_generation';
    }

    // 5.2 Context Deep Thinking (Enhancement & Memory)
    console.log('[Chat API] Context Enhancement...');

    // Fetch recent history for coreference resolution
    const recentMessages = await prisma.message.findMany({
        where: { conversationId: conversation.id },
        orderBy: { createdAt: 'desc' },
        take: 5,
        skip: 1 // Skip the current user message we just added
    });
    // Reverse to chronological order
    const history = recentMessages.reverse().map(m => ({ role: m.role, content: m.content }));

    // Resolve references
    // Use try-catch to prevent failure if enhancement service fails
    let enhancedText = text;
    try {
       enhancedText = await ContextEnhancer.resolveCoreference(history, text);
       console.log(`[Chat API] Enhanced Text: "${text}" -> "${enhancedText}"`);
    } catch (e) {
       console.error('[Chat API] Context Enhancer Error:', e);
    }

    // These independent context sources must all remain available to the prompt,
    // but they do not need to block one another.
    const [memoryResult, customerResult, pageResult] = await Promise.allSettled([
      VectorStore.searchMemories(conversation.id, enhancedText),
      retrieveCustomerServiceContext(enhancedText),
      resolvePageContext({
        page: context?.page,
        pageTitle: context?.pageTitle,
        pageSummary: context?.pageSummary || context?.summary,
      }),
    ]);

    let memoryContext = '';
    if (memoryResult.status === 'fulfilled') {
      memoryContext = memoryResult.value.map(m => `[Memory]: ${m.content}`).join('\n');
    } else {
      console.error('[Chat API] Vector Store Error:', memoryResult.reason);
    }

    let customerContext: CustomerServiceContext;
    if (customerResult.status === 'fulfilled') {
      customerContext = customerResult.value;
    } else {
      console.error('[Chat API] Customer knowledge retrieval failed:', customerResult.reason);
      const friendLinksIntent = isFriendLinksIntent(enhancedText);
      customerContext = {
          serviceCatalog: '服务检索暂时不可用；不得自行补造价格、周期、案例或效果承诺。',
          caseLibrary: '公开案例检索暂时不可用；不得自行补造客户名称或项目成果。',
          kbContext: '知识库检索暂时不可用。',
          siteArticles: friendLinksIntent
            ? '友情链接问题不适用站内资讯检索；请依据“友情链接”上下文回答，不要引导 /hot。'
            : '站内文章检索暂时不可用；资讯问题请诚实说明并引导 https://www.weilai.wang/hot。',
          friendLinks: formatFriendLinksContext([]),
          sitePages: SITE_PAGES_CONTEXT,
          friendLinksIntent,
      };
    }
    const pageContext = pageResult.status === 'fulfilled'
      ? pageResult.value
      : await resolvePageContext({ page: context?.page }).catch(() => ({
          path: context?.page || '',
          title: context?.pageTitle || '',
          kind: 'unknown',
          summary: '',
          source: 'none' as const,
          content: '',
        }));
    const pageContentForPrompt = formatPageContextForPrompt(pageContext);
    customerContext = { ...customerContext, pageContent: pageContentForPrompt };
    console.log('[Chat API] Page context:', { path: pageContext.path, kind: pageContext.kind, source: pageContext.source, chars: pageContext.content.length });

    const leadContext = getLeadContext([...history, { role: 'user', content: text }]);

    // Predict Task
    let taskPrediction = null;
    try {
        taskPrediction = TaskPlanner.predictNextStep(enhancedText);
        if (taskPrediction) {
            console.log('[Chat API] Task Prediction:', taskPrediction);
            if (taskPrediction.nextStep === 'publish_article' && !specialAction) {
                // Only suggest publish if user has permission
                const canPublish = user && (user.role === 'admin' || user.role === 'editor');
                if (canPublish) {
                    specialAction = 'SHOW_PUBLISH_BUTTON';
                }
            }
        }
    } catch (e) {
        console.error('[Chat API] Task Planner Error:', e);
    }

    // 6. Call AI (Coze or Mock)
    // Try to find a template based on context
    let renderedPrompt = null;
    let platformIntroContent = '';
    try {
        let targetScene = scene || 'customer_service';

        // Intent Detection for specific prompts (Override scene if specific intent is detected)
        // We always run intent detection to allow overriding the default/requested scene with more specific ones
        const lowerText = text.toLowerCase();
        if (
          lowerText.includes('窦先生') ||
          lowerText.includes('豆宝平') ||
          lowerText.includes('作者') ||
          (lowerText.includes('介绍') && (lowerText.includes('你') || lowerText.includes('自己'))) ||
          lowerText.includes('你是谁')
        ) {
            targetScene = 'dou_intro';
        } else if (context?.page === '/' && !scene) {
            // Only use home_page default if no specific scene was requested
            targetScene = 'home_page';
        }

        // Add more mappings as needed

        let template = await prisma.prompttemplate.findUnique({
            where: { scene: targetScene },
        });

        // Fallback to customer_service if specific scene not found
        if (!template && targetScene !== 'customer_service') {
             template = await prisma.prompttemplate.findUnique({
                where: { scene: 'customer_service' },
            });
        }

        // Fetch Platform Intro for injection
        try {
            const platformIntro = await prisma.prompttemplate.findUnique({
                where: { scene: 'platform_intro' }
            });
            if (platformIntro && platformIntro.isActive) {
                platformIntroContent = platformIntro.content;
            }
        } catch {}

        if (template && template.isActive) {
            renderedPrompt = renderTemplate(template.content, {
                user_query: enhancedText, // Use enhanced text
                website_name: settings?.siteName || "AI Portfolio",
                agent_name: settings?.csAgentName || "AI Assistant",
                current_time: new Date().toLocaleString(),
                current_page: context?.page || 'unknown',
                platform_intro: platformIntroContent,
                memory_context: memoryContext,
                lead_context: leadContext,
                service_catalog: customerContext.serviceCatalog,
                case_library: customerContext.caseLibrary,
                kb_context: customerContext.kbContext,
                site_articles: customerContext.siteArticles,
                friend_links: customerContext.friendLinks,
                site_pages: customerContext.sitePages,
                page_content: pageContentForPrompt,
            });

            // If template doesn't explicitly use {{platform_intro}}, append it automatically
            if (platformIntroContent && !template.content.includes('{{platform_intro}}') && !template.content.includes('{platform_intro}')) {
                 renderedPrompt += `\n\n${platformIntroContent}`;
            }

            // Append memory context if not used
             if (memoryContext && !template.content.includes('{{memory_context}}')) {
                 renderedPrompt += `\n\nRelevant Context:\n${memoryContext}`;
            }
             if (!template.content.includes('{{service_catalog}}')) renderedPrompt += `\n\n服务目录：\n${customerContext.serviceCatalog}`;
             if (!template.content.includes('{{case_library}}')) renderedPrompt += `\n\n公开案例库：\n${customerContext.caseLibrary}`;
             if (!template.content.includes('{{kb_context}}')) renderedPrompt += `\n\n知识库：\n${customerContext.kbContext}`;
             if (!template.content.includes('{{site_articles}}')) renderedPrompt += `\n\n站内相关文章：\n${customerContext.siteArticles}`;
             if (!template.content.includes('{{friend_links}}')) renderedPrompt += `\n\n友情链接：\n${customerContext.friendLinks}`;
             if (!template.content.includes('{{site_pages}}')) renderedPrompt += `\n\n站内功能与页面：\n${customerContext.sitePages}`;
             if (!template.content.includes('公开友情链接页是 https://www.weilai.wang/links')) renderedPrompt += `\n\n${CUSTOMER_SERVICE_RUNTIME_RULES}`;
             if (!template.content.includes('{{lead_context}}')) renderedPrompt += `\n\n线索状态：${leadContext}`;
             if (!template.content.includes('{{page_content}}')) renderedPrompt += `\n\n当前页面内容：\n${pageContentForPrompt}`;

            console.log('[Chat] Using Prompt Template:', template.name);
        }
    } catch (error) {
        // Fallback to no template if error (e.g., table doesn't exist yet)
        console.error('Error fetching prompt template:', error);
    }

    if (!renderedPrompt) {
      renderedPrompt = renderTemplate(CUSTOMER_SERVICE_PROMPT, {
        user_query: enhancedText,
        website_name: settings?.siteName || 'AI Portfolio',
        agent_name: settings?.csAgentName || 'AI Assistant',
        current_time: new Date().toLocaleString(),
        current_page: context?.page || 'unknown',
        platform_intro: platformIntroContent,
        memory_context: memoryContext,
        lead_context: leadContext,
        service_catalog: customerContext.serviceCatalog,
        case_library: customerContext.caseLibrary,
        kb_context: customerContext.kbContext,
        site_articles: customerContext.siteArticles,
        friend_links: customerContext.friendLinks,
        site_pages: customerContext.sitePages,
        page_content: pageContentForPrompt,
      });
    }

    let aiResponseText: string | null = null;
    if (streamController && upstreamAbort) {
      const upstream = await openAiStream(enhancedText, settings, renderedPrompt, upstreamAbort.signal);
      if (upstream?.body) {
        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let completeText = '';
        try {
              let finished = false;
              while (!finished) {
                const { value, done } = await reader.read();
                buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
                const lines = buffer.split(/\r?\n/);
                buffer = lines.pop() || '';
                for (const line of lines) {
                  if (!line.startsWith('data:')) continue;
                  const raw = line.slice(5).trim();
                  if (!raw) continue;
                  if (raw === '[DONE]') { finished = true; break; }
                  try {
                    const parsed = JSON.parse(raw);
                    if (parsed.error) throw new Error(parsed.error.code || 'upstream_stream_error');
                    const delta = parsed.choices?.[0]?.delta?.content;
                    if (typeof delta === 'string' && delta) {
                      completeText += delta;
                      streamController.enqueue(streamEvent({ type: 'delta', text: delta }));
                    }
                  } catch (error) {
                    if (error instanceof SyntaxError) continue;
                    throw error;
                  }
                }
                if (done) finished = true;
              }
              if (!completeText) throw new Error('empty_stream_response');
              if (taskPrediction?.suggestion) {
                const suffix = `\n\n(系统提示: ${taskPrediction.suggestion})`;
                completeText += suffix;
                streamController.enqueue(streamEvent({ type: 'delta', text: suffix }));
              }
              const action = specialAction || determineAction(enhancedText, completeText);
              const botMsg = await prisma.message.create({ data: { id: crypto.randomUUID(), conversationId: conversation.id, role: 'assistant', content: completeText, contentType: 'text', action } });
              VectorStore.saveMemory(conversation.id, enhancedText, 'user').catch(() => {});
              VectorStore.saveMemory(conversation.id, completeText, 'assistant').catch(() => {});
              streamController.enqueue(streamEvent({ type: 'done', messageId: botMsg.id, action, answered_by: 'ai_stream' satisfies ChatAnswerSource }));
              streamController.close();
              console.log('[Chat Stream] Completed:', { durationMs: Date.now() - started, chars: completeText.length, answered_by: 'ai_stream' });
        } catch (error) {
              if (!upstreamAbort.signal.aborted && !completeText) {
                const recoveredAiText = await callAiApi(enhancedText, settings, renderedPrompt, conversation.id);
                const answeredBy: ChatAnswerSource = recoveredAiText ? 'ai_plain' : 'grounded_fallback';
                const recoveredText = recoveredAiText || buildGroundedFallbackAnswer(enhancedText, customerContext);
                const action = specialAction || determineAction(enhancedText, recoveredText);
                const botMsg = await prisma.message.create({ data: { id: crypto.randomUUID(), conversationId: conversation.id, role: 'assistant', content: recoveredText, contentType: 'text', action } });
                VectorStore.saveMemory(conversation.id, enhancedText, 'user').catch(() => {});
                VectorStore.saveMemory(conversation.id, recoveredText, 'assistant').catch(() => {});
                streamController.enqueue(streamEvent({ type: 'delta', text: recoveredText }));
                streamController.enqueue(streamEvent({ type: 'done', messageId: botMsg.id, action, answered_by: answeredBy }));
                console.warn('[Chat Stream] Recovered before first token:', { answered_by: answeredBy, error });
              } else if (!upstreamAbort.signal.aborted) {
                streamController.enqueue(streamEvent({ type: 'error', message: '生成中断，请稍后重试。', answered_by: 'ai_stream' satisfies ChatAnswerSource }));
              }
              streamController.close();
        } finally {
          reader.releaseLock();
        }
        return;
      }
    }
    // A stream may be unavailable for the selected provider (for example Ark
    // AK/SK auth). Try its plain API before using the grounded local answer.
    aiResponseText = await callAiApi(enhancedText, settings, renderedPrompt, conversation.id);

    if (aiResponseText === null) {
        const quickText = buildGroundedFallbackAnswer(enhancedText, customerContext);
        const fallbackAction = specialAction || determineAction(enhancedText, quickText);
        const botMsgQuick = await prisma.message.create({
          data: {
            id: crypto.randomUUID(),
            conversationId: conversation.id,
            role: 'assistant',
            content: quickText,
            contentType: 'text',
            action: fallbackAction,
          }
        });
        VectorStore.saveMemory(conversation.id, enhancedText, 'user').catch(() => {});
        VectorStore.saveMemory(conversation.id, quickText, 'assistant').catch(() => {});
        const quickPayload = {
          text: quickText,
          conversationId: conversation.id,
          messageId: botMsgQuick.id,
          createdAt: botMsgQuick.createdAt,
          action: fallbackAction,
          answered_by: 'grounded_fallback' satisfies ChatAnswerSource
        };
        console.log('[Chat API] Completed:', { durationMs: Date.now() - started, answered_by: 'grounded_fallback' });
        if (streamController) {
          streamController.enqueue(streamEvent({ type: 'delta', text: quickText }));
          streamController.enqueue(streamEvent({ type: 'done', messageId: botMsgQuick.id, action: fallbackAction, answered_by: quickPayload.answered_by }));
          streamController.close();
          return;
        }
        return NextResponse.json(quickPayload);
    }

    // 7. Determine Action (e.g. Open Modal)
    const action = specialAction || determineAction(enhancedText, aiResponseText);

    let finalResponseText = aiResponseText;
    if (taskPrediction?.suggestion) {
        finalResponseText += `\n\n(系统提示: ${taskPrediction.suggestion})`;
    }

    // 8. Save AI Message
    const botMsg = await prisma.message.create({
      data: {
        id: crypto.randomUUID(),
        conversationId: conversation.id,
        role: 'assistant',
        content: finalResponseText,
        contentType: 'text',
        action: action,
      }
    });

    // 8.1 Push AI Reply to Feishu (Sync with user)
    // We want admin to see what AI replied
    if (FEISHU_CONFIG.adminOpenId) {
        const displayText = finalResponseText.length > 200 ? finalResponseText.substring(0, 200) + '...' : finalResponseText;
        const aiCard = {
             "config": { "wide_screen_mode": true },
             "header": {
                 "title": { "tag": "plain_text", "content": "🤖 AI 已回复" },
                 "template": "grey"
             },
             "elements": [
                 {
                     "tag": "div",
                     "text": { "tag": "lark_md", "content": `**AI说:**\n${displayText}` }
                 }
             ]
        };
        sendCardMessage(FEISHU_CONFIG.adminOpenId, aiCard).catch(console.error);
    }

    // 9. Save to Vector Store
    // Fire and forget - do not await
    VectorStore.saveMemory(conversation.id, enhancedText, 'user').catch(e => console.error('BG Save User Memory Error:', e));
    VectorStore.saveMemory(conversation.id, finalResponseText, 'assistant').catch(e => console.error('BG Save Bot Memory Error:', e));

    if (streamController) {
      streamController.enqueue(streamEvent({ type: 'delta', text: finalResponseText }));
      streamController.enqueue(streamEvent({ type: 'done', messageId: botMsg.id, action, answered_by: 'ai_plain' satisfies ChatAnswerSource }));
      streamController.close();
      return;
    }

    const resp = NextResponse.json({
      text: finalResponseText,
      conversationId: conversation.id,
      messageId: botMsg.id,
      action: action,
      answered_by: 'ai_plain' satisfies ChatAnswerSource
    });
    console.log('[Chat API] Completed:', { durationMs: Date.now() - started, answered_by: 'ai_plain' });
    return resp;

    };

    if (wantsStream) {
      const sseBody = new ReadableStream<Uint8Array>({
        async start(controller) {
          // Flush the response as soon as the durable user message exists. All
          // context preparation and the upstream connection continue inside it.
          controller.enqueue(streamEvent({ type: 'meta', conversationId: conversation.id, attempted_by: 'ai_stream' }));
          try {
            await continueChat(controller);
          } catch (error) {
            console.error('[Chat Stream] Producer failed:', error);
            try {
              controller.enqueue(streamEvent({ type: 'error', message: '生成中断，请稍后重试。' }));
              controller.close();
            } catch {}
          }
        },
        cancel() { upstreamAbort?.abort(); },
      });
      return new Response(sseBody, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' } });
    }

    return await continueChat();

  } catch (error: unknown) {
    console.error('Chat API Error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({
        error: 'Internal Server Error',
        details: message,
    }, { status: 500 });
  }
}
