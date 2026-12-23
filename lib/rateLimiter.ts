// API请求速率限制器
import { NextRequest } from 'next/server';
import crypto from 'crypto';

interface RateLimitOptions {
  windowSize: number; // 窗口大小（毫秒）
  maxRequests: number; // 窗口内最大请求数
  keyGenerator?: (request: NextRequest | Request | any) => string; // 键生成器函数
}

interface RateLimitResult {
  success: boolean; // 是否允许请求
  remaining: number; // 剩余可用请求数
  resetTime?: number; // 重置时间戳
}

// 默认配置
const defaultOptions: RateLimitOptions = {
  windowSize: 60 * 1000, // 1分钟
  maxRequests: 60 // 每分钟60次请求
};

// 内存存储
interface RateLimitEntry {
  count: number;
  lastRequest: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

// 默认键生成器
function defaultKeyGenerator(request: NextRequest | Request | any): string {
  // 首先尝试获取IP地址
  let ip = '';
  
  const headers = request.headers;
  
  // 检查各种可能的IP头
  const ipHeaders = [
    'x-forwarded-for',
    'x-real-ip',
    'client-ip',
    'forwarded'
  ];
  
  for (const header of ipHeaders) {
    let value;
    if (typeof headers.get === 'function') {
        value = headers.get(header);
    } else {
        value = headers[header];
    }

    if (value) {
      // 对于x-forwarded-for，可能包含多个IP，取第一个
      if (Array.isArray(value)) {
          ip = value[0];
      } else {
          ip = header === 'x-forwarded-for' ? value.split(',')[0].trim() : value;
      }
      break;
    }
  }
  
  // 如果没有找到IP，使用一个唯一标识符
  if (!ip) {
      // Check for connection remoteAddress (for IncomingMessage)
      if (request.connection && request.connection.remoteAddress) {
          ip = request.connection.remoteAddress;
      } else if (request.socket && request.socket.remoteAddress) {
          ip = request.socket.remoteAddress;
      } else {
        // 在实际应用中，这里可能需要使用其他方法来识别客户端
        // 比如API密钥、用户ID等
        ip = crypto.randomUUID();
      }
  }
  
  return ip;
}

// 清理过期的速率限制条目
function cleanupExpiredEntries(): void {
  const now = Date.now();
  
  for (const [key, entry] of rateLimitStore.entries()) {
    // 如果条目超过10分钟未更新，则清理
    if (now - entry.lastRequest > 10 * 60 * 1000) {
      rateLimitStore.delete(key);
    }
  }
}

// 定期清理过期条目
setInterval(cleanupExpiredEntries, 5 * 60 * 1000); // 每5分钟清理一次

/**
 * 应用速率限制
 * @param request 请求对象
 * @param options 速率限制选项
 * @returns 速率限制结果
 */
export async function rateLimit(
  request: NextRequest | Request | any,
  options?: Partial<RateLimitOptions>
): Promise<RateLimitResult> {
  try {
    const mergedOptions = {
      ...defaultOptions,
      ...options
    };
    
    // 生成客户端键
    const key = mergedOptions.keyGenerator
      ? mergedOptions.keyGenerator(request)
      : defaultKeyGenerator(request);

    // 在开发环境下放宽速率限制，或者如果是本地回环地址
    if (process.env.NODE_ENV === 'development' || key.includes('::1') || key.includes('127.0.0.1')) {
      return {
        success: true,
        remaining: 999,
        resetTime: Date.now() + 60000
      };
    }
    
    const now = Date.now();
    const windowStart = now - mergedOptions.windowSize;
    
    // 获取当前条目或创建新条目
    let entry = rateLimitStore.get(key);
    
    if (!entry || entry.lastRequest < windowStart) {
      // 创建新条目
      entry = {
        count: 1,
        lastRequest: now
      };
      rateLimitStore.set(key, entry);
      
      return {
        success: true,
        remaining: mergedOptions.maxRequests - 1,
        resetTime: now + mergedOptions.windowSize
      };
    }
    
    // 更新请求计数
    entry.count += 1;
    entry.lastRequest = now;
    
    // 检查是否超过限制
    const remaining = Math.max(0, mergedOptions.maxRequests - entry.count);
    const success = entry.count <= mergedOptions.maxRequests;
    
    return {
      success,
      remaining,
      resetTime: now + mergedOptions.windowSize
    };
  } catch (error) {
    console.error('应用速率限制失败:', error);
    
    // 出错时默认允许请求
    return {
      success: true,
      remaining: defaultOptions.maxRequests
    };
  }
}

/**
 * 为特定资源类型应用速率限制
 * @param request 请求对象
 * @param resourceType 资源类型
 * @returns 速率限制结果
 */
export async function rateLimitByResource(
  request: NextRequest | Request | any,
  resourceType: string
): Promise<RateLimitResult> {
  // 根据资源类型设置不同的限制
  const resourceLimits: Record<string, RateLimitOptions> = {
    'auth': {
      windowSize: 60 * 1000, // 1分钟
      maxRequests: 10 // 每分钟10次请求
    },
    'websocket': {
      windowSize: 60 * 1000, // 1分钟
      maxRequests: 60 // 每分钟60次连接请求
    },
    'api': {
      windowSize: 60 * 1000, // 1分钟
      maxRequests: 60 // 每分钟60次请求
    }
  };
  
  const options = resourceLimits[resourceType] || defaultOptions;
  
  // 生成包含资源类型的键
  const customKeyGenerator = (req: NextRequest | Request | any): string => {
    const baseKey = defaultKeyGenerator(req);
    return `${resourceType}:${baseKey}`;
  };
  
  return rateLimit(request, { ...options, keyGenerator: customKeyGenerator });
}

/**
 * 创建自定义速率限制器
 * @param options 速率限制选项
 * @returns 速率限制函数
 */
export function createRateLimiter(options: RateLimitOptions) {
  return (request: NextRequest | Request | any): Promise<RateLimitResult> => {
    return rateLimit(request, options);
  };
}
