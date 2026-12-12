/**
 * Buyer storefront runtime URL configuration.
 *
 * This is the only buyer-storefront module allowed to contain a development
 * localhost URL. Application code must import these helpers instead of
 * hardcoding fallbacks (enforced by scripts/check-localhost.js).
 */
export const DEV_API_URL = 'http://localhost:5000';

export const getPublicApiBaseUrl = () =>
  (process.env.NEXT_PUBLIC_API_URL || DEV_API_URL).replace(/\/+$/, '');

export const getApiBaseUrl = () =>
  (process.env.INTERNAL_API_URL || getPublicApiBaseUrl()).replace(/\/+$/, '');
