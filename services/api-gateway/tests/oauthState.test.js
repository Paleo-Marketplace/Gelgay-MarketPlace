const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const {
  DEFAULT_TTL_MS,
  createStateNonce,
  createOAuthState,
  verifyOAuthState,
  timingSafeEqual
} = require('../utils/oauthState');

const ENV_KEYS = ['OAUTH_STATE_SECRET', 'JWT_SECRET'];
let snapshot = {};

const createPayload = (overrides = {}) => ({
  role: 'buyer',
  returnUrl: '/orders',
  frontendOrigin: 'https://shop.example.com',
  nonce: createStateNonce(),
  ...overrides
});

describe('Signed OAuth state', () => {
  beforeEach(() => {
    snapshot = {};
    for (const key of ENV_KEYS) snapshot[key] = process.env[key];

    process.env.JWT_SECRET = 'test-jwt-secret-that-is-long-enough-for-hmac-signing';
    delete process.env.OAUTH_STATE_SECRET;
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (snapshot[key] === undefined) delete process.env[key];
      else process.env[key] = snapshot[key];
    }
  });

  it('round-trips a valid payload', () => {
    const payload = createPayload();
    const token = createOAuthState(payload);

    assert.deepEqual(verifyOAuthState(token), {
      role: 'buyer',
      returnUrl: '/orders',
      frontendOrigin: 'https://shop.example.com',
      nonce: payload.nonce,
      iat: verifyOAuthState(token).iat
    });
  });

  it('clamps admin to buyer and defaults unknown roles', () => {
    const token = createOAuthState(createPayload({ role: 'admin' }));
    assert.equal(verifyOAuthState(token).role, 'buyer');

    const other = createOAuthState(createPayload({ role: 'superuser' }));
    assert.equal(verifyOAuthState(other).role, 'buyer');
  });

  it('rejects a tampered payload', () => {
    const token = createOAuthState(createPayload());
    const [, signature] = token.split('.');
    const forgedBody = Buffer.from(JSON.stringify({
      role: 'vendor',
      returnUrl: '/',
      frontendOrigin: 'https://evil.example.net',
      nonce: createStateNonce(),
      iat: Date.now()
    })).toString('base64url');

    assert.equal(verifyOAuthState(`${forgedBody}.${signature}`), null);
  });

  it('rejects a tampered signature', () => {
    const token = createOAuthState(createPayload());
    const [body, signature] = token.split('.');
    const flipped = signature.slice(0, -1) + (signature.endsWith('a') ? 'b' : 'a');

    assert.equal(verifyOAuthState(`${body}.${flipped}`), null);
  });

  it('rejects tokens signed with a different secret', () => {
    const token = createOAuthState(createPayload());

    process.env.OAUTH_STATE_SECRET = 'a-completely-different-secret-value';
    assert.equal(verifyOAuthState(token), null);
  });

  it('prefers OAUTH_STATE_SECRET over JWT_SECRET', () => {
    process.env.OAUTH_STATE_SECRET = 'dedicated-oauth-state-secret';
    const token = createOAuthState(createPayload());
    assert.ok(verifyOAuthState(token));

    delete process.env.OAUTH_STATE_SECRET;
    assert.equal(verifyOAuthState(token), null);
  });

  it('rejects expired tokens', () => {
    const token = createOAuthState(createPayload({ issuedAt: Date.now() - DEFAULT_TTL_MS - 1 }));
    assert.equal(verifyOAuthState(token), null);
  });

  it('rejects future-dated tokens', () => {
    const token = createOAuthState(createPayload({ issuedAt: Date.now() + 60 * 1000 }));
    assert.equal(verifyOAuthState(token), null);
  });

  it('rejects malformed tokens', () => {
    assert.equal(verifyOAuthState(''), null);
    assert.equal(verifyOAuthState('not-a-token'), null);
    assert.equal(verifyOAuthState('a.b.c'), null);
    assert.equal(verifyOAuthState(null), null);
    assert.equal(verifyOAuthState(undefined), null);
  });

  it('requires a valid nonce when creating state', () => {
    assert.throws(() => createOAuthState(createPayload({ nonce: 'short' })), /valid nonce/);
    assert.throws(() => createOAuthState(createPayload({ nonce: undefined })), /valid nonce/);
  });

  it('generates unique 32-character hex nonces', () => {
    const first = createStateNonce();
    const second = createStateNonce();

    assert.match(first, /^[a-f0-9]{32}$/);
    assert.notEqual(first, second);
  });

  it('compares nonces without throwing on length mismatch', () => {
    assert.equal(timingSafeEqual('abc', 'abc'), true);
    assert.equal(timingSafeEqual('abc', 'abd'), false);
    assert.equal(timingSafeEqual('abc', 'abcdef'), false);
    assert.equal(timingSafeEqual(undefined, 'abc'), false);
  });

  it('fails closed when no signing secret is configured', () => {
    delete process.env.JWT_SECRET;
    delete process.env.OAUTH_STATE_SECRET;

    assert.throws(() => createOAuthState(createPayload()), /must be configured/);
  });
});
