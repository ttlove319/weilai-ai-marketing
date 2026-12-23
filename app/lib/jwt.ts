import { SignJWT, jwtVerify, type JWTPayload } from 'jose';

const DEVELOPMENT_JWT_SECRET = 'dev-only-placeholder-jwt-secret-change-me';
const KNOWN_WEAK_SECRETS = new Set([
  'admin123',
  'change-me',
  'changeme',
  'dev-only-placeholder-jwt-secret-change-me',
  'jwt-secret',
  'secret',
  'your-secret-key',
]);

// 检查是否处于安装构建阶段 (由 install.sh 设置)
const isProductionBuild = process.env.NEXT_PHASE === 'phase-production-build';

function isWeakSecret(secret: string | undefined) {
  if (!secret || secret.length < 16) return true;
  return KNOWN_WEAK_SECRETS.has(secret.toLowerCase());
}

function resolveJwtSecret() {
  const configuredSecret = process.env.JWT_SECRET?.trim();

  if (process.env.NODE_ENV === 'production' && isWeakSecret(configuredSecret)) {
    // Next evaluates server modules during production builds. This value is build-only;
    // a production runtime without a configured strong secret still throws below.
    if (isProductionBuild) return DEVELOPMENT_JWT_SECRET;
    throw new Error('JWT_SECRET must be configured with a non-default value in production.');
  }

  return configuredSecret || DEVELOPMENT_JWT_SECRET;
}

const secretKey = new TextEncoder().encode(resolveJwtSecret());

export async function signToken(payload: JWTPayload) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1d')
    .sign(secretKey);
}

export async function verifyToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return payload;
  } catch {
    return null;
  }
}
