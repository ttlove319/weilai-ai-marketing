import { PrismaClient } from '@prisma/client'
import { isInstalled } from './is-installed'
import { env } from './env'

const globalForPrisma = global as unknown as { prisma: PrismaClient }

// 在构建阶段或未安装时，使用一个不进行实际连接的逻辑
let prismaInstance: PrismaClient;

const isInstalledCheck = () => {
  const dbUrl = env.DATABASE_URL || process.env.DATABASE_URL || '';

  // Priority 1: Check for placeholder (Build mode)
  if (dbUrl.includes('placeholder')) {
      return false;
  }

  // Priority 2: Trust lock file BUT require DB URL
  if (isInstalled()) {
      // If installed but DB URL is missing/empty, we MUST fall back to proxy to avoid crash,
      // or at least return false so we don't try to new PrismaClient with undefined.
      if (!dbUrl) {
          return false;
      }
      return true;
  }
  
  // Priority 3: Fallback check
  if (dbUrl && !dbUrl.includes('your_db_user')) {
      return true;
  }
  
  return false;
};

const shouldCreateProxy = typeof window === 'undefined' && !isInstalledCheck();
const connectionUrl = env.DATABASE_URL || process.env.DATABASE_URL;

if (shouldCreateProxy || !connectionUrl) {
  // 递归代理，拦截所有层级的调用
  const createProxy = (path: string = 'prisma'): any => {
    return new Proxy(() => {}, {
      get: (target, prop) => {
        if (prop === '$disconnect' || prop === '$connect') return () => Promise.resolve();
        if (typeof prop === 'symbol' || prop === 'then') return undefined;
        return createProxy(`${path}.${String(prop)}`);
      },
      apply: (target, thisArg, args) => {
        // Return an empty array by default to avoid "is not iterable" errors
        // Most Prisma operations return arrays (findMany, queryRaw) or objects (findFirst, update)
        // An empty array is safer for iteration.
        return Promise.resolve([]);
      }
    });
  };
  prismaInstance = createProxy() as PrismaClient;
} else {
  // Explicitly pass the database URL from the environment
  prismaInstance = globalForPrisma.prisma || new PrismaClient({
    datasources: {
      db: {
        url: connectionUrl,
      },
    },
  });
}

export const prisma = prismaInstance;

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
