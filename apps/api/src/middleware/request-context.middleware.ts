import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { API_CONSTANTS, HTTP_HEADERS, HTTP_STATUS } from '../constants/index.js';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      rawBody?: Buffer;
    }
  }
}

export interface PaginationMeta {
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  nextCursor?: string | null;
}

export function buildPaginationMeta(
  total: number,
  limit: number,
  offset: number,
  itemCount: number
): PaginationMeta {
  return {
    total,
    limit,
    offset,
    hasMore: offset + itemCount < total,
  };
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header(HTTP_HEADERS.REQUEST_ID.toLowerCase());
  const requestId =
    incoming && API_CONSTANTS.REQUEST_ID_PATTERN.test(incoming)
      ? incoming
      : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader(HTTP_HEADERS.REQUEST_ID, requestId);
  next();
}

export function sendSuccess<T>(
  req: Request,
  res: Response,
  data: T,
  statusCode: number = HTTP_STATUS.OK,
  pagination?: PaginationMeta
): void {
  res.status(statusCode).json({
    success: true,
    data,
    meta: {
      requestId: req.requestId,
      timestamp: new Date().toISOString(),
      ...(pagination ? { pagination } : {}),
    },
  });
}
