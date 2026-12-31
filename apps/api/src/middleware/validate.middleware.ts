import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { ValidationError, type FieldErrorDetail } from '../errors/index.js';

export interface RequestValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

function collectZodErrors(
  segment: 'params' | 'query' | 'body',
  issues: Array<{ path: Array<PropertyKey>; message: string }>
): FieldErrorDetail[] {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.map(String).join('.') : segment,
    message: issue.message,
  }));
}

/**
 * Validates `req.params`, `req.query`, and `req.body` against Zod schemas.
 * On validation failure, forwards a centralized `ValidationError` (HTTP 400)
 * containing structured `fieldErrors` to the global error handler.
 */
export function validateRequest(schemas: RequestValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const fieldErrors: FieldErrorDetail[] = [];

    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params);
      if (!parsed.success) {
        fieldErrors.push(...collectZodErrors('params', parsed.error.issues));
      } else {
        (req as unknown as { params: unknown }).params = parsed.data;
      }
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query);
      if (!parsed.success) {
        fieldErrors.push(...collectZodErrors('query', parsed.error.issues));
      } else {
        (req as unknown as { query: unknown }).query = parsed.data;
      }
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body);
      if (!parsed.success) {
        fieldErrors.push(...collectZodErrors('body', parsed.error.issues));
      } else {
        req.body = parsed.data;
      }
    }

    if (fieldErrors.length > 0) {
      next(ValidationError('Request validation failed', fieldErrors));
      return;
    }

    next();
  };
}
