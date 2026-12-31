export const ERROR_CODES = {
  BAD_INPUT: 'BAD_INPUT',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_JSON: 'INVALID_JSON',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  ROUTE_NOT_FOUND: 'ROUTE_NOT_FOUND',
  CONFLICT: 'CONFLICT',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  RATE_LIMITED: 'RATE_LIMITED',
  PROVIDER_FAILURE: 'PROVIDER_FAILURE',
  DATABASE_ERROR: 'DATABASE_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const PRISMA_ERROR_CODES = {
  VALUE_TOO_LONG: 'P2000',
  RECORD_DOES_NOT_EXIST: 'P2001',
  UNIQUE_CONSTRAINT: 'P2002',
  FOREIGN_KEY_CONSTRAINT: 'P2003',
  CONSTRAINT_FAILED: 'P2004',
  INVALID_VALUE: 'P2007',
  NULL_CONSTRAINT: 'P2011',
  RECORD_NOT_FOUND: 'P2025',
  TRANSACTION_CONFLICT: 'P2034',
} as const;

export const ERROR_DEFAULT_MESSAGES: Record<ErrorCode, string> = {
  BAD_INPUT: 'Invalid input provided',
  VALIDATION_ERROR: 'Request validation failed',
  INVALID_JSON: 'Malformed JSON request payload',
  UNAUTHENTICATED: 'Authentication is required',
  FORBIDDEN: 'You do not have permission to perform this action',
  NOT_FOUND: 'Requested resource was not found',
  ROUTE_NOT_FOUND: 'Requested API route was not found',
  CONFLICT: 'Resource conflict or version mismatch',
  INVALID_TRANSITION: 'State transition is not permitted',
  RATE_LIMITED: 'Too many requests, please retry later',
  PROVIDER_FAILURE: 'Upstream provider request failed',
  DATABASE_ERROR: 'Database operation failed',
  INTERNAL_ERROR: 'An unexpected error occurred',
  SERVICE_UNAVAILABLE: 'Service dependencies are temporarily unavailable',
};
