export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
} as const;

export type HttpStatusCode = (typeof HTTP_STATUS)[keyof typeof HTTP_STATUS];

export const HTTP_HEADERS = {
  REQUEST_ID: 'X-Request-Id',
  CSRF_TOKEN: 'X-CSRF-Token',
  RETRY_AFTER: 'Retry-After',
  AUTHORIZATION: 'authorization',
  CONTENT_TYPE: 'Content-Type',
  CONTENT_DISPOSITION: 'Content-Disposition',
  META_SIGNATURE: 'x-hub-signature-256',
  PAYMENT_SIGNATURE: 'x-payment-signature',
  USER_AGENT: 'user-agent',
} as const;

export const COOKIE_NAMES = {
  ACCESS: 'utk_access',
  REFRESH: 'utk_refresh',
  CSRF: 'utk_csrf',
} as const;

export const ALLOWED_HTTP_METHODS = ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'] as const;
export const SAFE_HTTP_METHODS = ['GET', 'HEAD', 'OPTIONS'] as const;
