import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { db_host, db_port, db_user, db_pass, db_name } = body;

    if (!db_host || !db_port || !db_user || !db_pass || !db_name) {
      return NextResponse.json({ error: '请填写完整的数据库信息' }, { status: 400 });
    }

    const databaseUrl = `mysql://${encodeURIComponent(db_user)}:${encodeURIComponent(db_pass)}@${db_host}:${db_port}/${encodeURIComponent(db_name)}`;

    const prisma = new PrismaClient({
      datasources: {
        db: {
          url: databaseUrl,
        },
      },
    });

    try {
      // 尝试连接
      await prisma.$connect();
      // 尝试执行一个简单的查询
      await prisma.$queryRaw`SELECT 1`;
      
      await prisma.$disconnect();
      return NextResponse.json({ success: true, message: '数据库连接成功' });
    } catch (error: any) {
      await prisma.$disconnect();
      console.error('Database connection check failed:', error);
      
      let errorMessage = '数据库连接失败';
      if (error.code === 'P1001') {
        errorMessage = '无法连接到数据库服务器，请检查主机地址和端口';
      } else if (error.code === 'P1013') {
        errorMessage = '无效的数据库连接字符串';
      } else if (error.code === 'P1003') {
         // Database does not exist - technically we can create it, but for connection check let's warn
         // But prisma db push can create it. Let's distinguish auth error from no-db error.
         // Actually, if we can connect but db missing, that's partial success.
         // But P1003 means "Database does not exist".
         return NextResponse.json({ success: true, message: '连接成功 (数据库不存在，将自动创建)' });
      } else if (error.message && error.message.includes('Authentication failed')) {
        errorMessage = '数据库用户名或密码错误';
      } else if (error.message && error.message.includes('Access denied')) {
         errorMessage = '数据库访问被拒绝，请检查权限';
      }
      
      return NextResponse.json({ error: errorMessage, details: error.message }, { status: 400 });
    }

  } catch (error: any) {
    return NextResponse.json({ error: '请求处理失败', details: error.message }, { status: 500 });
  }
}
