/**
 * Buyer storefront runtime URL configuration.
 *
 * This is the only buyer-storefront module allowed to contain a development
 * localhost URL. Application code must import these helpers instead of
 * hardcoding fallbacks (enforced by scripts/check-localhost.js).
 */
export const DEV_API_URL = 'http://localhost:5000';
export const PRODUCTION_API_URL = 'https://gelgay-api.onrender.com';

const normalize = (value) => (value || '').replace(/\/+$/, '');

export const getPublicApiBaseUrl = () => {
  const configured = normalize(process.env.NEXT_PUBLIC_API_URL);
  if (configured) return configured;

  if (process.env.NODE_ENV === 'production') return PRODUCTION_API_URL;

  return DEV_API_URL;
};

export const getApiBaseUrl = () => {
  if (typeof window === 'undefined') {
    const internal = normalize(process.env.INTERNAL_API_URL);
    if (internal) return internal;
  }

  return getPublicApiBaseUrl();
};
