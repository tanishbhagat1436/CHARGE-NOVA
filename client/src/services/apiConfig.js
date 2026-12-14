/**
 * Dynamically resolves the backend API Base URL based on environment & current host.
 * - If VITE_API_URL is set, uses it directly.
 * - In production builds (e.g., Vercel), uses same-origin relative `/api` routes.
 * - In local development (localhost or LAN IP), resolves to port 5000 on the current host.
 */
export const getApiBaseUrl = () => {
  const configuredUrl = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL;
  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, '');
  }

  const isProd = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.PROD;
  if (isProd || window.location.protocol === 'https:') {
    return '';
  }

  const hostname = window.location.hostname || 'localhost';
  return `http://${hostname}:5000`;
};
