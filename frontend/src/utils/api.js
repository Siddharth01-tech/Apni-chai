/**
 * Shared API configuration and helper utilities for Apni Chai frontend.
 */
const stripTrailingSlash = (url) => (url ? url.trim().replace(/\/+$/, '') : '');

const envApiUrl = stripTrailingSlash(import.meta.env.VITE_API_URL);
const envBackendUrl = stripTrailingSlash(import.meta.env.VITE_BACKEND_URL);

export const API_BASE_URL =
  envApiUrl || (envBackendUrl ? `${envBackendUrl}/api/v1` : '/api/v1');

/**
 * Formats network/API errors into clear user-facing messages.
 */
export const formatApiError = (error, fallback = 'Something went wrong. Please try again.') => {
  if (!error) return fallback;
  const isNetworkError = error.name === 'TypeError' || error.message === 'Failed to fetch';
  if (isNetworkError) {
    return 'Unable to reach the Apni Chai server. Please ensure the backend service is running.';
  }
  return error.message || fallback;
};
