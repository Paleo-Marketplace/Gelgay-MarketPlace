/**
 * Courier web view runtime URL configuration.
 *
 * This is the only courier-web-view module allowed to contain a development
 * localhost URL. Application code must import these helpers instead of
 * hardcoding fallbacks (enforced by scripts/check-localhost.js).
 */
export const DEV_API_URL = 'http://localhost:5000';
export const PRODUCTION_API_URL = 'https://gelgay-api.onrender.com';

export const getBaseApiUrl = () => {
  if (typeof window !== 'undefined') {
    if (window.__API_URL__) return window.__API_URL__;
    const hostname = window.location.hostname;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      const configured = import.meta.env.VITE_API_URL;
      if (configured && !configured.includes('localhost') && !configured.includes('127.0.0.1')) {
        return configured.replace(/\/+$/, '');
      }
      return PRODUCTION_API_URL;
    }
  }
  return (import.meta.env.VITE_API_URL || DEV_API_URL).replace(/\/+$/, '');
};
