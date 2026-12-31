import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import {
  isAppError,
  ERROR_CODES,
  ERROR_DEFAULT_MESSAGES,
  HTTP_STATUS,
  NotFoundError,
  ValidationError,
} from '@utkarsh/contracts';
import { mapPrismaError } from './prisma-error.mapper.js';

/**
 * Wraps async Express controller handlers so any thrown error is forwarded directly
 * to the centralized Express error-handling middleware without repetitive try/catch blocks.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function sendErrorResponse(
  req: Request,
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  fieldErrors?: Array<{ field: string; message: string }>
): void {
  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(fieldErrors && fieldErrors.length > 0 ? { fieldErrors } : {}),
    },
    meta: {
      requestId: req.requestId,
      timestamp: new Date().toISOString(),
    },
  });
}

export function notFoundMiddleware(req: Request, _res: Response, next: NextFunction): void {
  next(
    NotFoundError(
      `No API route matches ${req.method} ${req.path}`,
      ERROR_CODES.ROUTE_NOT_FOUND
    )
  );
}

export function errorHandlerMiddleware(isProduction: boolean) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    if (isAppError(err)) {
      sendErrorResponse(req, res, err.statusCode, err.code, err.message, err.fieldErrors);
      return;
    }

    if (err instanceof ZodError) {
      const fieldErrors = err.issues.map((issue) => ({
        field: issue.path.join('.') || 'request',
        message: issue.message,
      }));
      const validationErr = ValidationError(
        ERROR_DEFAULT_MESSAGES.BAD_INPUT,
        fieldErrors
      );
      sendErrorResponse(
        req,
        res,
        validationErr.statusCode,
        validationErr.code,
        validationErr.message,
        validationErr.fieldErrors
      );
      return;
    }

    const prismaMapped = mapPrismaError(err);
    if (prismaMapped) {
      sendErrorResponse(
        req,
        res,
        prismaMapped.statusCode,
        prismaMapped.code,
        prismaMapped.message,
        prismaMapped.fieldErrors
      );
      return;
    }

    if (err instanceof SyntaxError && 'body' in err) {
      sendErrorResponse(
        req,
        res,
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.INVALID_JSON,
        ERROR_DEFAULT_MESSAGES.INVALID_JSON
      );
      return;
    }

    req.log?.error({ err, requestId: req.requestId }, 'Unhandled API error');
    sendErrorResponse(
      req,
      res,
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
      isProduction
        ? ERROR_DEFAULT_MESSAGES.INTERNAL_ERROR
        : err instanceof Error
          ? err.message
          : ERROR_DEFAULT_MESSAGES.INTERNAL_ERROR
    );
  };
}
