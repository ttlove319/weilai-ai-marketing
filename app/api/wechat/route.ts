import { NextRequest, NextResponse } from 'next/server';
import { checkSignature, checkMsgSignature, decrypt, encrypt, parseXML, buildXML, WECHAT_CONFIG } from '@/lib/wechat';
import crypto from 'crypto';
import { prisma } from '@/app/lib/prisma';
import { getSettings } from '@/app/lib/settings';
import { callAiApi, renderTemplate } from '@/lib/services/aiService';
import { sendCardMessage, FEISHU_CONFIG } from '@/lib/feishu';
import { buildCsDetailUrl } from '@/lib/csMagicLink';
import { notifyCustomerServiceAppUsers } from '@/lib/services/csAppNotify';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const signature = searchParams.get('signature') || '';
  const timestamp = searchParams.get('timestamp') || '';
  const nonce = searchParams.get('nonce') || '';
  const echostr = searchParams.get('echostr') || '';

  console.log('WeChat Verification:', { signature, timestamp, nonce, echostr });

  if (checkSignature(signature, timestamp, nonce, WECHAT_CONFIG.token)) {
    return new NextResponse(echostr);
  } else {
    return new NextResponse('Invalid signature', { status: 403 });
  }
}

export async function POST(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const signature = searchParams.get('signature') || '';
  const timestamp = searchParams.get('timestamp') || '';
  const nonce = searchParams.get('nonce') || '';
  const openid = searchParams.get('openid') || '';
  const encrypt_type = searchParams.get('encrypt_type');
  const msg_signature = searchParams.get('msg_signature');

  // Verify signature
  if (!checkSignature(signature, timestamp, nonce, WECHAT_CONFIG.token)) {
      return new NextResponse('Invalid signature', { status: 403 });
  }

  const bodyText = await request.text();
  let msgData: any = {};

  try {
    const xmlData = await parseXML(bodyText);
    const root = xmlData.xml; // xml2js parses <xml>...</xml> into { xml: ... }

    if (encrypt_type === 'aes' && msg_signature) {
       // Safe Mode Decryption
       const encryptedMsg = root.Encrypt;
       if (!checkMsgSignature(msg_signature, timestamp, nonce, encryptedMsg, WECHAT_CONFIG.token)) {
           console.error('Invalid msg_signature');
           return new NextResponse('Invalid msg_signature', { status: 403 });
       }
       
       const decrypted = decrypt(encryptedMsg, WECHAT_CONFIG.encodingAESKey);
       // Check AppID match
       if (decrypted.fromAppId !== WECHAT_CONFIG.appId) {
           console.error('AppID mismatch', decrypted.fromAppId, WECHAT_CONFIG.appId);
           // return new NextResponse('AppID mismatch', { status: 403 }); // Optional: strict check
       }

       const decryptedXml = await parseXML(decrypted.message);
       msgData = decryptedXml.xml;
    } else {
        msgData = root;
    }
  } catch (error) {
    console.error('XML Parse/Decrypt Error:', error);
    return new NextResponse('Error processing request', { status: 500 });
  }

  // Handle Message Logic
  const content = msgData.Content || '';
  const msgType = msgData.MsgType || 'text';
  const fromUser = msgData.FromUserName; // This is the user's OpenID
  const toUser = msgData.ToUserName;

  let replyContent = '';

  if (msgType !== 'text') {
      replyContent = '目前仅支持文本消息对话。';
  } else {
      // 1. Find or Create Visitor using OpenID (mapped to IP field with prefix)
      // Use "wechat:{OpenID}" as the IP identifier for WeChat users
      const wechatIp = `wechat:${fromUser}`;
      
      let visitor = await prisma.visitor.findFirst({
        where: { ip: wechatIp },
        orderBy: { visitTime: 'desc' }
      });

      if (!visitor) {
        visitor = await prisma.visitor.create({
          data: {
            ip: wechatIp,
            path: '/wechat',
            userAgent: 'WeChat',
          }
        });
      }

      // 2. Find or Create Conversation
      // We try to find an active conversation for this visitor
      let conversation = await prisma.conversation.findFirst({
          where: { 
              visitorId: visitor.id,
              status: 'active'
          },
          orderBy: { updatedAt: 'desc' }
      });

      if (!conversation) {
        conversation = await prisma.conversation.create({
          data: {
            id: crypto.randomUUID(),
            visitorId: visitor.id,
            status: 'active',
            mode: 'ai',
            summary: content.substring(0, 50) + '...',
            updatedAt: new Date(),
          }
        });
      }

      // 2.1 Send Notification to Feishu (Async)
      if (FEISHU_CONFIG.adminOpenId) {
        const card = {
            "config": { "wide_screen_mode": true },
            "header": {
                "title": { "tag": "plain_text", "content": `📱 微信公众号消息` },
                "template": conversation?.mode === 'human' ? "orange" : "green"
            },
            "elements": [
                {
                    "tag": "div",
                    "text": { "tag": "lark_md", "content": `**用户(OpenID):** ${fromUser.substring(0, 6)}...\n**时间:** ${new Date().toLocaleTimeString()}` }
                },
                {
                    "tag": "div",
                    "text": { "tag": "lark_md", "content": `**用户说:**\n${content}` }
                },
                {
                    "tag": "action",
                    "actions": [{ "tag": "button", "text": { "tag": "plain_text", "content": "查看详情" }, "type": "primary", "url": await buildCsDetailUrl(conversation.id) }]
                }
            ]
        };
        sendCardMessage(FEISHU_CONFIG.adminOpenId, card).catch(console.error);
      }

      // 3. Save User Message
      await prisma.$transaction([
          prisma.message.create({
            data: {
              id: crypto.randomUUID(),
              conversationId: conversation.id,
              role: 'user',
              content: content,
              contentType: 'text',
            }
          }),
          prisma.conversation.update({
            where: { id: conversation.id },
            data: { updatedAt: new Date() }
          })
      ]);
      await notifyCustomerServiceAppUsers({ conversationId: conversation.id, text: content });

      // 4. Handle Logic (AI or Human)
      if (conversation.mode === 'human') {
          // In human mode, we don't reply immediately (or reply "waiting")
          // But for WeChat, we MUST reply something or empty string within 5s
          // Since we can't push later easily without Service Account, we just reply a status
          replyContent = '已收到您的消息，人工客服稍后会回复您。';
          
          // Check for "exit human" intent
          if (content === '退出人工' || content === '结束对话') {
               await prisma.conversation.update({
                   where: { id: conversation.id },
                   data: { mode: 'ai' }
               });
               replyContent = '已退出人工客服模式，我是您的 AI 助手，有什么可以帮您？';
          }
          
          // Notify Feishu about Human Message
          if (FEISHU_CONFIG.adminOpenId) {
             console.log('Sending Human Mode notification to Feishu:', FEISHU_CONFIG.adminOpenId);
             const humanWaitCard = {
                 "config": { "wide_screen_mode": true },
                 "header": {
                     "title": { "tag": "plain_text", "content": "👤 微信用户等待人工回复" },
                     "template": "orange"
                 },
                 "elements": [
                     {
                         "tag": "div",
                         "text": { "tag": "lark_md", "content": `**用户(OpenID):** ${fromUser.substring(0, 6)}...\n**时间:** ${new Date().toLocaleTimeString()}\n**状态:** 等待人工接入` }
                     },
                     {
                         "tag": "div",
                         "text": { "tag": "lark_md", "content": `**用户说:**\n${content}` }
                     },
                     {
                         "tag": "action",
                         "actions": [{ "tag": "button", "text": { "tag": "plain_text", "content": "立即回复" }, "type": "primary", "url": await buildCsDetailUrl(conversation.id) }]
                     }
                 ]
             };
             sendCardMessage(FEISHU_CONFIG.adminOpenId, humanWaitCard).catch(e => console.error('Failed to send Feishu Human Wait Card:', e));
          }
      } else {
          // AI Mode
          // Check for "human" intent
          if (content.includes('人工客服') || content.includes('转接人工')) {
               await prisma.conversation.update({
                   where: { id: conversation.id },
                   data: { mode: 'human', status: 'pending_human' }
               });
               
               // Notify Feishu Immediately about Handoff
               if (FEISHU_CONFIG.adminOpenId) {
                  const handoffCard = {
                      "header": { "title": { "tag": "plain_text", "content": "🚨 微信人工介入请求" }, "template": "red" },
                      "elements": [
                          { "tag": "div", "text": { "tag": "lark_md", "content": `微信用户 ${fromUser.substring(0, 6)}... 请求人工客服。\n**用户说:** ${content}` } },
                          { "tag": "action", "actions": [{ "tag": "button", "text": { "tag": "plain_text", "content": "立即接入" }, "type": "danger", "url": await buildCsDetailUrl(conversation.id) }] }
                      ]
                  };
                  sendCardMessage(FEISHU_CONFIG.adminOpenId, handoffCard).catch(console.error);
               }

               replyContent = '正在为您转接人工客服，请稍候...';
          } else {
               // Call AI
               try {
                   const settings = await getSettings(false);
                   
                   // Determine Scene (Prompt)
                   // Try to find 'wechat' scene, fallback to 'customer_service'
                   let template = await prisma.prompttemplate.findUnique({
                       where: { scene: 'wechat' }
                   });
                   
                   if (!template) {
                       template = await prisma.prompttemplate.findUnique({
                           where: { scene: 'customer_service' }
                       });
                   }

                   let renderedPrompt = null;
                   if (template && template.isActive) {
                       renderedPrompt = renderTemplate(template.content, {
                           user_query: content,
                           website_name: settings?.siteName || "AI Portfolio",
                           agent_name: settings?.csAgentName || "AI Assistant",
                           current_time: new Date().toLocaleString(),
                           current_page: 'WeChat',
                           platform_intro: '', // Can be fetched if needed
                           memory_context: '', // Can be fetched if needed
                       });
                   }

                   // Call AI API
                   // We set a shorter timeout internally for WeChat (4s) to avoid WeChat server timeout (5s)
                   // But callAiApi has 60s timeout. We need to race it.
                   
                   const aiPromise = callAiApi(content, settings, renderedPrompt, conversation.id);
                   const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 4500));
                   
                   try {
                       const aiResponse = await Promise.race([aiPromise, timeoutPromise]);
                       replyContent = aiResponse as string || '抱歉，我现在无法回答这个问题。';
                   } catch (e) {
                       console.error('AI Timeout or Error:', e);
                       replyContent = '思考时间过长，请稍后再试，或换个问题。';
                   }
                   
                   // Save Assistant Message
                   await prisma.message.create({
                       data: {
                           id: crypto.randomUUID(),
                           conversationId: conversation.id,
                           role: 'assistant',
                           content: replyContent,
                           contentType: 'text',
                       }
                   });

                   // Notify Feishu about AI Reply (Sync)
                   if (FEISHU_CONFIG.adminOpenId) {
                        const displayText = replyContent.length > 200 ? replyContent.substring(0, 200) + '...' : replyContent;
                        const aiCard = {
                             "config": { "wide_screen_mode": true },
                             "header": {
                                 "title": { "tag": "plain_text", "content": "🤖 微信AI回复" },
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

               } catch (e) {
                   console.error('Error in AI processing:', e);
                   replyContent = '系统繁忙，请稍后再试。';
               }
          }
      }
  }

  // Construct Reply XML
  const replyData = {
      ToUserName: fromUser,
      FromUserName: toUser,
      CreateTime: Math.floor(Date.now() / 1000),
      MsgType: 'text',
      Content: replyContent
  };
  
  const replyXmlString = buildXML(replyData);

  // Encrypt Reply if needed (Safe Mode)
  let responseBody = replyXmlString;
  
  if (encrypt_type === 'aes') {
      const encrypted = encrypt(replyXmlString, WECHAT_CONFIG.appId, WECHAT_CONFIG.encodingAESKey);
      const timestampReply = Math.floor(Date.now() / 1000).toString();
      const nonceReply = crypto.randomBytes(8).toString('hex');
      
      const arr = [WECHAT_CONFIG.token, timestampReply, nonceReply, encrypted].sort();
      const str = arr.join('');
      const signatureReply = crypto.createHash('sha1').update(str).digest('hex');

      const encryptedReplyData = {
          Encrypt: encrypted,
          MsgSignature: signatureReply,
          TimeStamp: timestampReply,
          Nonce: nonceReply
      };
      responseBody = buildXML(encryptedReplyData);
  }

  return new NextResponse(responseBody, {
      headers: { 'Content-Type': 'application/xml' }
  });
}
