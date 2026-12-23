import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// WebSocket代理API端点
export async function GET(request: NextRequest) {
  try {
    // 由于移除了ws模块依赖，现在返回一个简化的响应
    // 客户端应该直接连接到豆包语音API或使用我们的替代端点
    return NextResponse.json({
      message: 'WebSocket服务器已停用，请使用/doubao/voice/token端点代替',
      alternativeEndpoint: '/api/doubao/voice/token',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('处理请求失败:', error);
    return NextResponse.json(
      { error: '处理请求失败' },
      { status: 500 }
    );
  }
}

