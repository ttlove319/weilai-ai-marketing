import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { prisma } from '@/app/lib/prisma';

function publicAvatarUrl(req: NextRequest, avatar: string | null | undefined) {
  if (!avatar || /^https?:\/\//i.test(avatar)) return avatar || '';
  return new URL(avatar.startsWith('/') ? avatar : `/${avatar}`, req.url).toString();
}

export async function GET(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Calculate stats dynamically
  const historyCount = await prisma.userhistory.count({ where: { userId: user.id } });
  const favoritesCount = await prisma.userfavorite.count({ where: { userId: user.id } });
  const postsCount = await prisma.userpost.count({ where: { userId: user.id } });
  
  // Rank logic (mock)
  const rank = "Top 5%"; 
  const permissions = new Set<string>((user as any).permissions || []);
  const isAdmin = Boolean((user as any).isAdmin);
  const isSuperAdmin = Boolean((user as any).isSuperAdmin);
  const hasAny = (...codes: string[]) => isSuperAdmin || codes.some(code => permissions.has(code));
  const managementCards = isAdmin ? [
    ...(hasAny('content:create') ? ['gallery_create'] : []),
    ...(hasAny('content:read', 'content:write', 'content:create', 'content:update') ? ['post_mgmt'] : []),
    'data_insight',
    ...(hasAny('admin.user.view', 'admin.role.view', 'admin.permission.view', 'user:read') ? ['member_mgmt'] : []),
    ...(hasAny('content:read', 'content:write', 'content:update') ? ['post_audit'] : [])
  ] : [];

  return NextResponse.json({
    user: {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      avatar: publicAvatarUrl(req, user.avatar),
      level: user.level,
      role: user.role,
      points: user.points
    },
    stats: {
      todayRead: Math.floor(historyCount * 5), // Mock: 5 mins per article
      totalCreated: postsCount, // or favoritesCount
      favorites: favoritesCount,
      rank,
      level: `Lv. ${user.level}`
    },
    access: {
      isAdmin,
      managementCards
    }
  });
}

export async function PUT(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const data = await req.json();
    
    // Update user profile
    // Only allow updating nickname, avatar, email (contact)
    const updatedUser = await prisma.appuser.update({
      where: { id: user.id },
      data: {
        nickname: data.nickname,
        avatar: data.avatar,
        email: data.email, // Contact info
      }
    });

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        nickname: updatedUser.nickname,
        avatar: publicAvatarUrl(req, updatedUser.avatar),
        email: updatedUser.email,
        level: updatedUser.level,
        role: user.role, // Keep role from token or user obj (assuming role doesn't change here)
        points: updatedUser.points
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
