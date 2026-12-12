const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const urls = require('../config/appUrls');

const ENV_KEYS = [
  'NODE_ENV',
  'PUBLIC_API_URL',
  'GOOGLE_CALLBACK_URL',
  'BUYER_STORE_URL',
  'ALLOWED_ORIGINS',
  'OCR_SERVICE_URL',
  'RECEIPT_PARSER_URL',
  'PYTHON_OCR_URL'
];

let snapshot = {};

const makeReq = ({ host = 'localhost:5000', protocol = 'http', headers = {} } = {}) => ({
  protocol,
  headers,
  get(name) {
    if (String(name).toLowerCase() === 'host') return host;
    return headers[String(name).toLowerCase()];
  }
});

describe('Centralized URL configuration', () => {
  beforeEach(() => {
    snapshot = {};
    for (const key of ENV_KEYS) snapshot[key] = process.env[key];

    for (const key of ENV_KEYS) delete process.env[key];
    process.env.NODE_ENV = 'development';
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (snapshot[key] === undefined) delete process.env[key];
      else process.env[key] = snapshot[key];
    }
  });

  it('sanitizes trailing punctuation and slashes', () => {
    assert.equal(urls.sanitizeUrl(' https://example.com/callback/ '), 'https://example.com/callback');
    assert.equal(urls.sanitizeUrl('https://example.com/callback).'), 'https://example.com/callback');
    assert.equal(urls.sanitizeUrl(null), '');
  });

  it('uses GOOGLE_CALLBACK_URL verbatim when it already targets the callback', () => {
    process.env.GOOGLE_CALLBACK_URL = 'https://api.example.com/api/auth/google/callback';
    assert.equal(urls.getGoogleCallbackUrl(makeReq()), 'https://api.example.com/api/auth/google/callback');
  });

  it('appends the callback path to a configured Google callback base URL', () => {
    process.env.GOOGLE_CALLBACK_URL = 'https://api.example.com';
    assert.equal(urls.getGoogleCallbackUrl(makeReq()), 'https://api.example.com/api/auth/google/callback');
  });

  it('prefers PUBLIC_API_URL for the callback', () => {
    process.env.PUBLIC_API_URL = 'https://api.example.com/';
    assert.equal(urls.getGoogleCallbackUrl(makeReq()), 'https://api.example.com/api/auth/google/callback');
  });

  it('derives the callback from the request when no environment URL is set', () => {
    assert.equal(urls.getGoogleCallbackUrl(makeReq()), 'http://localhost:5000/api/auth/google/callback');
  });

  it('forces https on the request-derived callback in production', () => {
    process.env.NODE_ENV = 'production';
    assert.equal(
      urls.getGoogleCallbackUrl(makeReq({ host: 'api.example.com' })),
      'https://api.example.com/api/auth/google/callback'
    );
  });

  it('fails fast when production cannot resolve an API URL', () => {
    process.env.NODE_ENV = 'production';
    assert.throws(() => urls.getGoogleCallbackUrl(null), /PUBLIC_API_URL must be configured/);
  });

  it('prefers a trusted explicit frontend origin, then BUYER_STORE_URL', () => {
    process.env.ALLOWED_ORIGINS = 'https://shop.example.com';
    assert.equal(urls.getFrontendBaseUrl(makeReq(), 'https://shop.example.com/'), 'https://shop.example.com');

    process.env.BUYER_STORE_URL = 'https://store.example.com/';
    assert.equal(urls.getFrontendBaseUrl(makeReq(), ''), 'https://store.example.com');
  });

  it('ignores untrusted explicit frontend origins', () => {
    process.env.ALLOWED_ORIGINS = 'https://shop.example.com';
    assert.equal(
      urls.getFrontendBaseUrl(makeReq(), 'https://evil.example.net/steal'),
      urls.DEV_BUYER_STORE_URL
    );
  });

  it('derives the frontend URL from trusted request headers and ignores unsafe schemes', () => {
    assert.equal(
      urls.getFrontendBaseUrl(makeReq({ headers: { origin: 'http://localhost:3000' } })),
      'http://localhost:3000'
    );

    process.env.ALLOWED_ORIGINS = 'https://shop.example.com';
    assert.equal(
      urls.getFrontendBaseUrl(makeReq({ headers: { referer: 'https://shop.example.com/orders?x=1' } })),
      'https://shop.example.com'
    );
    assert.equal(
      urls.getFrontendBaseUrl(makeReq({ headers: { referer: 'https://evil.example.net/orders?x=1' } })),
      urls.DEV_BUYER_STORE_URL
    );
    assert.equal(
      urls.getFrontendBaseUrl(makeReq({ headers: { origin: 'javascript:alert(1)' } })),
      urls.DEV_BUYER_STORE_URL
    );
  });

  it('uses the production storefront fallback only in production', () => {
    process.env.NODE_ENV = 'production';
    assert.equal(urls.getFrontendBaseUrl(null), urls.PRODUCTION_BUYER_STORE_URL);

    process.env.NODE_ENV = 'development';
    assert.equal(urls.getFrontendBaseUrl(null), urls.DEV_BUYER_STORE_URL);
  });

  it('parses ALLOWED_ORIGINS and falls back to development origins', () => {
    process.env.ALLOWED_ORIGINS = 'https://a.example.com, https://b.example.com ';
    assert.deepEqual(urls.getAllowedOrigins(), ['https://a.example.com', 'https://b.example.com']);

    delete process.env.ALLOWED_ORIGINS;
    assert.ok(urls.getAllowedOrigins().includes('http://localhost:3000'));
  });

  it('keeps relative post-auth redirects on the storefront', () => {
    process.env.ALLOWED_ORIGINS = 'https://shop.example.com';
    const req = makeReq();

    assert.equal(
      urls.resolvePostAuthRedirect(req, '/orders?tab=open', 'https://shop.example.com'),
      'https://shop.example.com/orders?tab=open'
    );
    assert.equal(
      urls.resolvePostAuthRedirect(req, '/', 'https://shop.example.com'),
      'https://shop.example.com'
    );
  });

  it('rejects protocol-relative and foreign redirect targets', () => {
    process.env.ALLOWED_ORIGINS = 'https://shop.example.com';
    const req = makeReq();

    assert.equal(
      urls.resolvePostAuthRedirect(req, '//evil.example.net/steal', 'https://shop.example.com'),
      'https://shop.example.com'
    );
    assert.equal(
      urls.resolvePostAuthRedirect(req, 'https://evil.example.net/steal', 'https://shop.example.com'),
      'https://shop.example.com'
    );
    assert.equal(
      urls.resolvePostAuthRedirect(req, 'javascript:alert(1)', 'https://shop.example.com'),
      'https://shop.example.com'
    );
    assert.equal(
      urls.resolvePostAuthRedirect(req, '/\\evil.example.net', 'https://shop.example.com'),
      'https://shop.example.com'
    );
    assert.equal(
      urls.resolvePostAuthRedirect(req, '/ok\nLocation: https://evil.example.net', 'https://shop.example.com'),
      'https://shop.example.com'
    );
  });

  it('allows absolute redirects only to trusted origins', () => {
    process.env.ALLOWED_ORIGINS = 'https://shop.example.com';
    const req = makeReq();

    assert.equal(
      urls.resolvePostAuthRedirect(req, 'https://shop.example.com/orders', 'https://shop.example.com'),
      'https://shop.example.com/orders'
    );
    assert.equal(
      urls.resolvePostAuthRedirect(req, 'https://shop.example.com.evil.net/orders', 'https://shop.example.com'),
      'https://shop.example.com'
    );
  });

  it('uses the trusted production storefront when no origin is available', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.BUYER_STORE_URL;
    delete process.env.ALLOWED_ORIGINS;

    assert.equal(
      urls.resolvePostAuthRedirect(null, '/orders'),
      `${urls.PRODUCTION_BUYER_STORE_URL}/orders`
    );
  });

  it('resolves OCR configuration from the environment', () => {
    assert.equal(urls.getOcrServiceUrl(), urls.DEV_OCR_URL);

    process.env.OCR_SERVICE_URL = 'https://ocr.example.com/parse-receipt';
    assert.equal(urls.getOcrServiceUrl(), 'https://ocr.example.com/parse-receipt');
  });

  it('fails fast when production has no OCR service configured', () => {
    process.env.NODE_ENV = 'production';
    assert.throws(() => urls.getOcrServiceUrl(), /OCR_SERVICE_URL must be configured/);
  });
});
