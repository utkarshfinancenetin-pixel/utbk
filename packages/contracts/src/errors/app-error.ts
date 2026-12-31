import {
  ERROR_CODES,
  ERROR_DEFAULT_MESSAGES,
  HTTP_STATUS,
  type ErrorCode,
  type HttpStatusCode,
} from '../constants/index.js';

export interface FieldError {
  field: string;
  message: string;
}

export interface AppError extends Error {
  readonly code: ErrorCode | string;
  readonly statusCode: HttpStatusCode | number;
  readonly fieldErrors?: FieldError[];
  readonly isOperational: boolean;
}

export type DomainError = AppError;

export function createAppError(
  name: string,
  code: ErrorCode | string,
  message: string,
  statusCode: HttpStatusCode | number,
  fieldErrors?: FieldError[],
  isOperational = true
): AppError {
  const err = new Error(message) as AppError & {
    code: ErrorCode | string;
    statusCode: HttpStatusCode | number;
    fieldErrors?: FieldError[];
    isOperational: boolean;
  };
  err.name = name;
  err.code = code;
  err.statusCode = statusCode;
  err.fieldErrors = fieldErrors;
  err.isOperational = isOperational;
  return err;
}

export function isAppError(err: unknown): err is AppError {
  return (
    err instanceof Error &&
    typeof (err as Partial<AppError>).code === 'string' &&
    typeof (err as Partial<AppError>).statusCode === 'number' &&
    typeof (err as Partial<AppError>).isOperational === 'boolean'
  );
}

export function isBadInputError(err: unknown): err is AppError {
  return isAppError(err) && (err.name === 'BadInputError' || err.name === 'ValidationError');
}

export function AppError(
  code: ErrorCode | string,
  message: string,
  statusCode: HttpStatusCode | number,
  fieldErrors?: FieldError[],
  isOperational = true
): AppError {
  return createAppError('AppError', code, message, statusCode, fieldErrors, isOperational);
}

export function DomainError(
  code: ErrorCode | string,
  message: string,
  statusCode: HttpStatusCode | number,
  fieldErrors?: FieldError[],
  isOperational = true
): AppError {
  return createAppError('AppError', code, message, statusCode, fieldErrors, isOperational);
}

export function BadInputError(
  message: string = ERROR_DEFAULT_MESSAGES.BAD_INPUT,
  fieldErrors?: FieldError[],
  code: ErrorCode | string = ERROR_CODES.BAD_INPUT
): AppError {
  return createAppError('BadInputError', code, message, HTTP_STATUS.BAD_REQUEST, fieldErrors);
}

export { BadInputError as BadRequestError };

export function ValidationError(
  message: string = ERROR_DEFAULT_MESSAGES.VALIDATION_ERROR,
  fieldErrors?: FieldError[]
): AppError {
  return createAppError('ValidationError', ERROR_CODES.BAD_INPUT, message, HTTP_STATUS.BAD_REQUEST, fieldErrors);
}

export function UnauthenticatedError(
  message: string = ERROR_DEFAULT_MESSAGES.UNAUTHENTICATED
): AppError {
  return createAppError('UnauthenticatedError', ERROR_CODES.UNAUTHENTICATED, message, HTTP_STATUS.UNAUTHORIZED);
}

export { UnauthenticatedError as UnauthorizedError };

export function ForbiddenError(
  message: string = ERROR_DEFAULT_MESSAGES.FORBIDDEN
): AppError {
  return createAppError('ForbiddenError', ERROR_CODES.FORBIDDEN, message, HTTP_STATUS.FORBIDDEN);
}

export function NotFoundError(
  message: string = ERROR_DEFAULT_MESSAGES.NOT_FOUND,
  code: ErrorCode | string = ERROR_CODES.NOT_FOUND
): AppError {
  return createAppError('NotFoundError', code, message, HTTP_STATUS.NOT_FOUND);
}

export function ConflictError(
  message: string = ERROR_DEFAULT_MESSAGES.CONFLICT
): AppError {
  return createAppError('ConflictError', ERROR_CODES.CONFLICT, message, HTTP_STATUS.CONFLICT);
}

export function InvalidTransitionError(
  message: string = ERROR_DEFAULT_MESSAGES.INVALID_TRANSITION
): AppError {
  return createAppError('InvalidTransitionError', ERROR_CODES.INVALID_TRANSITION, message, HTTP_STATUS.UNPROCESSABLE_ENTITY);
}

export { InvalidTransitionError as UnprocessableEntityError };

export function RateLimitError(
  message: string = ERROR_DEFAULT_MESSAGES.RATE_LIMITED
): AppError {
  return createAppError('RateLimitError', ERROR_CODES.RATE_LIMITED, message, HTTP_STATUS.TOO_MANY_REQUESTS);
}

export { RateLimitError as TooManyRequestsError };

export function ProviderFailureError(
  message: string = ERROR_DEFAULT_MESSAGES.PROVIDER_FAILURE
): AppError {
  return createAppError('ProviderFailureError', ERROR_CODES.PROVIDER_FAILURE, message, HTTP_STATUS.BAD_GATEWAY);
}

export { ProviderFailureError as BadGatewayError };

export function ServiceUnavailableError(
  message: string = ERROR_DEFAULT_MESSAGES.SERVICE_UNAVAILABLE
): AppError {
  return createAppError('ServiceUnavailableError', ERROR_CODES.SERVICE_UNAVAILABLE, message, HTTP_STATUS.SERVICE_UNAVAILABLE);
}

export function InternalServerError(
  message: string = ERROR_DEFAULT_MESSAGES.INTERNAL_ERROR,
  isOperational = false
): AppError {
  return createAppError('InternalServerError', ERROR_CODES.INTERNAL_ERROR, message, HTTP_STATUS.INTERNAL_SERVER_ERROR, undefined, isOperational);
}

/** Predefined domain errors — throw these instead of hardcoding error messages in services. */
export const ApplicationErrors = {
  notFound: () => NotFoundError('Application not found'),
  concurrentUpdate: () => ConflictError('Application updated concurrently; refresh and retry'),
  decisionEndpointRequired: () =>
    ForbiddenError('Loan decisions require the dedicated verified decision endpoint'),
  invalidDecisionStage: (currentStatus: string) =>
    InvalidTransitionError(
      `Decision cannot be recorded from current application status (${currentStatus})`
    ),
} as const;
