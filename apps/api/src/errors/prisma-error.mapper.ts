import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  PRISMA_ERROR_CODES,
  type AppError,
} from '@utkarsh/contracts';
import { Prisma } from '@utkarsh/db';

/**
 * Translates low-level Prisma ORM client errors into centralized AppError HTTP errors
 * so repositories/services/controllers never leak database internals or duplicate status mapping.
 */
export function mapPrismaError(err: unknown): AppError | null {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT: {
        const target = Array.isArray(err.meta?.target)
          ? err.meta.target.join(', ')
          : typeof err.meta?.target === 'string'
            ? err.meta.target
            : 'record';
        return ConflictError(`A record with this ${target} already exists.`);
      }
      case PRISMA_ERROR_CODES.RECORD_NOT_FOUND:
      case PRISMA_ERROR_CODES.RECORD_DOES_NOT_EXIST:
        return NotFoundError('Requested record was not found.');
      case PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT:
        return BadRequestError('Referenced related record does not exist.');
      case PRISMA_ERROR_CODES.TRANSACTION_CONFLICT:
        return ConflictError('Concurrent modification conflict; please retry.');
      case PRISMA_ERROR_CODES.VALUE_TOO_LONG:
        return BadRequestError('Provided value exceeds maximum allowed column length.');
      default:
        return null;
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return BadRequestError('Database query validation failed.');
  }

  return null;
}
