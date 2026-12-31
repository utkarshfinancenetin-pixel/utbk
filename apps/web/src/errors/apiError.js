import {
  ERROR_CODES,
  ERROR_DEFAULT_MESSAGES,
  HTTP_STATUS,
} from '@utkarsh/contracts';

export { ERROR_CODES, ERROR_DEFAULT_MESSAGES, HTTP_STATUS };

/**
 * Extracts a clean, user-friendly error message from an RTK Query / API error response,
 * consulting centralized backend error codes and status codes.
 */
export function getApiErrorMessage(err, fallback = ERROR_DEFAULT_MESSAGES.INTERNAL_ERROR) {
  if (!err) return fallback;

  const apiError = err?.data?.error;
  if (apiError?.message && typeof apiError.message === 'string') {
    return apiError.message;
  }

  const code = apiError?.code;
  if (code && ERROR_DEFAULT_MESSAGES[code]) {
    return ERROR_DEFAULT_MESSAGES[code];
  }

  if (err?.status === 'FETCH_ERROR') {
    return 'Network connection error. Please check your internet connection and retry.';
  }
  if (err?.status === 'TIMEOUT_ERROR') {
    return 'Request timed out. Please try again.';
  }
  if (err?.status === HTTP_STATUS.UNAUTHORIZED) {
    return ERROR_DEFAULT_MESSAGES.UNAUTHENTICATED;
  }
  if (err?.status === HTTP_STATUS.FORBIDDEN) {
    return ERROR_DEFAULT_MESSAGES.FORBIDDEN;
  }
  if (err?.status === HTTP_STATUS.TOO_MANY_REQUESTS) {
    return ERROR_DEFAULT_MESSAGES.RATE_LIMITED;
  }

  if (typeof err?.message === 'string' && err.message) {
    return err.message;
  }

  return fallback;
}

/**
 * Converts API `fieldErrors` array (`[{ field, message }]`) into a field-keyed map.
 */
export function getApiFieldErrors(err) {
  const list = err?.data?.error?.fieldErrors;
  if (!Array.isArray(list)) return {};
  return list.reduce((acc, item) => {
    if (item?.field && item?.message && !acc[item.field]) {
      acc[item.field] = item.message;
    }
    return acc;
  }, {});
}
