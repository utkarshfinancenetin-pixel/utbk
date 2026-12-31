import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { ServerConfig } from '@utkarsh/config';
import type { Permission } from '@utkarsh/contracts';
import {
  assertInternalMfa,
  assertPermission,
  resolvePermissionsForRoles,
  sha256Hex,
  verifyJwtHs256,
  type AuthActorContext,
  type IdentityRepositoryPort,
  type IssuedAuthTokens,
} from '@utkarsh/domain';
import { API_CONSTANTS, COOKIE_NAMES, HTTP_HEADERS } from '../constants/index.js';
import { ForbiddenError, UnauthenticatedError } from '../errors/index.js';

declare global {
  namespace Express {
    interface Request {
      actor?: AuthActorContext;
      authViaCookie?: boolean;
    }
  }
}

export const COOKIE_ACCESS = COOKIE_NAMES.ACCESS;
export const COOKIE_REFRESH = COOKIE_NAMES.REFRESH;
export const COOKIE_CSRF = COOKIE_NAMES.CSRF;

function buildBaseCookieOptions(config: ServerConfig) {
  return {
    secure: config.auth.cookieSecure,
    sameSite: 'lax' as const,
    path: '/',
    ...(config.auth.cookieDomain ? { domain: config.auth.cookieDomain } : {}),
  };
}

export function setAccessCookie(res: Response, config: ServerConfig, accessToken: string): void {
  res.cookie(COOKIE_NAMES.ACCESS, accessToken, {
    ...buildBaseCookieOptions(config),
    httpOnly: true,
    maxAge: config.auth.accessTtlSeconds * 1000,
  });
}

export function setAuthCookies(
  res: Response,
  config: ServerConfig,
  tokens: IssuedAuthTokens
): void {
  const baseOpts = buildBaseCookieOptions(config);

  setAccessCookie(res, config, tokens.accessToken);

  res.cookie(COOKIE_NAMES.REFRESH, tokens.refreshToken, {
    ...baseOpts,
    httpOnly: true,
    maxAge: config.auth.refreshTtlSeconds * 1000,
  });

  // CSRF double-submit cookie must be readable by same-origin frontend client
  res.cookie(COOKIE_NAMES.CSRF, tokens.csrfToken, {
    ...baseOpts,
    httpOnly: false,
    maxAge: config.auth.refreshTtlSeconds * 1000,
  });
}

export function clearAuthCookies(res: Response, config: ServerConfig): void {
  const baseOpts = buildBaseCookieOptions(config);
  res.clearCookie(COOKIE_NAMES.ACCESS, { ...baseOpts, httpOnly: true });
  res.clearCookie(COOKIE_NAMES.REFRESH, { ...baseOpts, httpOnly: true });
  res.clearCookie(COOKIE_NAMES.CSRF, { ...baseOpts, httpOnly: false });
}

export function createAuthMiddleware(
  config: ServerConfig,
  identityRepo: IdentityRepositoryPort
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.header('authorization');
      const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      const cookieToken = req.cookies?.[COOKIE_NAMES.ACCESS] as string | undefined;
      const token = bearer || cookieToken;

      if (!token) {
        next();
        return;
      }

      const claims = verifyJwtHs256(
        token,
        config.auth.sessionSecret,
        config.auth.tokenIssuer,
        config.auth.tokenAudience
      );
      if (!claims) {
        next();
        return;
      }

      const session = await identityRepo.findSessionById(claims.sid);
      if (!session || session.revokedAt || new Date(session.expiresAt).getTime() <= Date.now()) {
        next();
        return;
      }

      const user = await identityRepo.findUserById(claims.sub);
      if (!user || user.status !== 'ACTIVE') {
        next();
        return;
      }

      req.authViaCookie = !bearer && Boolean(cookieToken);
      req.actor = {
        userId: user.id,
        sessionId: session.id,
        roles: user.roles,
        permissions: resolvePermissionsForRoles(user.roles, user.extraPermissions),
        staffProfileId: user.staffProfileId,
        customerId: user.customerId,
        regionScopes: user.regionScopes,
        mfaVerified: session.mfaVerified,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.actor) {
    next(UnauthenticatedError());
    return;
  }
  next();
}

export function requireCsrf(identityRepo: IdentityRepositoryPort) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.authViaCookie || !req.actor) {
        next();
        return;
      }
      if (API_CONSTANTS.CSRF_EXEMPT_METHODS.has(req.method.toUpperCase())) {
        next();
        return;
      }
      const headerToken = req.header(HTTP_HEADERS.CSRF_TOKEN);
      const cookieToken = req.cookies?.[COOKIE_NAMES.CSRF] as string | undefined;
      if (!headerToken || !cookieToken || headerToken !== cookieToken) {
        next(ForbiddenError('CSRF validation failed'));
        return;
      }
      const session = await identityRepo.findSessionById(req.actor.sessionId);
      if (!session) {
        next(UnauthenticatedError());
        return;
      }
      const expected = Buffer.from(session.csrfTokenHash, 'hex');
      const provided = Buffer.from(sha256Hex(headerToken), 'hex');
      if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
        next(ForbiddenError('CSRF token mismatch'));
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requirePermission(
  permission: Permission,
  options?: { requireMfa?: boolean }
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const actor = assertPermission(req.actor, permission);
      if (options?.requireMfa !== false) {
        assertInternalMfa(actor);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
