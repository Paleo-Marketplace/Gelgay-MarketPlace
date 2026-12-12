const crypto = require('crypto');

/**
 * Signed, expiring OAuth `state` tokens.
 *
 * The payload is JSON encoded, base64url encoded, and signed with HMAC-SHA256.
 * Verification is constant-time and rejects expired or malformed tokens so a
 * caller can never inject fields such as `role` or `returnUrl`.
 */

const DEFAULT_TTL_MS = 10 * 60 * 1000;
const NONCE_PATTERN = /^[a-f0-9]{32}$/;

const getSecret = () => {
  const secret = process.env.OAUTH_STATE_SECRET || process.env.JWT_SECRET;
  if (typeof secret !== 'string' || secret.trim() === '') {
    throw new Error('OAUTH_STATE_SECRET or JWT_SECRET must be configured to sign OAuth state');
  }
  return secret;
};

const timingSafeEqual = (left, right) => {
  const leftBuffer = Buffer.from(String(left ?? ''), 'utf8');
  const rightBuffer = Buffer.from(String(right ?? ''), 'utf8');

  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
};

const signPayload = (payload) => {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', getSecret()).update(body).digest('base64url');
  return `${body}.${signature}`;
};

const createStateNonce = () => crypto.randomBytes(16).toString('hex');

const normalizeRole = (role) => (['buyer', 'vendor'].includes(role) ? role : 'buyer');

const createOAuthState = ({ role, returnUrl, frontendOrigin, nonce, issuedAt = Date.now() }) => {
  if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce)) {
    throw new Error('OAuth state requires a valid nonce');
  }

  return signPayload({
    role: normalizeRole(role),
    returnUrl: typeof returnUrl === 'string' ? returnUrl : '/',
    frontendOrigin: typeof frontendOrigin === 'string' ? frontendOrigin : '',
    nonce,
    iat: issuedAt
  });
};

const verifyOAuthState = (token, { ttlMs = DEFAULT_TTL_MS, now = Date.now() } = {}) => {
  if (typeof token !== 'string' || token.length === 0) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [body, signature] = parts;
  if (!body || !signature) return null;

  const expected = crypto.createHmac('sha256', getSecret()).update(body).digest('base64url');
  if (!timingSafeEqual(signature, expected)) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch (_) {
    return null;
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat)) return null;

  const age = now - payload.iat;
  if (age < 0 || age > ttlMs) return null;

  if (typeof payload.nonce !== 'string' || !NONCE_PATTERN.test(payload.nonce)) return null;

  return {
    role: normalizeRole(payload.role),
    returnUrl: typeof payload.returnUrl === 'string' ? payload.returnUrl : '/',
    frontendOrigin: typeof payload.frontendOrigin === 'string' ? payload.frontendOrigin : '',
    nonce: payload.nonce,
    iat: payload.iat
  };
};

module.exports = {
  DEFAULT_TTL_MS,
  NONCE_PATTERN,
  createStateNonce,
  createOAuthState,
  verifyOAuthState,
  timingSafeEqual
};
