import { NextRequest, NextResponse } from 'next/server';
import { FEISHU_CONFIG, decrypt, verifySignature, sendMessage } from '@/lib/feishu';
import crypto from 'crypto';
import { prisma } from '@/app/lib/prisma';
import { getSettings } from '@/app/lib/settings';
import { callAiApi, renderTemplate } from '@/lib/services/aiService';
import { encrypt as wechatEncrypt, buildXML } from '@/lib/wechat';
import { getConversationForFeishuMessage } from '@/lib/feishuConversationMap';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // 1. Challenge Verification (URL Verification)
    if (body.type === 'url_verification') {
       if (body.token !== FEISHU_CONFIG.verificationToken) {
           console.warn('Feishu Verification Token Mismatch (or not set)');
           return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
       }
       return NextResponse.json({ challenge: body.challenge });
    }

    // 2. Event Handling
    let eventData = body;
    if (body.encrypt) {
        if (!FEISHU_CONFIG.encryptKey) {
            console.error('Received encrypted event but no Encrypt Key configured');
            return NextResponse.json({ error: 'Configuration Error' }, { status: 500 });
        }
        
        try {
            const decrypted = decrypt(body.encrypt, FEISHU_CONFIG.encryptKey);
            eventData = JSON.parse(decrypted);
        } catch (e) {
            console.error('Feishu Decrypt Error:', e);
            return NextResponse.json({ error: 'Decrypt Error' }, { status: 400 });
        }
    }

    if (eventData.header?.token !== FEISHU_CONFIG.verificationToken) {
        console.warn('Rejected Feishu event with invalid verification token.');
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // 3. Handle specific events
    // 3.1 Receive Message from Admin (in Feishu)
    if (eventData.header?.event_type === 'im.message.receive_v1') {
        const message = eventData.event.message;
        const sender = eventData.event.sender;
        const senderId = sender?.sender_id?.open_id;
        
        const messageType = message.message_type || message.msg_type;
        console.log('Feishu Message Received. Type:', messageType);

        if (!senderId || senderId !== FEISHU_CONFIG.adminOpenId) {
            console.warn('Ignoring Feishu message from unauthorized sender.');
            return NextResponse.json({ code: 0 });
        }
        
        // We only care about text messages for now
        if (messageType === 'text') {
            const content = JSON.parse(message.content);
            const text = content.text?.trim();
            
            // SPECIAL COMMANDS FOR CONFIGURATION
            if (text === 'ping' || text === 'id') {
                if (senderId) {
                    await sendMessage(senderId, { text: `Pong! Your OpenID is: ${senderId}` });
                }
                return NextResponse.json({ code: 0 });
            }

            // Normal Reply Logic
            if (text) {
                const referencedMessageId = message.parent_id || message.root_id;
                const mappedConversationId = getConversationForFeishuMessage(referencedMessageId);
                const explicit = text.match(/^#([a-f0-9]{8})\s+([\s\S]+)$/i);
                const replyText = explicit ? explicit[2].trim() : text;
                const lastConversation = await prisma.conversation.findFirst({
                    where: mappedConversationId
                      ? { id: mappedConversationId }
                      : explicit
                        ? { id: { endsWith: explicit[1] } }
                        : { OR: [{ status: 'active' }, { status: 'pending_human' }] },
                    orderBy: { updatedAt: 'desc' },
                    include: { visitor: true }
                });
                
                if (lastConversation) {
                    console.log(`Forwarding Feishu reply to conversation ${lastConversation.id}`);
                    
                    // 1. Save Admin Message to Database
                    await prisma.$transaction([
                        prisma.message.create({
                            data: {
                                id: crypto.randomUUID(),
                                conversationId: lastConversation.id,
                                role: 'admin',
                                content: replyText,
                                contentType: 'text',
                                action: 'human_reply'
                            }
                        }),
                        prisma.conversation.update({
                            where: { id: lastConversation.id },
                            data: { mode: 'human', status: 'active', updatedAt: new Date() }
                        })
                    ]);
                    
                    // 2. If it's a WeChat user, push to WeChat
                    if (lastConversation.visitor?.ip.startsWith('wechat:')) {
                        const openId = lastConversation.visitor.ip.split(':')[1];
                        await sendWeChatCustomMessage(openId, replyText);
                    } else {
                        // 3. If it's a Web user, we can't push proactively unless using WebSocket (which we don't have).
                        // However, we saved the message to DB with role='assistant'.
                        // The frontend polls for new messages (via SWR or similar), so the user WILL receive it.
                        // We just need to make sure the message is saved correctly (which it is).
                        console.log('Saved admin reply for Web user. User will see it on next poll.');
                    }
                    
                    // 4. Confirm to Feishu
                    await sendMessage(senderId, { text: `✅ 已人工回复会话 #${lastConversation.id.slice(-8)}：${replyText}` });
                } else {
                    console.warn('No active conversation found to reply to.');
                    await sendMessage(senderId, { text: '❌ 发送失败：未找到对应会话。请直接回复客服通知卡片，或使用“#会话后8位 回复内容”。' });
                }
            }
        }
    }

    return NextResponse.json({ code: 0, msg: "success" });
  } catch (error) {
    console.error('Feishu Webhook Error:', error);
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 });
  }
}

// Helper to send WeChat Custom Message (Customer Service API)
async function sendWeChatCustomMessage(touser: string, content: string) {
    try {
        const { WECHAT_CONFIG } = await import('@/lib/wechat');
        if (!WECHAT_CONFIG.appSecret) {
            console.warn('WeChat AppSecret not configured, cannot send custom message.');
            return;
        }

        // 1. Get Access Token
        const tokenUrl = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${WECHAT_CONFIG.appId}&secret=${WECHAT_CONFIG.appSecret}`;
        const tokenRes = await fetch(tokenUrl);
        const tokenData = await tokenRes.json();
        
        if (!tokenData.access_token) {
            console.error('Failed to get WeChat Access Token:', tokenData);
            return;
        }

        // 2. Send Message
        const url = `https://api.weixin.qq.com/cgi-bin/message/custom/send?access_token=${tokenData.access_token}`;
        const body = {
            touser,
            msgtype: "text",
            text: {
                content
            }
        };

        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        
        const data = await res.json();
        if (data.errcode !== 0) {
            console.error('Failed to send WeChat Custom Message:', data);
        } else {
            console.log('WeChat Custom Message sent successfully.');
        }
    } catch (e) {
        console.error('WeChat Send Error:', e);
    }
}
