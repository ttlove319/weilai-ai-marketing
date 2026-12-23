import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { signToken } from '@/app/lib/jwt';
import crypto from 'crypto';
import { getSettings } from '@/app/lib/settings';

export async function POST(req: Request) {
  try {
    const { code, userInfo } = await req.json();
    
    let openid = '';
    
    const settings = await getSettings(false);
    const APPID = settings.wechatMiniProgram?.appId || process.env.WECHAT_MINI_PROGRAM_APPID || 'wx19ce005cb8604abc';
    const SECRET = settings.wechatMiniProgram?.appSecret || process.env.WECHAT_MINI_PROGRAM_SECRET;

    if (APPID && SECRET) {
        // Real WeChat Login
        const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${APPID}&secret=${SECRET}&js_code=${code}&grant_type=authorization_code`;
        const res = await fetch(url);
        const data = await res.json();
        
        if (data.errcode) {
            return NextResponse.json({ error: `WeChat API Error: ${data.errmsg}` }, { status: 400 });
        }
        openid = data.openid;
    } else if (process.env.NODE_ENV !== 'production') {
        console.warn('Missing WECHAT_MINI_PROGRAM_SECRET, using development-only mock login.');
        // Use a fixed mock OpenID for development to allow persistent sessions
        openid = 'mock_openid_dev_user'; 
    } else {
        console.error('WECHAT_MINI_PROGRAM_SECRET is missing in production.');
        return NextResponse.json({ error: 'WeChat login is not configured' }, { status: 503 });
    }

    const username = `wx_${openid}`;
    
    let user = await prisma.appuser.findUnique({
        where: { username }
    });

    if (!user) {
        // Register
        user = await prisma.appuser.create({
            data: {
                username,
                password: crypto.randomBytes(16).toString('hex'), // Random password
                nickname: userInfo?.nickName || 'WeChat User',
                avatar: userInfo?.avatarUrl || '',
                status: 'active',
                level: 1,
                points: 100 // Welcome bonus
            }
        });
        
        // Log point record
        await prisma.userpointrecord.create({
            data: {
                userId: user.id,
                amount: 100,
                type: 'REGISTER',
                description: 'Welcome Bonus'
            }
        });
    } else {
        // Update info if changed
        if (userInfo && (user.nickname !== userInfo.nickName || user.avatar !== userInfo.avatarUrl)) {
            user = await prisma.appuser.update({
                where: { id: user.id },
                data: {
                    nickname: userInfo.nickName,
                    avatar: userInfo.avatarUrl
                }
            });
        }
    }
    
    if (user.status !== 'active') {
        return NextResponse.json({ error: 'Account inactive' }, { status: 401 });
    }

    const token = await signToken({ id: user.id, username: user.username, role: 'app_user' });

    return NextResponse.json({
        token,
        user: {
            id: user.id,
            username: user.username,
            nickname: user.nickname,
            avatar: user.avatar,
            level: user.level,
            points: user.points
        }
    });

  } catch (error: any) {
    console.error('WeChat Login Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
