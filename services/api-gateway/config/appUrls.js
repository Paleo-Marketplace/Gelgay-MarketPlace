/**
 * Centralized runtime URL resolution for the API gateway.
 *
 * This is the only API-gateway module allowed to contain development localhost
 * defaults. Route handlers and services must resolve URLs through these helpers
 * so production deployments are configured entirely through environment
 * variables and never fall back to a developer machine.
 */

const DEV_API_URL = 'http://localhost:5000';
const DEV_BUYER_STORE_URL = 'http://localhost:3000';
const DEV_OCR_URL = 'http://localhost:8000/parse-receipt';
const PRODUCTION_BUYER_STORE_URL = 'https://gelgay-marketplace.vercel.app';

const DEV_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176'
];

const isNonEmpty = (value) => typeof value === 'string' && value.trim() !== '';

const sanitizeUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  return url.trim().replace(/[)\]'",.\s]+$/, '').replace(/\/+$/, '');
};

const toHttpUrl = (value) => {
  const cleaned = sanitizeUrl(value);
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? cleaned : '';
  } catch (_) {
    return '';
  }
};

const getRequestHost = (req) => {
  if (!req) return '';
  if (typeof req.get === 'function') {
    return (req.get('host') || '').trim();
  }
  return ((req.headers && req.headers.host) || '').trim();
};

const getRequestProtocol = (req) => {
  if (!req) return 'http';
  const forwarded = req.headers && req.headers['x-forwarded-proto'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const protocol = (raw || req.protocol || 'http').split(',')[0].trim();
  return protocol || 'http';
};

const getRequestBaseUrl = (req) => {
  const host = getRequestHost(req);
  if (!host) return '';

  const protocol = getRequestProtocol(req);
  const scheme = process.env.NODE_ENV === 'production' || protocol.includes('https') ? 'https' : 'http';
  return `${scheme}://${host}`;
};

const getApiBaseUrl = (req) => {
  const configured = sanitizeUrl(process.env.PUBLIC_API_URL);
  if (configured) return configured;

  const fromRequest = getRequestBaseUrl(req);
  if (fromRequest) return fromRequest;

  if (process.env.NODE_ENV !== 'production') {
    return DEV_API_URL;
  }

  throw new Error('PUBLIC_API_URL must be configured in production to resolve API URLs');
};

const getGoogleCallbackUrl = (req) => {
  const configured = sanitizeUrl(process.env.GOOGLE_CALLBACK_URL);
  if (configured) {
    return configured.endsWith('/callback') ? configured : `${configured}/api/auth/google/callback`;
  }

  return `${getApiBaseUrl(req)}/api/auth/google/callback`;
};

const getFrontendBaseUrl = (req, stateOrigin = null) => {
  const requestedOrigin = toHttpUrl(stateOrigin);
  if (requestedOrigin) return requestedOrigin;

  const configured = sanitizeUrl(process.env.BUYER_STORE_URL);
  if (configured) return configured;

  const requestOrigin = toHttpUrl(req && req.headers && req.headers.origin);
  if (requestOrigin) return requestOrigin;

  const refererOrigin = toHttpUrl(req && req.headers && req.headers.referer);
  if (refererOrigin) {
    try {
      return new URL(refererOrigin).origin;
    } catch (_) {}
  }

  if (process.env.NODE_ENV === 'production') {
    return PRODUCTION_BUYER_STORE_URL;
  }

  return DEV_BUYER_STORE_URL;
};

const getBuyerStoreUrl = (req = null) => getFrontendBaseUrl(req);

const getOcrServiceUrl = () => {
  const configured = [
    process.env.OCR_SERVICE_URL,
    process.env.RECEIPT_PARSER_URL,
    process.env.PYTHON_OCR_URL
  ].map(sanitizeUrl).find(Boolean);

  if (configured) return configured;

  if (process.env.NODE_ENV !== 'production') {
    return DEV_OCR_URL;
  }

  throw new Error('OCR_SERVICE_URL must be configured in production');
};

const getAllowedOrigins = () => {
  const configured = process.env.ALLOWED_ORIGINS;
  if (isNonEmpty(configured)) {
    return configured.split(',').map((origin) => origin.trim()).filter(Boolean);
  }

  const buyerStoreUrl = sanitizeUrl(process.env.BUYER_STORE_URL);
  if (buyerStoreUrl) return [buyerStoreUrl];

  if (process.env.NODE_ENV === 'production') {
    return [PRODUCTION_BUYER_STORE_URL];
  }

  return [...DEV_ALLOWED_ORIGINS];
};

module.exports = {
  DEV_API_URL,
  DEV_BUYER_STORE_URL,
  DEV_OCR_URL,
  PRODUCTION_BUYER_STORE_URL,
  sanitizeUrl,
  toHttpUrl,
  getRequestBaseUrl,
  getApiBaseUrl,
  getGoogleCallbackUrl,
  getFrontendBaseUrl,
  getBuyerStoreUrl,
  getOcrServiceUrl,
  getAllowedOrigins
};
