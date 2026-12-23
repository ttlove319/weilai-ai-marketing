import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { verifyPassword } from '@/app/lib/auth';
import { signToken } from '@/app/lib/jwt';

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 });
    }

    // 1. Try Admin Login First (Priority)
    // This ensures admins always get 'admin' role even if they have an appuser record
    const adminUser = await prisma.adminuser.findUnique({
        where: { username }
    });
    
    if (adminUser && adminUser.status === 'active') {
         const isAdminValid = await verifyPassword(password, adminUser.password);
         if (isAdminValid) {
             // Ensure AppUser exists for this admin to support app features (posts, history)
             // We sync basic info from AdminUser to AppUser
             let appUser = await prisma.appuser.findUnique({ where: { username } });
             
             if (!appUser) {
                appUser = await prisma.appuser.create({
                    data: {
                        username: adminUser.username,
                        password: adminUser.password,
                        nickname: adminUser.name || 'Admin',
                        avatar: adminUser.avatar,
                        status: 'active',
                        level: 99,
                        points: 9999
                    }
                });
             }

             // Use AppUser ID for token to satisfy foreign keys, but grant 'admin' role
             const token = await signToken({ 
                 id: appUser.id, 
                 username: appUser.username, 
                 role: 'admin' 
             });

             return NextResponse.json({
                token,
                user: {
                    id: appUser.id,
                    username: appUser.username,
                    nickname: appUser.nickname,
                    avatar: appUser.avatar,
                    role: 'admin',
                    level: appUser.level,
                    points: appUser.points
                }
             });
         }
    }

    // 2. Fallback to Regular App User Login
    const user = await prisma.appuser.findUnique({
      where: { username }
    });

    if (!user) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    if (user.status !== 'active') {
      return NextResponse.json({ error: 'Account inactive' }, { status: 401 });
    }
    
    // Check soft delete
    if (user.deletedAt) {
      return NextResponse.json({ error: 'Account deleted' }, { status: 401 });
    }

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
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
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
